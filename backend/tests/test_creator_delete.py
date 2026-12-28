import sqlite3

import pytest

import database
import main


def test_creator_can_delete_without_an_admin_token(client, create, monkeypatch):
    monkeypatch.setattr(main, "ADMIN_TOKEN", "")
    made = create().json()
    url = f"/api/sparklets/{made['public_id']}"
    headers = {"X-Delete-Key": made["delete_key"]}

    assert client.delete(url, headers=headers).status_code == 200
    assert client.get(url).status_code == 404
    assert client.delete(url, headers=headers).status_code == 404


@pytest.mark.parametrize("key", ["wrong", "café".encode()])
def test_wrong_keys_are_refused(client, create, key):
    url = f"/api/sparklets/{create().json()['public_id']}"
    assert client.delete(url, headers={"X-Delete-Key": key}).status_code == 403
    assert client.get(url).status_code == 200


def test_a_key_only_works_for_its_own_sparklet(client, create):
    mine, other = create().json(), create().json()
    url = f"/api/sparklets/{other['public_id']}"
    assert client.delete(url, headers={"X-Delete-Key": mine["delete_key"]}).status_code == 403
    assert client.get(url).status_code == 200


def test_a_key_does_not_allow_editing(client, create):
    made = create().json()
    edit = {"to_name": "X", "from_name": "Y", "message": "Changed"}
    url = f"/api/sparklets/{made['public_id']}"
    headers = {"X-Delete-Key": made["delete_key"]}
    assert client.put(url, data=edit, headers=headers).status_code == 401


def test_the_key_is_never_shown_again_or_stored_as_is(client, create, admin):
    made = create().json()
    viewed = client.get(f"/api/sparklets/{made['public_id']}")
    listed = client.get("/api/sparklets", headers=admin)
    for text in (viewed.text, listed.text):
        assert "delete_key" not in text
    assert made["delete_key"].encode() not in database.DB_PATH.read_bytes()


def test_existing_databases_are_upgraded_and_old_sparklets_stay_admin_only(client, create, admin):
    public_id = create().json()["public_id"]
    conn = sqlite3.connect(database.DB_PATH)
    conn.execute("ALTER TABLE sparklets DROP COLUMN delete_key_hash")  # as before this feature
    conn.commit()
    conn.close()

    database.init_db()
    database.init_db()  # safe to run on every start

    url = f"/api/sparklets/{public_id}"
    assert client.get(url).json()["message"] == "Hello"
    assert client.delete(url, headers={"X-Delete-Key": "anything"}).status_code == 403
    assert client.delete(url, headers=admin).status_code == 200
