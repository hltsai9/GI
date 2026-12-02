import threading

import pytest
from fastapi.testclient import TestClient

from gi import db as gidb
from gi.config import config
from gi.db import db_url, with_named_lock


def test_named_lock_lets_one_caller_run_at_a_time():
    started, release = threading.Event(), threading.Event()
    result = {}

    def hold():
        started.set()
        release.wait(5)
        return "first"

    t = threading.Thread(target=lambda: result.update(first=with_named_lock("test", hold)))
    t.start()
    started.wait(5)
    assert with_named_lock("test", lambda: "second") == (False, None)
    release.set()
    t.join()
    assert result["first"] == (True, "first")
    assert with_named_lock("test", lambda: "third") == (True, "third")
    gidb.dispose()


def test_db_settings_from_mariadb_host(monkeypatch):
    monkeypatch.setattr(config, "MARIADB_HOST", "db.example.local")
    monkeypatch.setattr(config, "MARIADB_PORT", 3307)
    monkeypatch.setattr(config, "MARIADB_PASSWORD", "p@ss:w/rd#1")
    monkeypatch.setattr(config, "MARIADB_DATABASE", "gi_test")
    u = db_url()
    assert (u.host, u.port, u.username, u.password, u.database) == ("db.example.local", 3307, "gi", "p@ss:w/rd#1", "gi_test")
    monkeypatch.setattr(config, "MARIADB_HOST", None)
    assert db_url().database == "gi_test"


@pytest.mark.usefixtures("fresh_db")
def test_api_basics(tmp_path):
    (tmp_path / "index.html").write_text("<!doctype html><title>GI</title>")
    (tmp_path / "app.js").write_text("1")
    from gi.app import build_app
    c = TestClient(build_app(tmp_path))
    assert c.get("/healthz").text == "ok\n"
    assert c.get("/api/health").json() == {"ok": True}
    assert c.get("/api/me", headers={"x-dev-user": "dev-viewer"}).json()["role"] == "viewer"
    assert c.get("/api/nope").status_code == 404
    assert c.get("/api/stock/grid?garmentTypeId=x&locationId=1").status_code == 400
    # roles: a viewer cannot post a delivery
    r = c.post("/api/deliveries", json={"lines": []}, headers={"x-dev-user": "dev-viewer", "idempotency-key": "k"})
    assert r.status_code == 403
    # the web page: files, single-page fallback, no caching of index.html
    assert c.get("/app.js").text == "1"
    page = c.get("/trends")
    assert page.status_code == 200 and "GI" in page.text and page.headers["cache-control"] == "no-cache"
    assert c.get("/missing.js").status_code == 404
    # a folder with its own page (the user-flow prototype at /flows/)
    (tmp_path / "flows").mkdir()
    (tmp_path / "flows" / "index.html").write_text("<title>flows</title>")
    r = c.get("/flows", follow_redirects=False)
    assert r.status_code == 308 and r.headers["location"] == "/flows/"
    assert "flows" in c.get("/flows/").text


def test_server_starts_without_the_database_and_reports_it(monkeypatch):
    import threading

    from gi import server
    from gi.app import Startup

    calls = {"n": 0}

    def failing_migrate():
        calls["n"] += 1
        if calls["n"] < 3:
            raise OSError("Can't connect to MySQL server on 'db' (timed out)")
        return []

    monkeypatch.setattr(server, "migrate", failing_migrate)
    monkeypatch.setattr(server, "apply_startup_seeds", lambda **kw: [])
    monkeypatch.setenv("NO_SCHEDULER", "true")
    sleeps = []
    stop = threading.Event()
    monkeypatch.setattr(stop, "wait", lambda d: sleeps.append(d))
    Startup.ready = False
    try:
        c = TestClient(server.build_app())
        r = c.get("/api/health")
        assert r.status_code == 503 and "starting" in r.json()["error"]
        assert c.get("/healthz").status_code == 200
        assert server._set_up_database(stop) is True
        assert calls["n"] == 3 and sleeps == [5, 10]
        assert Startup.ready and c.get("/api/health").status_code == 200
    finally:
        Startup.ready = True
        Startup.error = None


