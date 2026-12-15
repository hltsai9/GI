from __future__ import annotations

import json
from datetime import datetime, timedelta

from pydantic import BaseModel, Field
from sqlalchemy.engine import Connection

from ..auth import HttpError
from ..db import connect, execute, marks, one, rows, with_tx
from ..ledger import Movement, apply_movements
from ..stock_items import stock_item_id
from ..config import config
from ..timeutil import from_db, iso, now_utc, parse_iso, site_day, to_db, utc_to_local

DEFAULT_MIN = 2  # RCV-06 (TODO: confirm with the lead)
BACKDATE_DAYS = 7  # RCV-08: a delivery can be entered up to 7 days late (decided 2026-12-14)


class DeliveryLine(BaseModel):
    garmentTypeId: int
    colorId: int
    sizeId: int
    locationId: int
    qty: int = Field(gt=0)


class DeliveryInput(BaseModel):
    receivedAt: str | None = None
    # A back-dated delivery older than a count or correction of the same item asks first (409 "later_counts");
    # the person confirms by posting again with this set.
    confirmLaterCounts: bool = False
    note: str | None = Field(default=None, max_length=255)
    lines: list[DeliveryLine] = Field(min_length=1)


def _assert_real_values(conn: Connection, lines: list[DeliveryLine]) -> None:
    for l in lines:
        ok = one(conn, """SELECT 1 FROM garment_type g, color c, size s, location l
                          WHERE g.id = ? AND c.id = ? AND s.id = ? AND l.id = ? AND NOT g.is_system AND NOT c.is_system AND NOT s.is_system
                            AND g.active AND c.active AND s.active""", [l.garmentTypeId, l.colorId, l.sizeId, l.locationId])
        if not ok:
            raise HttpError(400, "unknown or inactive garment type, color, size or location")


def _check_back_dated(conn: Connection, lines: list[DeliveryLine], received_at: datetime, confirmed: bool) -> None:
    """A back-dated delivery (RCV-08) must not count garments twice.
    - Before a location's starting count it is refused: the count already includes it (rule 7.8).
    - Older than a later stock correction or full spot check of the same item, it may or may not be in that count
      (were the garments on the shelf when counted?), so the person is asked first."""
    for loc in sorted({l.locationId for l in lines}):
        sc = one(conn, """SELECT s.as_of, l.code FROM starting_count s JOIN location l ON l.id = s.location_id
                           WHERE s.location_id = ?""", [loc])
        if sc and received_at < from_db(sc["as_of"]):
            when = utc_to_local(from_db(sc["as_of"]), config.SITE_TIMEZONE)[:16]
            raise HttpError(409, f"this time is before the {sc['code']} starting count ({when}), "
                                 "which already includes everything on the shelf then")
    if confirmed:
        return
    later = []
    for l in lines:
        r = one(conn, """SELECT sc.at, sc.reason, g.name AS garment, c.name AS color, s.code AS size, lo.code AS location
                           FROM stock_correction sc JOIN stock_item si ON si.id = sc.stock_item_id
                           JOIN garment_type g ON g.id = si.garment_type_id JOIN color c ON c.id = si.color_id
                           JOIN size s ON s.id = si.size_id JOIN location lo ON lo.id = si.location_id
                          WHERE si.garment_type_id = ? AND si.color_id = ? AND si.size_id = ? AND si.location_id = ?
                            AND sc.reason <> 'starting_count' AND sc.at > ?
                          ORDER BY sc.at DESC LIMIT 1""",
                [l.garmentTypeId, l.colorId, l.sizeId, l.locationId, to_db(received_at)])
        if r:
            later.append({"item": f"{r['garment']} · {r['color']} · {r['size']} · {r['location']}", "at": iso(from_db(r["at"])),
                          "reason": r["reason"]})
    if later:
        raise HttpError(409, "some of these items were counted or corrected after this delivery time",
                        {"code": "later_counts", "laterCounts": later})


