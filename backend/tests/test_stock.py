from datetime import datetime, timezone

import pytest
from conftest import on_hand, ref_ids, user_id

from gi.auth import HttpError
from gi.db import connect, one, rows
from gi.ledger import invariant_violations
from gi.services.counts import CorrectionInput, CountLine, StartingCountInput, save_correction, save_starting_count
from gi.services.deliveries import CorrectionInput as DCorrection
from gi.services.deliveries import DeliveryInput, DeliveryLine, correct_delivery, post_delivery
from gi.services import stock
from gi.services.stock import stock_summary

pytestmark = pytest.mark.usefixtures("fresh_db")
NOW = datetime(2026, 11, 20, 19, 0, tzinfo=timezone.utc)


@pytest.fixture
def ids():
    return ref_ids()


def line(ids, qty, size="LG", loc="P1"):
    return DeliveryLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"][size],
                        locationId=ids["loc"][loc], qty=qty)


def violations():
    with connect() as c:
        return invariant_violations(c)


def test_post_merges_lines_and_ignores_a_retry(ids):
    u = user_id("dev-floor")
    r = post_delivery(DeliveryInput(lines=[line(ids, 30), line(ids, 10), line(ids, 5, "MED")]), "key-1", u, NOW)
    assert (r["duplicate"], r["total"], r["lines"]) == (False, 45, 2)
    assert post_delivery(DeliveryInput(lines=[line(ids, 30)]), "key-1", u, NOW)["duplicate"] is True
    assert on_hand("GOWN", "White", "LG", "P1") == 40


def test_correction_applies_the_difference_and_void_reverses(ids):
    u = user_id("dev-floor")
    d = post_delivery(DeliveryInput(lines=[line(ids, 60), line(ids, 40, "MED")]), "k", u, NOW)
    with connect() as c:
        lg, med = [r["id"] for r in rows(c, "SELECT id FROM delivery_line WHERE delivery_id = ? ORDER BY id", [d["id"]])]
    assert correct_delivery(d["id"], DCorrection(lines=[{"lineId": lg, "qty": 50}]), u, NOW)["totalDelta"] == -10
    assert on_hand("GOWN", "White", "LG", "P1") == 50
    v = correct_delivery(d["id"], DCorrection(void=True, lines=[]), u, NOW)
    assert (v["voided"], v["totalDelta"]) == (True, -90)
    assert on_hand("GOWN", "White", "MED", "P1") == 0
    assert med > 0
    assert violations() == []


def test_starting_count_keeps_later_deliveries(ids):
    # Delivery 07:00 Phoenix; the count was finished at 06:00 but entered later.
    post_delivery(DeliveryInput(receivedAt="2026-11-20T14:00:00Z", lines=[line(ids, 30)]), "d1", user_id("dev-floor"), NOW)
    save_starting_count(StartingCountInput(locationId=ids["loc"]["P1"], asOf="2026-11-20T13:00:00Z", counts=[
        CountLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], qty=42)]), user_id(), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 72
    assert violations() == []


def test_refuses_to_correct_a_delivery_the_count_includes(ids):
    d = post_delivery(DeliveryInput(receivedAt="2026-11-20T12:00:00Z", lines=[line(ids, 30)]), "d1", user_id("dev-floor"), NOW)
    save_starting_count(StartingCountInput(locationId=ids["loc"]["P1"], asOf="2026-11-20T13:00:00Z", counts=[]), user_id(), NOW)
    with connect() as c:
        dl = one(c, "SELECT id FROM delivery_line WHERE delivery_id = ?", [d["id"]])
    with pytest.raises(HttpError, match="starting count"):
        correct_delivery(d["id"], DCorrection(lines=[{"lineId": dl["id"], "qty": 20}]), user_id(), NOW)  # type: ignore[index]


def test_spot_check_clears_the_unregistered_bucket(ids):
    r = save_correction(CorrectionInput(reason="spot_check", locationId=ids["loc"]["P1"], clearUnregistered=True, items=[
        CountLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], qty=12)]), user_id(), NOW)
    assert len(r["changed"]) == 1  # bucket was already 0
    assert on_hand("GOWN", "White", "LG", "P1") == 12


def test_reorder_list(ids):
    post_delivery(DeliveryInput(lines=[line(ids, 3)]), "k", user_id("dev-floor"), NOW)  # min is 20 in the dev seed
    with connect() as c:
        s = stock_summary(c, NOW)
    ratios = [r["on_hand"] / r["min_qty"] for r in s["reorder"]]
    assert ratios == sorted(ratios)
    assert all(r["on_hand"] < r["min_qty"] for r in s["reorder"])
    assert s["belowMinCount"] == 90
    assert next(t for t in s["totals"] if t["name"] == "Gown")["onHand"] == 3


def test_grid_with_delivered_and_issued(ids):
    post_delivery(DeliveryInput(receivedAt="2026-11-20T14:00:00Z", lines=[line(ids, 30)]), "d1", user_id("dev-floor"), NOW)
    ten_days_ago = datetime(2026, 11, 10, 15, 0, tzinfo=timezone.utc)
    post_delivery(DeliveryInput(lines=[line(ids, 8)]), "d2", user_id("dev-floor"), ten_days_ago)
    with connect() as c:
        def cell(days):
            g = stock.stock_grid(c, ids["type"]["GOWN"], ids["loc"]["P1"], days, NOW)
            return next(x for r in g["rows"] if r["size"] == "LG" for x in r["cells"] if x["colorId"] == ids["color"]["White"])
        assert "delivered" not in cell(None)
        assert (cell(1)["delivered"], cell(1)["issued"], cell(1)["onHand"]) == (30, 0, 38)   # today only
        assert cell(30)["delivered"] == 38                                                   # both deliveries
        one_day = stock.stock_grid(c, ids["type"]["GOWN"], ids["loc"]["P1"], day="2026-11-10")
        assert next(x for r in one_day["rows"] if r["size"] == "LG" for x in r["cells"] if x["colorId"] == ids["color"]["White"])["delivered"] == 8


