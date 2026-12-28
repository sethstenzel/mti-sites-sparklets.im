import pytest

import main

EDIT = {"to_name": "X", "from_name": "Y", "message": "Changed"}
BAD_TOKENS = [
    pytest.param({}, id="missing"),
    pytest.param({"X-Admin-Token": "wrong"}, id="wrong"),
    pytest.param({"X-Admin-Token": "café".encode()}, id="non-english"),
]


@pytest.mark.parametrize("headers", BAD_TOKENS)
def test_admin_routes_refuse_bad_tokens(client, create, headers):
    url = f"/api/sparklets/{create().json()['public_id']}"

    assert client.get("/api/admin/check", headers=headers).status_code == 401
    assert client.get("/api/sparklets", headers=headers).status_code == 401
    assert client.put(url, data=EDIT, headers=headers).status_code == 401
    assert client.delete(url, headers=headers).status_code == 401
    assert client.get(url).json()["message"] == "Hello"  # still there, unchanged


def test_admin_routes_are_disabled_without_a_configured_token(client, monkeypatch):
    monkeypatch.setattr(main, "ADMIN_TOKEN", "")
    assert client.get("/api/sparklets", headers={"X-Admin-Token": ""}).status_code == 503


def test_admin_check_accepts_the_token(client, admin):
    assert client.get("/api/admin/check", headers=admin).status_code == 200