def post_delivery(inp: DeliveryInput, idempotency_key: str, user_id: int, now: datetime | None = None) -> dict:
    """Posts a delivery (RCV-05). The Idempotency-Key makes a retried post return the first result."""
    now = now or now_utc()
    with connect() as conn:
        existing = one(conn, "SELECT id FROM delivery WHERE idempotency_key = ?", [idempotency_key])
    if existing:
        return {"id": existing["id"], "duplicate": True}
    received_at = parse_iso(inp.receivedAt) if inp.receivedAt else now
    if received_at > now + timedelta(minutes=5):
        raise HttpError(400, "delivery time is in the future")
    if now - received_at > timedelta(days=BACKDATE_DAYS):
        raise HttpError(400, f"a delivery can be entered up to {BACKDATE_DAYS} days back; fix older ones with Settings › Correct stock (RCV-08)")

    merged: dict[tuple, DeliveryLine] = {}  # RCV-02: merge lines for the same item
    for l in inp.lines:
        k = (l.garmentTypeId, l.colorId, l.sizeId, l.locationId)
        merged[k] = merged[k].model_copy(update={"qty": merged[k].qty + l.qty}) if k in merged else l

    def work(conn: Connection) -> dict:
        _assert_real_values(conn, list(merged.values()))
        if received_at < now - timedelta(minutes=5):
            _check_back_dated(conn, list(merged.values()), received_at, inp.confirmLaterCounts)
        d = execute(conn, "INSERT INTO delivery (received_at, received_day, created_by, note, idempotency_key) VALUES (?,?,?,?,?)",
                    [to_db(received_at), site_day(received_at), user_id, inp.note, idempotency_key])
        movements, total = [], 0
        for l in merged.values():
            item = stock_item_id(conn, l.garmentTypeId, l.colorId, l.sizeId, l.locationId, DEFAULT_MIN)
            line = execute(conn, "INSERT INTO delivery_line (delivery_id, stock_item_id, qty_original, qty_current) VALUES (?,?,?,?)",
                           [d.lastrowid, item, l.qty, l.qty])
            movements.append(Movement(item, l.qty, received_at, "delivery", user_id=user_id, delivery_line_id=line.lastrowid))
            total += l.qty
        apply_movements(conn, movements)
        return {"id": d.lastrowid, "duplicate": False, "total": total, "lines": len(merged)}

    return with_tx(work)


def list_deliveries(conn: Connection, limit: int = 20) -> list[dict]:
    ds = rows(conn, """SELECT d.id, d.received_at, d.status, d.note, u.name AS created_by_name
                         FROM delivery d JOIN app_user u ON u.id = d.created_by ORDER BY d.received_at DESC, d.id DESC LIMIT ?""", [limit])
    if not ds:
        return []
    ids = [d["id"] for d in ds]
    lines = rows(conn, f"""SELECT dl.id, dl.delivery_id, dl.stock_item_id, dl.qty_original, dl.qty_current,
                                  g.name AS garment, g.unit, g.icon, c.name AS color, s.code AS size, l.code AS location
                             FROM delivery_line dl JOIN stock_item si ON si.id = dl.stock_item_id
                             JOIN garment_type g ON g.id = si.garment_type_id JOIN color c ON c.id = si.color_id
                             JOIN size s ON s.id = si.size_id JOIN location l ON l.id = si.location_id
                            WHERE dl.delivery_id IN ({marks(len(ids))}) ORDER BY dl.id""", ids)
    corrections = rows(conn, f"""SELECT dc.delivery_id, dc.at, dc.is_void, dc.total_delta, u.name AS user_name, dc.note
                                   FROM delivery_correction dc JOIN app_user u ON u.id = dc.user_id
                                  WHERE dc.delivery_id IN ({marks(len(ids))}) ORDER BY dc.at""", ids)
    return [{
        "id": d["id"], "receivedAt": iso(d["received_at"]), "status": d["status"], "note": d["note"], "createdBy": d["created_by_name"],
        "lines": [l for l in lines if l["delivery_id"] == d["id"]],
        "corrections": [{"at": iso(c["at"]), "isVoid": bool(c["is_void"]), "totalDelta": c["total_delta"], "by": c["user_name"], "note": c["note"]}
                        for c in corrections if c["delivery_id"] == d["id"]],
    } for d in ds]


class CorrectionLine(BaseModel):
    lineId: int
    qty: int = Field(ge=0)


class CorrectionInput(BaseModel):
    void: bool = False
    note: str | None = Field(default=None, max_length=255)
    lines: list[CorrectionLine] = []