def test_several_minimums_in_one_save(ids):
    from fastapi.testclient import TestClient
    from gi.app import build_app
    post_delivery(DeliveryInput(lines=[line(ids, 30), line(ids, 10, "MED"), line(ids, 5, "SM")]), "key-min", user_id("dev-floor"), NOW)
    with connect() as c:
        item = {r["size"]: r["id"] for r in rows(c, """SELECT si.id, s.code AS size FROM stock_item si JOIN size s ON s.id = si.size_id
                                                      JOIN garment_type g ON g.id = si.garment_type_id WHERE g.code = 'GOWN'""")}
    c = TestClient(build_app())
    body = {"items": [{"stockItemId": item["LG"], "min": 12}, {"stockItemId": item["MED"], "min": 4}, {"stockItemId": item["SM"], "min": None}]}
    # Floor staff cannot set minimums; the lead sets several at once.
    assert c.put("/api/stock/minimums", json=body, headers={"x-dev-user": "dev-floor"}).status_code == 403
    r = c.put("/api/stock/minimums", json=body, headers={"x-dev-user": "dev-lead"})
    assert r.status_code == 200
    with connect() as conn:
        mins = {i: one(conn, "SELECT min_qty FROM stock_item WHERE id = ?", [i])["min_qty"] for i in item.values()}
    assert (mins[item["LG"]], mins[item["MED"]], mins[item["SM"]]) == (12, 4, None)
    # Saving the same again changes nothing; an unknown item refuses the whole save.
    assert c.put("/api/stock/minimums", json=body, headers={"x-dev-user": "dev-lead"}).json() == {"changed": 0}
    bad = {"items": [{"stockItemId": item["LG"], "min": 99}, {"stockItemId": 999999, "min": 3}]}
    assert c.put("/api/stock/minimums", json=bad, headers={"x-dev-user": "dev-lead"}).status_code == 404
    with connect() as conn:
        assert one(conn, "SELECT min_qty FROM stock_item WHERE id = ?", [item["LG"]])["min_qty"] == 12
    assert c.put("/api/stock/minimums", json={"items": [{"stockItemId": item["LG"], "min": 0}]}, headers={"x-dev-user": "dev-lead"}).status_code == 400


def test_back_dated_delivery_up_to_seven_days(ids):
    # RCV-08 (2026-12-15): up to 7 days back; it lands on its own day in the ledger.
    post_delivery(DeliveryInput(receivedAt="2026-11-14T14:00:00Z", lines=[line(ids, 30)]), "d1", user_id("dev-floor"), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 30
    with connect() as c:
        assert str(one(c, "SELECT day FROM ledger_entry WHERE kind = 'delivery'")["day"]) == "2026-11-14"  # type: ignore[index]
    with pytest.raises(HttpError, match="7 days"):
        post_delivery(DeliveryInput(receivedAt="2026-11-13T18:00:00Z", lines=[line(ids, 30)]), "d2", user_id("dev-floor"), NOW)
    assert violations() == []


def test_back_dated_delivery_before_the_starting_count_is_refused(ids):
    save_starting_count(StartingCountInput(locationId=ids["loc"]["P1"], asOf="2026-11-18T13:00:00Z", counts=[]), user_id(), NOW)
    with pytest.raises(HttpError, match="P1 starting count"):
        post_delivery(DeliveryInput(receivedAt="2026-11-17T14:00:00Z", lines=[line(ids, 30)]), "d1", user_id("dev-floor"), NOW)
    # the other location has no starting count yet, and a time after it is fine
    post_delivery(DeliveryInput(receivedAt="2026-11-17T14:00:00Z", lines=[line(ids, 5, loc="P2")]), "d2", user_id("dev-floor"), NOW)
    post_delivery(DeliveryInput(receivedAt="2026-11-18T14:00:00Z", lines=[line(ids, 5)]), "d3", user_id("dev-floor"), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 5


def test_back_dated_delivery_older_than_a_correction_asks_first(ids):
    earlier = datetime(2026, 11, 18, 21, 0, tzinfo=timezone.utc)
    save_correction(CorrectionInput(reason="found", locationId=ids["loc"]["P1"], items=[
        CountLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], qty=12)]), user_id(), earlier)
    inp = DeliveryInput(receivedAt="2026-11-17T14:00:00Z", lines=[line(ids, 30), line(ids, 4, "MED")])
    with pytest.raises(HttpError) as e:
        post_delivery(inp, "d1", user_id("dev-floor"), NOW)
    assert e.value.status == 409 and e.value.extra["code"] == "later_counts"
    assert [x["item"] for x in e.value.extra["laterCounts"]] == ["Gown · White · LG · P1"]
    assert on_hand("GOWN", "White", "LG", "P1") == 12  # nothing posted
    post_delivery(inp.model_copy(update={"confirmLaterCounts": True}), "d1", user_id("dev-floor"), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 42
    # a delivery after the correction needs no confirmation
    post_delivery(DeliveryInput(receivedAt="2026-11-19T14:00:00Z", lines=[line(ids, 1)]), "d2", user_id("dev-floor"), NOW)
    assert violations() == []
