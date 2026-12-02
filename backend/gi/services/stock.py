from __future__ import annotations

from datetime import datetime

from sqlalchemy.engine import Connection

from ..auth import HttpError
from ..db import execute, one, rows
from ..timeutil import iso, now_utc, site_day

CLOSE_TO_MIN_FACTOR = 1.5  # TODO: confirm with the lead


def stock_status(on_hand: int, min_qty: int | None) -> str:
    if on_hand < 0:
        return "negative"
    if not min_qty:
        return "not_stocked"
    if on_hand < min_qty:
        return "below_min"
    if on_hand < min_qty * CLOSE_TO_MIN_FACTOR:
        return "close_to_min"
    return "plenty"


def stock_summary(conn: Connection, now: datetime | None = None) -> dict:
    now = now or now_utc()
    day = site_day(now)
    types = rows(conn, "SELECT id, name, plural, unit, icon FROM garment_type WHERE NOT is_system AND active ORDER BY sort")
    by_type_loc = rows(conn, """SELECT si.garment_type_id AS type_id, l.code AS location, SUM(si.on_hand) AS on_hand
                                  FROM stock_item si JOIN location l ON l.id = si.location_id GROUP BY si.garment_type_id, l.code""")
    locations = rows(conn, "SELECT id, code FROM location ORDER BY id")
    # Today's deliveries and issues per garment type and location (shown under each location's number).
    delivered = {(r["type_id"], r["location"]): int(r["n"]) for r in rows(conn, """SELECT si.garment_type_id AS type_id, l.code AS location,
        SUM(dl.qty_current) AS n FROM delivery d JOIN delivery_line dl ON dl.delivery_id = d.id JOIN stock_item si ON si.id = dl.stock_item_id
        JOIN location l ON l.id = si.location_id WHERE d.received_day = ? GROUP BY si.garment_type_id, l.code""", [day])}
    issued = {(r["type_id"], r["location"]): int(r["n"]) for r in rows(conn, """SELECT si.garment_type_id AS type_id, l.code AS location,
        COUNT(*) AS n FROM issue_import ii JOIN stock_item si ON si.id = ii.stock_item_id JOIN location l ON l.id = si.location_id
        WHERE ii.issued_day = ? AND ii.status IN ('applied','before_start') GROUP BY si.garment_type_id, l.code""", [day])}
    totals = []
    for t in types:
        per_loc = {l["code"]: next((r["on_hand"] for r in by_type_loc if r["type_id"] == t["id"] and r["location"] == l["code"]), 0) or 0
                   for l in locations}
        totals.append({"garmentTypeId": t["id"], "name": t["name"], "plural": t["plural"], "unit": t["unit"], "icon": t["icon"],
                       "onHand": sum(per_loc.values()), "byLocation": per_loc,
                       "todayByLocation": {l["code"]: {"in": delivered.get((t["id"], l["code"]), 0), "out": issued.get((t["id"], l["code"]), 0)}
                                           for l in locations}})
    unregistered = rows(conn, """SELECT l.code AS location, si.on_hand FROM stock_item si JOIN garment_type g ON g.id = si.garment_type_id
                                   JOIN location l ON l.id = si.location_id WHERE g.is_system ORDER BY l.id""")
    unreg_today = one(conn, """SELECT COUNT(*) AS n FROM issue_import WHERE issued_day = ? AND quality = 'incomplete'
                                 AND status IN ('applied','before_start')""", [day])
    reorder = rows(conn, """SELECT si.id, g.name AS garment, g.icon, c.name AS color, s.code AS size, l.code AS location, si.on_hand, si.min_qty
                              FROM stock_item si JOIN garment_type g ON g.id = si.garment_type_id JOIN color c ON c.id = si.color_id
                              JOIN size s ON s.id = si.size_id JOIN location l ON l.id = si.location_id
                             WHERE NOT g.is_system AND si.min_qty IS NOT NULL AND si.on_hand < si.min_qty
                             ORDER BY si.on_hand / si.min_qty, si.id LIMIT 5""")
    negative = one(conn, "SELECT COUNT(*) AS n FROM stock_item si JOIN garment_type g ON g.id = si.garment_type_id WHERE si.on_hand < 0 AND NOT g.is_system")
    below = one(conn, """SELECT COUNT(*) AS n FROM stock_item si JOIN garment_type g ON g.id = si.garment_type_id
                          WHERE NOT g.is_system AND si.min_qty IS NOT NULL AND si.on_hand < si.min_qty""")
    return {
        "asOf": iso(now), "day": day, "totals": totals,
        "unregistered": [{"location": u["location"], "onHand": u["on_hand"], "sinceLastCheck": max(0, -u["on_hand"])} for u in unregistered],
        "unregisteredToday": unreg_today["n"] if unreg_today else 0,  # type: ignore[index]
        "reorder": [{**r, "status": stock_status(r["on_hand"], r["min_qty"])} for r in reorder],
        "belowMinCount": below["n"] if below else 0,  # type: ignore[index]
        "negativeCount": negative["n"] if negative else 0,  # type: ignore[index]
    }