@pytest.mark.usefixtures("fresh_db")
def test_floor_staff_settings_rights_locations_and_units():
    from gi.app import build_app
    c = TestClient(build_app())
    floor = {"x-dev-user": "dev-floor"}
    meta = c.get("/api/meta", headers=floor).json()
    assert [l["code"] for l in meta["locations"]] == ["P1", "P2"]
    assert {t["code"]: t["unit"] for t in meta["types"]} == {"GOWN": "pieces", "HOOD": "pieces", "BOOT": "pairs"}
    # Sizes & colors and corrections: floor staff, lead and admin. The full count: admin only.
    assert c.post("/api/colors", json={"value": "Teal"}, headers=floor).status_code == 201
    gown = next(t["id"] for t in meta["types"] if t["code"] == "GOWN")
    item = {"garmentTypeId": gown, "colorId": meta["colors"][0]["id"], "sizeId": meta["sizes"][0]["id"], "qty": 5}
    assert c.post("/api/corrections", json={"reason": "found", "locationId": meta["locations"][0]["id"], "items": [item]}, headers=floor).status_code == 201
    loc = meta["locations"][0]["id"]
    for who in ("dev-floor", "dev-lead"):
        h = {"x-dev-user": who}
        assert c.post("/api/starting-counts", json={"locationId": loc, "asOf": "2026-11-01T08:00:00Z", "counts": [item]}, headers=h).status_code == 403
        assert c.post("/api/corrections", json={"reason": "spot_check", "locationId": loc, "items": [item], "clearUnregistered": True}, headers=h).status_code == 403
    # Viewers still cannot change anything; data quality stays lead/admin.
    assert c.post("/api/colors", json={"value": "Mint"}, headers={"x-dev-user": "dev-viewer"}).status_code == 403
    assert c.put("/api/data-quality/excluded", json={"barcode": "x", "excluded": True}, headers=floor).status_code == 403


def test_refuses_a_database_from_before_the_consolidation():
    import pymysql
    from gi.migrate import OLD_DATABASE, migrate
    root = pymysql.connect(host="localhost", user="root", autocommit=True, unix_socket="/run/mysqld/mysqld.sock")
    with root.cursor() as cur:
        cur.execute("DROP DATABASE IF EXISTS gi_old_test")
        cur.execute("CREATE DATABASE gi_old_test")
        cur.execute("GRANT ALL ON gi_old_test.* TO 'gi'@'localhost'")
        cur.execute("CREATE TABLE gi_old_test.schema_migration (name VARCHAR(191) PRIMARY KEY, applied_at DATETIME(6) NULL)")
        cur.execute("INSERT INTO gi_old_test.schema_migration (name) VALUES ('001_schema.sql'), ('003_csv_upload.sql')")
    try:
        with pytest.raises(RuntimeError, match="older GI version"):
            migrate("mysql://gi:gi@localhost:3306/gi_old_test")
        assert "Drop and re-create" in OLD_DATABASE
        # A database from 2026-11-23 (001/002 applied, later migrations 003–005 or none) is refused too.
        with root.cursor() as cur:
            cur.execute("DELETE FROM gi_old_test.schema_migration")
            cur.execute("INSERT INTO gi_old_test.schema_migration (name) VALUES ('001_schema.sql'), ('002_reference_data.sql')")
        with pytest.raises(RuntimeError, match="older GI version"):
            migrate("mysql://gi:gi@localhost:3306/gi_old_test")
    finally:
        with root.cursor() as cur:
            cur.execute("DROP DATABASE gi_old_test")
        root.close()


@pytest.mark.usefixtures("fresh_db")
def test_line_entry_option_is_off_by_default_and_admin_only():
    from conftest import admin_headers
    from gi.app import build_app
    c = TestClient(build_app())
    lead = {"x-dev-user": "dev-lead"}
    assert c.get("/api/meta", headers=lead).json()["options"] == {"lineEntry": False}
    assert c.put("/api/options", json={"lineEntry": True}, headers=lead).status_code == 403
    assert c.put("/api/options", json={"lineEntry": True}, headers=admin_headers()).json() == {"lineEntry": True}
    assert c.get("/api/meta", headers=lead).json()["options"] == {"lineEntry": True}
    assert c.put("/api/options", json={"lineEntry": False}, headers=admin_headers()).json() == {"lineEntry": False}
