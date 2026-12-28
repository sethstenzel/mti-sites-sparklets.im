from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import database
import main

ADMIN_TOKEN = "test-admin-token"


@pytest.fixture(autouse=True)
def images_dir(tmp_path, monkeypatch):
    """Point every test at an empty temporary database and image folder, never real data."""
    folder = tmp_path / "imgs"
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.sqlite")
    monkeypatch.setattr(main, "IMAGES_DIR", folder)
    monkeypatch.setattr(main, "ADMIN_TOKEN", ADMIN_TOKEN)
    monkeypatch.setattr(main, "IMAGE_HASH_KEY", b"test-key")
    return folder


@pytest.fixture
def client(images_dir):
    # raise_server_exceptions=False: an unhandled error shows up as a 500, as in production
    with TestClient(main.app, raise_server_exceptions=False) as test_client:
        yield test_client


@pytest.fixture
def admin():
    return {"X-Admin-Token": ADMIN_TOKEN}


@pytest.fixture
def make_image():
    def _make(color="red", size=(60, 40), fmt="PNG", mode="RGB", **save_options):
        out = BytesIO()
        Image.new(mode, size, color).save(out, format=fmt, **save_options)
        return out.getvalue()

    return _make


@pytest.fixture
def create(client, make_image):
    """Create a sparklet; keyword arguments override form fields."""

    def _create(image=None, **fields):
        data = {"to_name": "Ada", "from_name": "Grace", "message": "Hello", **fields}
        files = {"image": ("photo.png", image or make_image(), "image/png")}
        return client.post("/api/sparklets", data=data, files=files)

    return _create
