"""Design studio: options per post, the picture reviewer, style study, and the two safety fixes that came with it."""

import pytest

from app.ai import designs, images, llm, templates
from app.config import get_settings

from .conftest import register
from .test_features import ready_brand
from .test_flow import PNG, run_job

JPG = b"\xff\xd8\xff" + b"0" * 50


def one_post(client, h):
    brand = ready_brand(client, h)
    run_job(client, h, client.post(f"/api/brands/{brand['id']}/calendar", headers=h, json={"year": 2030, "month": 3}).json())
    return brand, client.get(f"/api/brands/{brand['id']}/posts?month=2030-03", headers=h).json()[0]


def make(client, h, pid, **body):
    return run_job(client, h, client.post(f"/api/posts/{pid}/designs", headers=h, json=body).json())["result"]


def test_both_modes_then_choose(client):
    h = register(client)
    _, post = one_post(client, h)
    options = make(client, h, post["id"])["variants"]
    assert {o["mode"] for o in options} == {"template", "ai"}
    layouts = [o["layout"] for o in options if o["mode"] == "template"]
    assert len(layouts) == len(set(layouts)) == 3
    assert all(o["verdict"] == "unchecked" and o["score"] is None for o in options)  # no reviewer configured: say so, no fake score

    ai = next(o for o in options if o["mode"] == "ai")
    p = client.post(f"/api/posts/{post['id']}/designs/{ai['id']}/choose", headers=h).json()
    assert p["design"]["mode"] == "ai" and p["design"]["ai_design_url"] == ai["image_url"] and not p["approved"]
    # New words: the picture with the old words painted in must go
    p = client.patch(f"/api/posts/{post['id']}", headers=h, json={"headline": "كلام جديد خالص"}).json()
    assert p["design"]["mode"] == "template" and not p["design"]["ai_design_url"] and all(v["mode"] != "ai" for v in p["design"]["variants"])
    t = p["design"]["variants"][0]
    p = client.post(f"/api/posts/{post['id']}/designs/{t['id']}/choose", headers=h).json()
    assert p["design"]["layout"] == t["layout"]
    assert client.post(f"/api/posts/{post['id']}/designs/nope/choose", headers=h).status_code == 404
    other = register(client, "b@b.test", "شركة تانية")
    assert client.post(f"/api/posts/{post['id']}/designs", headers=other, json={}).status_code == 404


@pytest.fixture()
def reviewer(monkeypatch):
    """A stand-in for the vision model."""
    box = {"answers": [], "calls": []}
    monkeypatch.setattr(designs, "vision_ready", lambda: True)

    def fake(db, prompt, pics, **kw):
        box["calls"].append((kw["feature"], len(pics)))
        return box["answers"].pop(0) if len(box["answers"]) > 1 else box["answers"][0]

    monkeypatch.setattr(designs, "vision_json", fake)
    return box


def test_reviewer_drops_misspelled_ai_text(client, reviewer):
    h = register(client)
    _, post = one_post(client, h)
    post = client.patch(f"/api/posts/{post['id']}", headers=h, json={"subheadline": "من الفرن للصحن"}).json()
    good = {"score": 90, "looks_generated": False, "text_read": f"«{post['headline']}» {post['design']['subheadline']} قهوة", "notes": []}
    reviewer["answers"] = [{**good, "text_read": "كلام ملخبط"}, good]
    options = make(client, h, post["id"], mode="ai")["variants"]
    assert len(options) == 2 and all(o["verdict"] == "pass" for o in options)
    assert len(reviewer["calls"]) == 3  # the misspelled take was thrown away and replaced


def test_reviewer_caps_ai_looking_photo(client, reviewer):
    h = register(client)
    _, post = one_post(client, h)
    reviewer["answers"] = [{"score": 95, "looks_generated": True, "text_read": "", "notes": ["الإضاءة بلاستيك"]}]
    photo = [o for o in make(client, h, post["id"], mode="template")["variants"] if o["bg_url"]]
    assert photo and all(o["score"] == 55 and o["verdict"] == "fail" for o in photo)


