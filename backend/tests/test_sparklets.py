import re
from pathlib import Path

import pytest

import main

FRONTEND_LIB = Path(__file__).parents[2] / "frontend" / "src" / "lib"


def test_create_then_view(client, create):
    look = {
        "background_color": "#AABBCC",
        "card_color": "#ffffff",
        "text_color": "#000000",
        "card_rotation": "-4",
        "entry_animation": "pop",
        "font": "pixel",
    }
    response = create(to_name="  Ada  ", message="Hi ☀️", **look)
    assert response.status_code == 201
    public_id = response.json()["public_id"]

    data = client.get(f"/api/sparklets/{public_id}").json()
    assert data["public_id"] == public_id
    assert (data["to_name"], data["from_name"], data["message"]) == ("Ada", "Grace", "Hi ☀️")
    assert data["background_color"] == "#aabbcc"
    assert data["card_rotation"] == -4
    assert (data["entry_animation"], data["font"]) == ("pop", "pixel")
    assert data["created_at"].endswith("Z")
    assert "id" not in data  # the internal numeric id stays private


@pytest.mark.parametrize(
    "field, allowed", [("font", main.FONTS), ("entry_animation", main.ANIMATIONS)]
)
def test_every_font_and_animation_is_saved(client, create, field, allowed):
    for value in allowed:
        public_id = create(**{field: value}).json()["public_id"]
        assert client.get(f"/api/sparklets/{public_id}").json()[field] == value


@pytest.mark.parametrize(
    "file, allowed", [("fonts.js", main.FONTS), ("animations.js", main.ANIMATIONS)]
)
def test_backend_accepts_exactly_what_the_site_offers(file, allowed):
    source = (FRONTEND_LIB / file).read_text(encoding="utf-8")
    assert set(re.findall(r"\{ id: '([^']+)'", source)) == allowed


def test_font_and_animation_are_optional(client, create):
    data = client.get(f"/api/sparklets/{create().json()['public_id']}").json()
    assert (data["font"], data["entry_animation"]) == (main.DEFAULT_FONT, main.DEFAULT_ANIMATION)


@pytest.mark.parametrize(
    "field, value",
    [
        ("to_name", "   "),
        ("from_name", "x" * 21),
        ("message", "x" * 141),
        ("background_color", "red"),
        ("text_color", "#12345"),
        ("card_rotation", "sideways"),
        ("font", "wingdings"),
        ("entry_animation", "explode"),
    ],
)
def test_invalid_fields_are_rejected(client, create, admin, images_dir, field, value):
    assert create(**{field: value}).status_code == 422
    assert client.get("/api/sparklets", headers=admin).json() == []
    assert list(images_dir.iterdir()) == []


def test_list_edit_and_delete(client, create, admin):
    public_id = create().json()["public_id"]
    url = f"/api/sparklets/{public_id}"
    edit = {"to_name": "Bo", "from_name": "Cy", "message": "New", "font": "comic"}

    assert client.put(url, data=edit, headers=admin).status_code == 200
    [listed] = client.get("/api/sparklets", headers=admin).json()
    assert {key: listed[key] for key in edit} == edit

    assert client.delete(url, headers=admin).status_code == 200
    assert client.get(url).status_code == 404


def test_unknown_and_malformed_links(client):
    assert client.get(f"/api/sparklets/{'A' * 22}").status_code == 404
    assert client.get("/api/sparklets/1").status_code == 422