def stock_grid(conn: Connection, garment_type_id: int, location_id: int, days: int | None = None, now: datetime | None = None,
               day: str | None = None) -> dict:
    """Stock per size × color. With `days` or `day`, each cell also has `delivered` and `issued`: the quantities
    delivered and issued over the last `days` site days including today, or on the single site day `day`."""
    sizes = rows(conn, "SELECT id, code FROM size WHERE active AND NOT is_system ORDER BY sort")
    colors = rows(conn, "SELECT id, name FROM color WHERE active AND NOT is_system ORDER BY sort")
    items = rows(conn, "SELECT id, color_id, size_id, on_hand, min_qty FROM stock_item WHERE garment_type_id = ? AND location_id = ?",
                 [garment_type_id, location_id])
    by_key = {(i["color_id"], i["size_id"]): i for i in items}
    flows: dict[int, dict[str, int]] = {}
    since = until = None
    if day:
        since = until = day
    elif days:
        from .trends import day_range
        rng = day_range(days, now or now_utc())
        since, until = rng[0], rng[-1]
    if since:
        for r in rows(conn, """SELECT dl.stock_item_id AS id, SUM(dl.qty_current) AS n FROM delivery d JOIN delivery_line dl ON dl.delivery_id = d.id
                                JOIN stock_item si ON si.id = dl.stock_item_id
                               WHERE si.garment_type_id = ? AND si.location_id = ? AND d.received_day BETWEEN ? AND ? GROUP BY dl.stock_item_id""",
                      [garment_type_id, location_id, since, until]):
            flows.setdefault(r["id"], {})["delivered"] = r["n"]
        for r in rows(conn, """SELECT ii.stock_item_id AS id, COUNT(*) AS n FROM issue_import ii JOIN stock_item si ON si.id = ii.stock_item_id
                               WHERE si.garment_type_id = ? AND si.location_id = ? AND ii.issued_day BETWEEN ? AND ?
                                 AND ii.status IN ('applied','before_start') GROUP BY ii.stock_item_id""",
                      [garment_type_id, location_id, since, until]):
            flows.setdefault(r["id"], {})["issued"] = r["n"]
    out_rows = []
    for s in sizes:
        cells = []
        for c in colors:
            it = by_key.get((c["id"], s["id"]))
            cell = ({"stockItemId": it["id"], "colorId": c["id"], "onHand": it["on_hand"], "min": it["min_qty"],
                     "status": stock_status(it["on_hand"], it["min_qty"])} if it else
                    {"stockItemId": None, "colorId": c["id"], "onHand": 0, "min": None, "status": "not_stocked"})
            if since:
                f = flows.get(it["id"], {}) if it else {}
                cell.update(delivered=f.get("delivered", 0), issued=f.get("issued", 0))
            cells.append(cell)
        out_rows.append({"sizeId": s["id"], "size": s["code"], "cells": cells})
    # Totals over every item of this garment and location, including sizes or colors hidden in Settings (their cells
    # are not shown, but their deliveries and issues happened), so they match Stock › Summary.
    totals = ({"delivered": sum(f.get("delivered", 0) for f in flows.values()), "issued": sum(f.get("issued", 0) for f in flows.values())}
              if since else None)
    return {"sizes": sizes, "colors": colors, "rows": out_rows,
            **({"since": since, "until": until, "totals": totals} if since else {})}