def correct_delivery(delivery_id: int, inp: CorrectionInput, user_id: int, now: datetime | None = None) -> dict:
    """Corrects or voids a delivery (HIS-04/05): applies only the difference."""
    now = now or now_utc()

    def work(conn: Connection) -> dict:
        d = one(conn, "SELECT id, received_at, status FROM delivery WHERE id = ? FOR UPDATE", [delivery_id])
        if not d:
            raise HttpError(404, "delivery not found")
        if d["status"] == "voided":
            raise HttpError(409, "delivery is already voided")
        received_at = from_db(d["received_at"])
        lines = rows(conn, """SELECT dl.id, dl.stock_item_id, dl.qty_current, si.location_id FROM delivery_line dl
                                JOIN stock_item si ON si.id = dl.stock_item_id WHERE dl.delivery_id = ? FOR UPDATE""", [delivery_id])
        # A delivery before a location's starting count is already part of that count (rule 7.8).
        for l in lines:
            sc = one(conn, "SELECT as_of FROM starting_count WHERE location_id = ?", [l["location_id"]])
            if sc and received_at < from_db(sc["as_of"]):
                raise HttpError(409, "this delivery was received before the starting count and is already included in it")
        target = {l["id"]: (0 if inp.void else l["qty_current"]) for l in lines}
        for c in inp.lines:
            if c.lineId not in target:
                raise HttpError(400, f"line {c.lineId} is not part of delivery {delivery_id}")
            if not inp.void:
                target[c.lineId] = c.qty
        changes = [{**l, "delta": target[l["id"]] - l["qty_current"]} for l in lines if target[l["id"]] != l["qty_current"]]
        if not changes:
            raise HttpError(400, "nothing to change")
        total = sum(l["delta"] for l in changes)
        voided = all(target[l["id"]] == 0 for l in lines)
        dc = execute(conn, "INSERT INTO delivery_correction (delivery_id, user_id, at, is_void, total_delta, note) VALUES (?,?,?,?,?,?)",
                     [delivery_id, user_id, to_db(now), voided, total, inp.note])
        for l in changes:
            execute(conn, "UPDATE delivery_line SET qty_current = ? WHERE id = ?", [target[l["id"]], l["id"]])
        execute(conn, "UPDATE delivery SET status = ? WHERE id = ?", ["voided" if voided else "corrected", delivery_id])
        # The correction fixes what arrived, so it is dated with the delivery.
        apply_movements(conn, [Movement(l["stock_item_id"], l["delta"], received_at, "delivery_correction", user_id=user_id,
                                        delivery_line_id=l["id"], delivery_correction_id=dc.lastrowid) for l in changes])
        return {"id": dc.lastrowid, "totalDelta": total, "voided": voided}

    return with_tx(work)


def _recount(conn: Connection, item_ids: list[int]) -> None:
    """Sets on_hand of these items to the sum of their ledger entries (after entries were removed)."""
    for i in range(0, len(item_ids), 500):
        chunk = item_ids[i:i + 500]
        execute(conn, f"""UPDATE stock_item si SET on_hand = (SELECT COALESCE(SUM(l.delta), 0) FROM ledger_entry l WHERE l.stock_item_id = si.id)
                           WHERE si.id IN ({marks(len(chunk))})""", chunk)


def delete_delivery(delivery_id: int, user_id: int) -> dict:
    """Admin, for test entries: removes a delivery completely (its lines, corrections or void, and their stock
    history entries) and recalculates the stock of its items, as if it had never been entered. Recorded in the
    audit log. For a real delivery that was wrong, Void keeps the record instead."""
    def work(conn: Connection) -> dict:
        d = one(conn, "SELECT id, received_at, status FROM delivery WHERE id = ? FOR UPDATE", [delivery_id])
        if not d:
            raise HttpError(404, "delivery not found")
        lines = rows(conn, "SELECT id, stock_item_id, qty_current FROM delivery_line WHERE delivery_id = ?", [delivery_id])
        items = sorted({ln["stock_item_id"] for ln in lines})
        if items:
            rows(conn, f"SELECT id FROM stock_item WHERE id IN ({marks(len(items))}) ORDER BY id FOR UPDATE", items)
        execute(conn, """DELETE FROM ledger_entry WHERE delivery_line_id IN (SELECT id FROM delivery_line WHERE delivery_id = ?)
                            OR delivery_correction_id IN (SELECT id FROM delivery_correction WHERE delivery_id = ?)""", [delivery_id, delivery_id])
        execute(conn, "DELETE FROM delivery_correction WHERE delivery_id = ?", [delivery_id])
        execute(conn, "DELETE FROM delivery_line WHERE delivery_id = ?", [delivery_id])
        execute(conn, "DELETE FROM delivery WHERE id = ?", [delivery_id])
        _recount(conn, items)
        execute(conn, "DELETE FROM daily_snapshot")
        execute(conn, "INSERT INTO audit_log (user_id, entity, entity_id, action, before_json) VALUES (?,?,?,?,?)",
                [user_id, "delivery", str(delivery_id), "delete",
                 json.dumps({"receivedAt": iso(from_db(d["received_at"])), "status": d["status"], "lines": len(lines),
                             "items": sum(ln["qty_current"] for ln in lines)})])
        return {"id": delivery_id, "lines": len(lines)}

    return with_tx(work)
