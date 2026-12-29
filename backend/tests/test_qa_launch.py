"""Launch-readiness QA suite: validates LLM JSON repair, exact 100% shares, UAE support,
integrations status hub, quality invalidation on rewrite, and full end-to-end social/ads/report flows."""

from app.ai.llm import parse_json
from app.ai.services import _exact_pct, normalize_dna, normalize_strategy
from app.ai import mock

from .conftest import register
from .test_discovery import ANSWERS
from .test_flow import run_job


def test_parse_json_repairs_common_llm_slips():
    # Think tags + markdown fence + trailing comma
    raw = '<think>reasoning...</think>\n```json\n{"a": 1, "b": [2, 3,],}\n```'
    assert parse_json(raw) == {"a": 1, "b": [2, 3]}
    # Prose surrounding smart-quoted JSON
    raw2 = 'Here is the result:\n{“ok”: true, “items”: [“أ”, “ب”,],}\nHope this helps!'
    assert parse_json(raw2) == {"ok": True, "items": ["أ", "ب"]}


def test_exact_pct_always_sums_to_100():
    rows = [{"share": 33}, {"share": 33}, {"share": 33}]
    assert sum(r["share"] for r in _exact_pct(rows, "share")) == 100
    rows2 = [{"pct": 1}, {"pct": 2}, {"pct": 4}]
    assert sum(r["pct"] for r in _exact_pct(rows2, "pct")) == 100


def test_normalize_dna_and_strategy_invariants():
    dna_raw = mock.brand_dna({"name": "صيت"})
    dna_raw["palette"][0]["hex"] = "c109d9"  # missing '#'
    dna_raw["pillars"] = [{"name": "ثقة", "share": 1}, {"name": "مبيعات", "share": 1}, {"name": "تعليم", "share": 1}]
    dna = normalize_dna(dna_raw, "صيت")
    assert dna["names"][0]["ar"] == "صيت"
    assert dna["palette"][0]["hex"] == "#C109D9"
    assert sum(p["share"] for p in dna["pillars"]) == 100
    assert len(dna["voice_do"]) >= 1 and len(dna["voice_dont"]) >= 1

    st_raw = mock.strategy()
    st_raw["content_pillars"] = [{"name": "أ", "share": 1}, {"name": "ب", "share": 1}, {"name": "ج", "share": 1}]
    st = normalize_strategy(st_raw)
    assert sum(p["share"] for p in st["content_pillars"]) == 100


def test_integrations_status_and_uae_economics(client):
    h = register(client)
    r = client.get("/api/integrations/status", headers=h)
    assert r.status_code == 200
    ids = {i["id"] for i in r.json()["items"]}
    assert ids == {"ai", "meta_social", "meta_ads", "stock", "images", "voice", "storage", "worker"}

    ec = client.post("/api/usage/economics", headers=h, json={}).json()
    mkts = {m["market"] for m in ec["markets"]}
    assert mkts == {"EG", "SA", "AE"}
    assert "trends" in ec["per_call"] and "quality" in ec["per_call"] and "report" in ec["per_call"]


def test_uae_brand_full_qa_pipeline(client):
    h = register(client)
    b = client.post("/api/brands", headers=h, json={
        "vertical": "clinics",
        "idea": "عيادة أسنان متخصصة في دبي مع حجز سريع عبر الواتساب",
        "market": "AE",
        "dialect": "msa",
    }).json()
    bid = b["id"]
    assert b["brief"]["market"] == "AE"

    client.put(f"/api/brands/{bid}/discovery", headers=h, json={"answers": ANSWERS})
    run_job(client, h, client.post(f"/api/brands/{bid}/strategy", headers=h).json())
    run_job(client, h, client.post(f"/api/brands/{bid}/generate-dna", headers=h).json())

    # UAE trends
    run_job(client, h, client.post(f"/api/brands/{bid}/trends/scan", headers=h).json())
    trends = client.get(f"/api/brands/{bid}/trends", headers=h).json()
    assert len(trends) >= 3 and trends[0]["market"] == "AE"

    # Calendar -> quality guard -> rewrite invalidates quality review
    run_job(client, h, client.post(f"/api/brands/{bid}/calendar", headers=h, json={"year": 2030, "month": 8}).json())
    pid = client.get(f"/api/brands/{bid}/posts?month=2030-08", headers=h).json()[0]["id"]
    run_job(client, h, client.post(f"/api/posts/{pid}/quality-check", headers=h).json())
    assert client.get(f"/api/brands/{bid}/posts?month=2030-08", headers=h).json()[0]["quality_review"] is not None

    run_job(client, h, client.post(f"/api/posts/{pid}/regenerate", headers=h, json={"instruction": "خليه أقصر"}).json())
    assert client.get(f"/api/brands/{bid}/posts?month=2030-08", headers=h).json()[0]["quality_review"] is None

    # Social connect-all -> approve -> publish-now -> sync metrics -> monthly report
    assert client.post("/api/social/mock/connect-all", headers=h).status_code == 200
    client.patch(f"/api/posts/{pid}", headers=h, json={"approved": True})
    pub = client.post(f"/api/posts/{pid}/publish-now", headers=h, json={"platforms": ["instagram", "facebook"]})
    assert pub.status_code == 200 and pub.json()["status"] == "published"

    rep_id = run_job(client, h, client.post(f"/api/brands/{bid}/reports/generate", headers=h, json={"month": "2030-08"}).json())["result"]["report_id"]
    rep = client.get(f"/api/brands/{bid}/reports", headers=h).json()[0]
    assert rep["id"] == rep_id and rep["stats"]["published"] == 1
    assert rep["stats"]["engagement"]["reach"] == 0  # demo accounts publish, but their made-up numbers never enter a report
