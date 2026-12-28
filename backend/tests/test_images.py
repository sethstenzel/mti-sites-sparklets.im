from io import BytesIO

import pytest
from PIL import Image

import main

EDIT = {"to_name": "Ada", "from_name": "Grace", "message": "Hello"}


def stored(images_dir):
    return sorted(images_dir.iterdir())


def test_location_and_camera_details_are_removed(create, images_dir):
    exif = Image.Exif()
    exif[0x0110] = "SecretCam 3000"  # camera model
    exif.get_ifd(0x8825).update({1: "N", 2: (51.0, 30.0, 0.0)})  # GPS latitude
    out = BytesIO()
    Image.new("RGB", (60, 40), "red").save(out, format="JPEG", exif=exif)
    original = Image.open(BytesIO(out.getvalue())).getexif()
    assert original.get_ifd(0x8825) and b"SecretCam" in out.getvalue()  # the upload has both

    assert create(image=out.getvalue()).status_code == 201
    [path] = stored(images_dir)
    assert not Image.open(path).getexif()
    assert b"SecretCam" not in path.read_bytes()


def test_sideways_photos_are_turned_upright(create, images_dir, make_image):
    exif = Image.Exif()
    exif[0x0112] = 6  # stored rotated by 90 degrees
    create(image=make_image(size=(60, 40), fmt="JPEG", exif=exif))
    assert Image.open(stored(images_dir)[0]).size == (40, 60)


def test_photos_become_capped_jpegs_with_transparency_filled(create, images_dir, make_image):
    clear = make_image(color=(0, 0, 0, 0), size=(2000, 1000), mode="RGBA")
    create(image=clear, card_color="#ff0000")
    image = Image.open(stored(images_dir)[0])
    assert (image.format, image.size) == ("JPEG", (main.MAX_IMAGE_WIDTH, 500))
    red, green, blue = image.getpixel((10, 10))
    assert red > 245 and green < 10 and blue < 10


def test_shared_photo_survives_until_its_last_sparklet_is_deleted(
    client, create, admin, images_dir
):
    first, second = (create().json()["public_id"] for _ in range(2))
    assert len(stored(images_dir)) == 1  # identical photos share one file

    client.delete(f"/api/sparklets/{first}", headers=admin)
    assert len(stored(images_dir)) == 1
    client.delete(f"/api/sparklets/{second}", headers=admin)
    assert stored(images_dir) == []


def test_creator_delete_keeps_a_photo_someone_else_uses(client, create, images_dir):
    first, second = (create().json() for _ in range(2))
    for sparklet, photos_left in ((first, 1), (second, 0)):
        headers = {"X-Delete-Key": sparklet["delete_key"]}
        url = f"/api/sparklets/{sparklet['public_id']}"
        assert client.delete(url, headers=headers).status_code == 200
        assert len(stored(images_dir)) == photos_left


def test_replacing_a_photo_keeps_the_old_one_only_while_it_is_shared(
    client, create, admin, images_dir, make_image
):
    first, second = (create().json()["public_id"] for _ in range(2))
    [old] = stored(images_dir)
    files = {"image": ("new.png", make_image(color="blue"), "image/png")}

    client.put(f"/api/sparklets/{first}", data=EDIT, files=files, headers=admin)
    assert old.exists() and len(stored(images_dir)) == 2
    client.put(f"/api/sparklets/{second}", data=EDIT, files=files, headers=admin)
    assert not old.exists() and len(stored(images_dir)) == 1


def test_editing_text_keeps_the_photo(client, create, admin, images_dir):
    public_id = create().json()["public_id"]
    before = stored(images_dir)
    client.put(f"/api/sparklets/{public_id}", data=EDIT, headers=admin)
    assert stored(images_dir) == before


@pytest.mark.parametrize("kind", ["not an image", "truncated"])
def test_unreadable_files_are_rejected(create, images_dir, make_image, kind):
    photo = make_image(size=(400, 300), fmt="JPEG")
    data = b"hello" if kind == "not an image" else photo[: len(photo) // 2]
    assert create(image=data).status_code == 400
    assert stored(images_dir) == []


def test_oversized_photos_are_rejected(create, images_dir, make_image, monkeypatch):
    photo = make_image()
    monkeypatch.setattr(main, "MAX_IMAGE_PIXELS", 60 * 40 - 1)
    assert create(image=photo).status_code == 400
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", len(photo) - 1)
    assert create(image=photo).status_code == 413
    assert stored(images_dir) == []


def test_image_names_depend_on_the_secret_key(monkeypatch):
    name = main.image_name_for(b"photo")
    monkeypatch.setattr(main, "IMAGE_HASH_KEY", b"another-key")
    assert main.image_name_for(b"photo") != name
