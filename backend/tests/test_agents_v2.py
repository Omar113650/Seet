"""Tests for the 10+1 agent architecture: Roster, Trend Radar, Quality Guard, Monthly Report + Strategy feedback, and Public Leads."""

from .conftest import register
from .test_discovery import ANSWERS
from .test_features import ready_brand
from .test_flow import run_job


def test_agent_roster_and_public_leads(client):
    r = client.get("/api/agents/roster")
    assert r.status_code == 200
    data = r.json()
    assert data["coordinator"]["id"] == "coordinator"
    assert len(data["specialists"]) == 10
    assert {s["id"] for s in data["specialists"]} >= {"trends", "quality", "analytics"}

    lead = client.post(
        "/api/public/leads",
        json={"full_name": "أحمد محمود", "email": "ahmed@brand.eg", "phone": "+201001234567", "source": "portfolio"},
    )
    assert lead.status_code == 200
    assert lead.json()["ok"] is True
    assert lead.json()["lead"]["email"] == "ahmed@brand.eg"


def test_trend_radar_and_convert_to_post(client):
    h = register(client)
    brand = ready_brand(client, h)
    bid = brand["id"]

    job = client.post(f"/api/brands/{bid}/trends/scan", headers=h).json()
    res = run_job(client, h, job)["result"]
    assert len(res["trend_ids"]) >= 3

    trends = client.get(f"/api/brands/{bid}/trends", headers=h).json()
    assert len(trends) >= 3 and trends[0]["status"] == "active"

    tid = trends[0]["id"]
    conv = client.post(f"/api/brands/{bid}/trends/{tid}/to-post", headers=h)
    assert conv.status_code == 200
    assert conv.json()["trend"]["status"] == "used"
    assert conv.json()["post"]["headline"] == trends[0]["hook"]

    assert client.delete(f"/api/brands/{bid}/trends/{trends[1]['id']}", headers=h).status_code == 200


def test_quality_guard_reviews_post(client):
    h = register(client)
    brand = ready_brand(client, h)
    bid = brand["id"]
    run_job(client, h, client.post(f"/api/brands/{bid}/calendar", headers=h, json={"year": 2030, "month": 5}).json())
    pid = client.get(f"/api/brands/{bid}/posts?month=2030-05", headers=h).json()[0]["id"]

    # Inject MSA & exaggerated claim to verify heuristic catches it in mock mode
    client.patch(f"/api/posts/{pid}", headers=h, json={"headline": "لماذا تختار عرضنا مضمون 100% اليوم"})
    job = client.post(f"/api/posts/{pid}/quality-check", headers=h).json()
    rev = run_job(client, h, job)["result"]["review"]
    assert rev["score"] < 85
    assert rev["checks"]["dialect"]["ok"] is False
    assert rev["checks"]["claims"]["ok"] is False
    assert len(rev["fixes"]) >= 1

    post = client.get(f"/api/brands/{bid}/posts?month=2030-05", headers=h).json()[0]
    assert post["quality_review"]["score"] == rev["score"]


def test_monthly_report_and_apply_to_strategy(client):
    h = register(client)
    brand = ready_brand(client, h)
    bid = brand["id"]

    client.put(f"/api/brands/{bid}/discovery", headers=h, json={"answers": ANSWERS})
    run_job(client, h, client.post(f"/api/brands/{bid}/strategy", headers=h).json())
    run_job(client, h, client.post(f"/api/brands/{bid}/calendar", headers=h, json={"year": 2030, "month": 6}).json())

    job = client.post(f"/api/brands/{bid}/reports/generate", headers=h, json={"month": "2030-06"}).json()
    rep_id = run_job(client, h, job)["result"]["report_id"]

    reports = client.get(f"/api/brands/{bid}/reports", headers=h).json()
    assert len(reports) == 1 and reports[0]["id"] == rep_id
    assert reports[0]["stats"]["total_posts"] >= 1

    applied = client.post(f"/api/brands/{bid}/reports/{rep_id}/apply-strategy", headers=h)
    assert applied.status_code == 200
    assert applied.json()["report"]["applied_to_strategy"] is True
    assert applied.json()["brand"]["strategy"]["last_report_update"]["month"] == "2030-06"


def test_social_connect_all_publish_now_metrics_and_ads_insights(client):
    h = register(client)
    brand = ready_brand(client, h)
    bid = brand["id"]

    # 1-click mock connect all (Facebook + Instagram + Meta Ads)
    conn = client.post("/api/social/mock/connect-all", headers=h)
    assert conn.status_code == 200
    accts = conn.json()
    assert {a["platform"] for a in accts} >= {"facebook", "instagram", "meta_ads"}

    # Verify account health endpoint
    ver = client.post(f"/api/social/accounts/{accts[0]['id']}/verify", headers=h)
    assert ver.status_code == 200 and ver.json()["ok"] is True

    # Generate calendar, approve post, publish immediately, and sync brand metrics
    run_job(client, h, client.post(f"/api/brands/{bid}/calendar", headers=h, json={"year": 2030, "month": 7}).json())
    pid = client.get(f"/api/brands/{bid}/posts?month=2030-07", headers=h).json()[0]["id"]
    client.patch(f"/api/posts/{pid}", headers=h, json={"approved": True})

    pub = client.post(f"/api/posts/{pid}/publish-now", headers=h, json={"platforms": ["facebook", "instagram"]})
    assert pub.status_code == 200
    assert pub.json()["status"] == "published"
    assert pub.json()["metrics"]["facebook"]["reach"] > 0

    synced = client.post(f"/api/brands/{bid}/metrics/sync", headers=h)
    assert synced.status_code == 200
    assert synced.json()["published_count"] == 1
    assert synced.json()["totals"]["reach"] > 0

    # Ads plan -> save -> launch (PAUSED demo) -> insights
    ad_job = client.post(f"/api/brands/{bid}/ads/plan", headers=h, json={
        "objective": "مبيعات", "budget": 3000, "days": 10, "platforms": ["Instagram + Facebook"],
    }).json()
    plan = run_job(client, h, ad_job)["result"]["plan"]
    camp = client.post("/api/ads/campaigns", headers=h, json={"brand_id": bid, "plan": plan}).json()
    launched = client.post(f"/api/ads/campaigns/{camp['id']}/launch", headers=h)
    assert launched.status_code == 200 and launched.json()["status"] == "created_paused"

    ins = client.get(f"/api/ads/campaigns/{camp['id']}/insights", headers=h)
    assert ins.status_code == 200 and ins.json()["available"] is True and ins.json()["data"]["impressions"] > 0
