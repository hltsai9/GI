"""Admin tools for test sites: delete a test delivery completely, reset a location's starting count."""
from datetime import datetime, timezone

import pytest
from conftest import admin_headers, on_hand, ref_ids, row, user_id
from fastapi.testclient import TestClient

from gi.app import build_app
from gi.db import connect, one, rows
from gi.importing.importer import poll
from gi.importing.mock_source import MockIssueSource
from gi.ledger import invariant_violations
from gi.services.counts import CountLine, StartingCountInput, save_starting_count
from gi.services.deliveries import DeliveryInput, DeliveryLine, post_delivery

pytestmark = pytest.mark.usefixtures("fresh_db")
NOW = datetime(2026, 11, 20, 19, 0, tzinfo=timezone.utc)  # 12:00 Phoenix


def gown_l(qty, loc="P1"):
    ids = ref_ids()
    return DeliveryLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], locationId=ids["loc"][loc], qty=qty)


def test_admin_deletes_a_test_delivery_completely():
    c = TestClient(build_app())
    keep = post_delivery(DeliveryInput(receivedAt="2026-11-20T14:00:00Z", lines=[gown_l(30)]), "k1", user_id("dev-floor"), NOW)
    test = post_delivery(DeliveryInput(receivedAt="2026-11-20T15:00:00Z", lines=[gown_l(7), gown_l(4, "P2")]), "k2", user_id("dev-floor"), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 37
    assert c.delete(f"/api/deliveries/{test['id']}", headers={"x-dev-user": "dev-lead"}).status_code == 403
    r = c.delete(f"/api/deliveries/{test['id']}", headers=admin_headers())
    assert r.status_code == 200 and r.json()["lines"] == 2
    assert (on_hand("GOWN", "White", "LG", "P1"), on_hand("GOWN", "White", "LG", "P2")) == (30, 0)
    with connect() as conn:
        assert [d["id"] for d in rows(conn, "SELECT id FROM delivery")] == [keep["id"]]
        assert one(conn, "SELECT action, entity FROM audit_log WHERE entity = 'delivery'") == {"action": "delete", "entity": "delivery"}
        assert invariant_violations(conn) == []
    assert c.delete(f"/api/deliveries/{test['id']}", headers=admin_headers()).status_code == 404


def test_admin_resets_a_starting_count():
    ids = ref_ids()
    c = TestClient(build_app())
    post_delivery(DeliveryInput(receivedAt="2026-11-20T13:00:00Z", lines=[gown_l(10)]), "k1", user_id("dev-floor"), NOW)
    for loc in ("P1", "P2"):
        save_starting_count(StartingCountInput(locationId=ids["loc"][loc], asOf="2026-11-20T14:00:00Z", counts=[
            CountLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], qty=50)]), user_id(), NOW)
    poll(MockIssueSource([row("2026-11-20 08:00:00", SUIT_BARCODE="A"), row("2026-11-20 08:01:00", SUIT_BARCODE="B", SUIT_LEVEL="FAB2")],
                         lambda: NOW), NOW)   # 08:00 Phoenix = 15:00 UTC, after the starting counts
    assert (on_hand("GOWN", "White", "LG", "P1"), on_hand("GOWN", "White", "LG", "P2")) == (49, 49)
    assert c.delete(f"/api/starting-counts/{ids['loc']['P1']}", headers={"x-dev-user": "dev-lead"}).status_code == 403
    r = c.delete(f"/api/starting-counts/{ids['loc']['P1']}", headers=admin_headers())
    assert r.status_code == 200 and r.json()["issuesWaiting"] == 1
    # P1: back to deliveries only, the issue waits; P2 untouched.
    assert (on_hand("GOWN", "White", "LG", "P1"), on_hand("GOWN", "White", "LG", "P2")) == (10, 49)
    with connect() as conn:
        assert one(conn, "SELECT status FROM issue_import WHERE suit_barcode = 'A'")["status"] == "before_start"  # type: ignore[index]
        assert invariant_violations(conn) == []
    # A new starting count works again and counts the issue after it.
    save_starting_count(StartingCountInput(locationId=ids["loc"]["P1"], asOf="2026-11-20T14:30:00Z", counts=[
        CountLine(garmentTypeId=ids["type"]["GOWN"], colorId=ids["color"]["White"], sizeId=ids["size"]["LG"], qty=40)]), user_id(), NOW)
    assert on_hand("GOWN", "White", "LG", "P1") == 39
    assert c.delete(f"/api/starting-counts/{ids['loc']['P2']}", headers=admin_headers()).status_code == 200
    assert c.delete(f"/api/starting-counts/{ids['loc']['P2']}", headers=admin_headers()).status_code == 404
