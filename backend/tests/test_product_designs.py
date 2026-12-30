"""Designs drawn from the client's own product: keys match the frontend, and a post only gets one it can carry."""

import re
from pathlib import Path

import pytest

from app.ai import templates

from .conftest import register
from .test_features import ready_brand
from .test_flow import PNG, run_job

FRONT = Path(__file__).resolve().parents[2] / "frontend" / "lib"


@pytest.mark.skipif(not FRONT.exists(), reason="frontend is not next to the backend here")
def test_keys_match_the_frontend():
    drawn = re.findall(r"^  (car_\w+): \{ label:", (FRONT / "designs" / "cars.ts").read_text("utf-8"), re.M)
    products = re.findall(r"^  (product_\w+): \{ label:", (FRONT / "designs" / "products.ts").read_text("utf-8"), re.M)
    assert len(drawn) == 30 and set(drawn + products) == set(templates.CUT_DESIGNS)
    assert set(products) == set(templates.PRODUCT_LAYOUTS)
    assert set(drawn) == set(re.findall(r"\b(car_\w+):", (FRONT / "catalog.ts").read_text("utf-8")))


def cut(label, n=0):
    return {"url": f"/{label}{n}.webp", "label": label}


def test_a_post_never_gets_a_design_it_cannot_fill():
    plain = {"headline": "الهدوء له سرعة تانية خالص"}
    one = templates.cut_ranked("cars", [cut("توسان")], plain, "SA")
    assert len(one) >= 8 and one[0] in one
    needy = {"car_price", "car_salary", "car_callouts", "car_sticker", "car_versus", "car_lookbook", "car_roadsign", "car_contact", "car_keytag", "car_teaser", "car_sadu", "car_plate"}
    assert not needy & set(one)
    assert not {"car_giant", "car_echo", "car_cover"} & set(templates.cut_ranked("cars", [cut("")], plain, "SA"))  # no name to print
    assert "car_price" in templates.cut_ranked("cars", [cut("توسان")], {**plain, "badge": "من 95,000"}, "SA")
    assert "car_sadu" in templates.cut_ranked("cars", [cut("توسان")], {"headline": "كل عام والوطن بخير"}, "SA")
    assert "car_sadu" not in templates.cut_ranked("cars", [cut("توسان")], {"headline": "كل عام والوطن بخير"}, "EG")
    assert "car_contact" in templates.cut_ranked("cars", [cut("باليسيد"), cut("باليسيد", 2)], plain, "SA")
    assert templates.cut_ranked("restaurants", [cut("برجر")], plain)[0] == "product_cover"
    assert templates.cut_ranked("cars", [], plain) == []


def test_month_uses_the_clients_products(client):
    h = register(client)
    brand = ready_brand(client, h)
    client.put(f"/api/brands/{brand['id']}/brief", headers=h, json={**brand["brief"], "vertical": "cars", "market": "SA"})
    for name in ("توسان", "سنتافي", "هايلكس"):
        r = client.post(f"/api/brands/{brand['id']}/style/refs", headers=h, data={"kind": "product", "note": name},
                        files={"files": ("a.png", PNG, "image/png"), "cut": ("c.png", PNG, "image/png")})
        assert r.status_code == 200, r.text
    refs = r.json()["style"]["refs"]
    assert all(x["cut_url"] for x in refs)
    r = client.patch(f"/api/brands/{brand['id']}/style/refs/{refs[0]['id']}", headers=h, json={"note": "الهايلكس"})
    assert r.json()["style"]["refs"][0]["note"] == "الهايلكس"

    run_job(client, h, client.post(f"/api/brands/{brand['id']}/calendar", headers=h, json={"year": 2030, "month": 3}).json())
    posts = [p for p in client.get(f"/api/brands/{brand['id']}/posts?month=2030-03", headers=h).json() if p["format"] != "reel"]
    layouts = [p["design"]["layout"] for p in posts]
    assert all(x in templates.CUT_DESIGNS for x in layouts) and len(set(layouts)) == len(layouts)
    assert all(p["design"]["cuts"] and p["design"]["ratio"] == ("9:16" if p["format"] == "story" else "4:5") for p in posts)

    pid = posts[0]["id"]
    options = run_job(client, h, client.post(f"/api/posts/{pid}/designs", headers=h, json={"mode": "template"}).json())["result"]["variants"]
    assert len(options) == 8 and all(o["cuts"] and o["verdict"] == "unchecked" for o in options)
    p = client.post(f"/api/posts/{pid}/designs/{options[3]['id']}/choose", headers=h).json()
    assert p["design"]["layout"] == options[3]["layout"] and p["design"]["cuts"] == options[3]["cuts"]
    p = client.patch(f"/api/posts/{pid}", headers=h, json={"layout": "car_versus"}).json()
    assert len(p["design"]["cuts"]) == 2


def test_product_design_needs_a_product(client):
    h = register(client)
    brand = ready_brand(client, h)
    run_job(client, h, client.post(f"/api/brands/{brand['id']}/calendar", headers=h, json={"year": 2030, "month": 3}).json())
    post = client.get(f"/api/brands/{brand['id']}/posts?month=2030-03", headers=h).json()[0]
    assert client.patch(f"/api/posts/{post['id']}", headers=h, json={"layout": "car_giant"}).status_code == 409


def test_client_logo_survives_a_new_identity(client):
    h = register(client)
    brand = ready_brand(client, h)
    url = f"/api/brands/{brand['id']}"
    assert client.post(f"{url}/logo", headers=h, files={"file": ("l.jpg", b"\xff\xd8\xff", "image/jpeg")}).status_code == 415
    logo = client.post(f"{url}/logo", headers=h, files={"file": ("l.png", PNG, "image/png")}).json()["dna"]["logo_url"]
    run_job(client, h, client.post(f"{url}/generate-dna", headers=h).json())
    assert client.get(url, headers=h).json()["dna"]["logo_url"] == logo
    assert "logo_url" not in client.delete(f"{url}/logo", headers=h).json()["dna"]
    other = register(client, "b@b.test", "شركة تانية")
    assert client.post(f"{url}/logo", headers=other, files={"file": ("l.png", PNG, "image/png")}).status_code == 404