def stock_item_detail(conn: Connection, item_id: int, now: datetime | None = None) -> dict:
    now = now or now_utc()
    it = one(conn, """SELECT si.id, si.on_hand, si.min_qty, g.name AS garment, c.name AS color, s.code AS size, l.code AS location
                        FROM stock_item si JOIN garment_type g ON g.id = si.garment_type_id JOIN color c ON c.id = si.color_id
                        JOIN size s ON s.id = si.size_id JOIN location l ON l.id = si.location_id WHERE si.id = ?""", [item_id])
    if not it:
        raise HttpError(404, "stock item not found")
    issued_today = one(conn, """SELECT COUNT(*) AS n FROM issue_import WHERE stock_item_id = ? AND issued_day = ?
                                  AND status IN ('applied','before_start')""", [item_id, site_day(now)])
    last = one(conn, """SELECT d.received_at, dl.qty_current AS qty FROM delivery_line dl JOIN delivery d ON d.id = dl.delivery_id
                         WHERE dl.stock_item_id = ? AND dl.qty_current > 0 ORDER BY d.received_at DESC LIMIT 1""", [item_id])
    return {**it, "status": stock_status(it["on_hand"], it["min_qty"]), "issuedToday": issued_today["n"] if issued_today else 0,  # type: ignore[index]
            "lastDelivery": {"at": iso(last["received_at"]), "qty": last["qty"]} if last else None}


def set_minimums(conn: Connection, items: list[tuple[int, int | None]], user_id: int) -> dict:
    """Several minimums in one save (Stock › Grid › Minimums). None removes an item's minimum (it leaves Reorder).
    All or nothing: an unknown item, or the unregistered bucket, refuses the whole save."""
    import json

    ids = [i for i, _ in items]
    if len(set(ids)) != len(ids):
        raise HttpError(400, "an item appears twice")
    if not ids:
        return {"changed": 0}
    marks = ",".join("?" * len(ids))
    found = {r["id"]: r for r in rows(conn, f"""SELECT si.id, si.min_qty, g.is_system FROM stock_item si
                                                JOIN garment_type g ON g.id = si.garment_type_id WHERE si.id IN ({marks})""", ids)}
    for i in ids:
        if i not in found or found[i]["is_system"]:
            raise HttpError(404, f"stock item {i} not found")
    changed = 0
    for i, m in items:
        if found[i]["min_qty"] == m:
            continue
        execute(conn, "UPDATE stock_item SET min_qty = ? WHERE id = ?", [m, i])
        execute(conn, "INSERT INTO audit_log (user_id, entity, entity_id, action, before_json, after_json) VALUES (?, 'stock_item.min_qty', ?, 'update', ?, ?)",
                [user_id, str(i), json.dumps({"min": found[i]["min_qty"]}), json.dumps({"min": m})])
        changed += 1
    return {"changed": changed}


def set_minimum(conn: Connection, item_id: int, min_qty: int | None, user_id: int) -> dict:
    import json

    before = one(conn, "SELECT min_qty FROM stock_item WHERE id = ?", [item_id])
    if not before:
        raise HttpError(404, "stock item not found")
    execute(conn, "UPDATE stock_item SET min_qty = ? WHERE id = ?", [min_qty, item_id])
    execute(conn, "INSERT INTO audit_log (user_id, entity, entity_id, action, before_json, after_json) VALUES (?, 'stock_item.min_qty', ?, 'update', ?, ?)",
            [user_id, str(item_id), json.dumps({"min": before["min_qty"]}), json.dumps({"min": min_qty})])
    return {"id": item_id, "min": min_qty}