def test_style_refs_and_study(client, reviewer):
    h = register(client)
    brand, _ = one_post(client, h)
    base = f"/api/brands/{brand['id']}/style"
    files = [("files", (f"{i}.jpg", JPG, "image/jpeg")) for i in range(3)]
    assert client.post(f"{base}/refs", headers=h, data={"kind": "nope"}, files=files).status_code == 422
    assert client.post(f"{base}/refs", headers=h, data={"kind": "competitor"}, files=[("files", ("a.svg", b"<svg/>", "image/svg+xml"))]).status_code == 415
    refs = client.post(f"{base}/refs", headers=h, data={"kind": "competitor"}, files=files).json()["style"]["refs"]
    assert len(refs) == 3
    reviewer["answers"] = [{"summary": "هادي ودافي", "do": ["خط كبير"], "avoid": ["زحمة"], "gap": "محدش بيصوّر المطبخ", "templates": ["collage", "hack", "arch"]}]
    prof = run_job(client, h, client.post(f"{base}/study", headers=h).json())["result"]["profile"]
    assert prof["templates"] == ["collage", "arch"] and reviewer["calls"][-1] == ("style", 3)
    style = client.get(f"/api/brands/{brand['id']}", headers=h).json()["style"]
    assert templates.ranked("restaurants", style)[0] == "collage"
    assert "محدش بيصوّر المطبخ" in templates.as_text("restaurants", style)
    left = client.delete(f"{base}/refs/{refs[0]['id']}", headers=h).json()["style"]
    assert len(left["refs"]) == 2 and left["profile"]
    assert client.post(f"{base}/import", headers=h, json={"kind": "competitor", "username": "a b?x"}).status_code == 422
    assert client.post(f"{base}/import", headers=h, json={"kind": "competitor", "username": "@rival"}).status_code == 409


def test_competitor_posts_never_reach_the_image_model(client, monkeypatch):
    h = register(client)
    brand, post = one_post(client, h)
    for kind in ("competitor", "own", "product"):
        client.post(f"/api/brands/{brand['id']}/style/refs", headers=h, data={"kind": kind}, files=[("files", ("a.jpg", JPG, "image/jpeg"))])
    refs = client.get(f"/api/brands/{brand['id']}", headers=h).json()["style"]["refs"]
    product = [r["url"] for r in refs if r["kind"] == "product"]
    seen, real = [], images.make_photo
    monkeypatch.setattr(images, "make_photo", lambda *a, **k: seen.append(k.get("refs")) or real(*a, **k))
    make(client, h, post["id"])
    assert seen and all(r == product for r in seen)


def test_offer_templates_need_a_real_offer():
    assert not {"ticket", "price"} & set(templates.ranked("restaurants", None))
    assert "price" in templates.ranked("restaurants", None, has_badge=True)
    assert templates.ranked("cars", None, facts=3)[0] == "spec" and templates.ranked("cars", None)[-1] == "spec"
    assert templates.ranked("cars", None, ["poster"], facts=3)[-1] == "poster"  # not twice in a row


def test_fal_request_shapes(monkeypatch):
    monkeypatch.setattr(images, "load_bytes", lambda u, n=0: JPG)
    url, body = images._fal_request("p", 1080, 1920, ["x"], True)
    assert url.endswith("nano-banana-2/edit") and body["aspect_ratio"] == "9:16" and body["image_urls"][0].startswith("data:image/jpeg;base64,")
    url, body = images._fal_request("p", 1080, 1080, [], False)
    assert url.endswith("nano-banana-2") and "image_urls" not in body
    monkeypatch.setattr(get_settings(), "fal_model", "fal-ai/flux/schnell")
    assert images._fal_request("p", 1080, 1080, [], False)[1]["image_size"] == {"width": 1080, "height": 1080}


def test_no_retired_models(monkeypatch):
    for k in ("GROQ_API_KEY", "GEMINI_API_KEY"):
        monkeypatch.setenv(k, "x")
    names = llm.candidate_models("fast") + llm.candidate_models("quality")
    assert names[0] == "groq/openai/gpt-oss-20b" and not any("llama" in n or "2.0-flash" in n for n in names)


def test_app_keys_are_admin_only_even_without_admins(client, monkeypatch):
    h = register(client)
    monkeypatch.setattr(get_settings(), "admin_emails", "")
    for path in ("meta", "instagram"):
        r = client.post(f"/api/social/{path}/configure", headers=h, json={"app_id": "123456789", "app_secret": "a" * 32})
        assert r.status_code == 403


def test_turning_an_ad_on_needs_spend_confirmation(client):
    h = register(client)
    brand = ready_brand(client, h)
    client.post("/api/social/mock/connect", headers=h, json={"platform": "meta_ads"})
    job = client.post(f"/api/brands/{brand['id']}/ads/plan", headers=h, json={"objective": "مبيعات", "budget": 1000, "days": 5, "platforms": ["Instagram + Facebook"]}).json()
    plan = run_job(client, h, job)["result"]["plan"]
    cid = client.post("/api/ads/campaigns", headers=h, json={"brand_id": brand["id"], "plan": plan}).json()["id"]
    client.post(f"/api/ads/campaigns/{cid}/launch", headers=h)
    url = f"/api/ads/campaigns/{cid}/toggle"
    assert client.patch(url, headers=h, json={"active": True}).status_code == 428
    assert client.patch("/api/ads/meta/object/123/toggle", headers=h, json={"active": True}).status_code == 428
    assert client.patch(url, headers=h, json={"active": True, "confirm_spend": True}).json()["status"] == "active"
    assert client.patch(url, headers=h, json={"active": False}).json()["status"] == "created_paused"  # stopping is always one step
