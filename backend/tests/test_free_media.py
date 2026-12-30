"""Free-account profile. HTTP tests use recorded shapes and no external credentials."""
import base64
import shutil
import subprocess
from io import BytesIO
from types import SimpleNamespace

import httpx
import pytest
from PIL import Image

from app.ai import images, llm, stock, designs
from app.config import get_settings
from app.models import Brand, Post
from app.reels import stock_video, render


@pytest.fixture
def free(monkeypatch):
    s = get_settings()
    for key, value in {
        "free_ai_only": True, "ai_mode": "auto", "image_provider": "fal", "tts_provider": "azure",
        "fal_key": "unused", "groq_api_key": "dummy", "azure_speech_key": "unused", "openai_api_key": "unused",
        "gemini_api_key": "unused", "llm_quality_models": "other/paid", "cf_account_id": "", "cf_api_token": "",
    }.items():
        monkeypatch.setattr(s, key, value)
    stock._cache.clear()
    yield s
    stock._cache.clear()


def test_only_free_routes_even_when_paid_providers_configured(free):
    assert free.ai_live and free.voice_backend == "edge"
    assert free.image_backend == "off" and not images.can_design()
    assert not stock_video.backend()
    assert set(llm.candidate_models("quality")) == llm.FREE_MODELS
    assert llm.vision_models() == [llm.GROQ_VISION]
    with pytest.raises(RuntimeError):
        llm._call_model("openai/gpt-4o-mini", "text", 100, 5)
    with pytest.raises(llm.AIError, match="CF_ACCOUNT_ID"):
        images.make_photo(SimpleNamespace(get=lambda *a: None, scalar=lambda *a: 0), Brand(), prompt="x", query="x", size=(1080, 1080))
    free.groq_api_key = ""
    assert not free.ai_live and not llm.candidate_models("fast")


def test_health_reports_video_tools_without_paths(client, monkeypatch):
    from app import main
    monkeypatch.setattr(main.shutil, "which", lambda exe: "/private/bin/tool")
    health = client.get("/api/health").json()
    assert health["reel_tools"] is True
    assert "/private" not in str(health)
    monkeypatch.setattr(main.shutil, "which", lambda exe: None)
    assert client.get("/api/health").json()["reel_tools"] is False


def test_cloudflare_payload_and_limit(free):
    free.cf_account_id = "account"
    free.cf_api_token = "dummy"
    assert free.image_backend == "cloudflare"
    png = images._solid_png("#334455")
    def post(url, **kwargs):
        assert url.endswith("/@cf/black-forest-labs/flux-1-schnell")
        assert kwargs["json"]["steps"] == 8
        return httpx.Response(200, json={"result": {"image": base64.b64encode(png).decode()}})
    assert images._cloudflare(SimpleNamespace(post=post), "x") == (png, "image/png")
    with pytest.raises(llm.AIError) as err:
        images._cloudflare(SimpleNamespace(post=lambda *a, **kw: httpx.Response(429)), "x")
    assert err.value.code == "quota"


def test_groq_receives_real_pixels_and_at_most_three_sheets(free, monkeypatch):
    captured = {}
    def capture(url, key, model, prompt, budget, timeout, pics, options):
        captured.update(model=model, prompt=prompt, pics=pics, options=options)
        return "{}", 1, 1
    monkeypatch.setattr(llm, "_call_openai_compat", capture)
    llm._call_model(llm.GROQ_VISION, "look", 400, 10, [images._solid_png("#987654", 140, 90)] * 14)
    assert captured["model"] == "qwen/qwen3.8-27b"
    assert "two columns" in captured["prompt"] and len(captured["pics"]) == 3
    assert all(Image.open(BytesIO(raw)).format == "JPEG" for raw in captured["pics"])
    assert captured["options"]["reasoning_effort"] == "none"


def test_ranking_avoids_repeats_and_handles_no_remaining_asset(free):
    def asset(name, tags, width, height, length):
        return stock.Asset(name, {"url":name}, "", tags, width, height, length)
    options = [asset("bad", "tea", 1080, 1920, 10), asset("cropped", "coffee", 1920, 1080, 2),
               asset("best", "coffee", 1080, 1920, 12), asset("next", "coffee", 720, 1280, 8)]
    assert stock.select_asset(None, options, "coffee", True, 6).url == "best"
    assert stock.select_asset(None, options, "coffee", True, 6, {"best"}).url == "next"
    with pytest.raises(llm.AIError):
        stock.select_asset(None, options, "coffee", True, 6, {a.url for a in options})


def test_reviewed_choice_and_quota_fallback(free, monkeypatch):
    options = [stock.Asset(str(i), {}, f"https://stock.test/{i}", "coffee", 1080, 1920) for i in range(5)]
    fake = httpx.MockTransport(lambda req: httpx.Response(200, content=images._solid_png("#ffffff"),
                                                         headers={"content-type": "image/png"}))
    with httpx.Client(transport=fake) as client:
        def choose():
            return stock.select_asset(client, options, "coffee", True, db=object(), brand=Brand())
        def pick(db, prompt, previews, **kwargs):
            assert len(previews) == 3
            return {"pick": 2}
        monkeypatch.setattr(llm, "vision_json", pick)
        assert choose().url == "1"
        def unavailable(*args, **kwargs):
            raise llm.AIError("upstream_error", "429")
        monkeypatch.setattr(llm, "vision_json", unavailable)
        assert choose().url == "0"
        monkeypatch.setattr(llm, "vision_json", lambda *a, **kw: {"pick": 0})
        with pytest.raises(llm.AIError):
            choose()


def test_pixabay_caches_search_but_not_choice(free):
    calls = []
    def get(url, **kwargs):
        calls.append(url)
        return httpx.Response(200, json={"hits": [
            {"duration":10, "pageURL":str(i), "tags":"coffee", "videos":{"medium":{"url":f"clip{i}","width":720,"height":1280}}}
            for i in range(2)]})
    client = SimpleNamespace(get=get)
    assert stock_video._pick_pixabay(client, "coffee", 4)[0] == "clip0"
    assert stock_video._pick_pixabay(client, "coffee", 4, {"0"})[0] == "clip1"
    assert len(calls) == 1


def test_text_design_with_no_photo_route(free, monkeypatch):
    free.groq_api_key = ""
    db = SimpleNamespace(get=lambda *a: None, scalar=lambda *a: 0, commit=lambda: None)
    monkeypatch.setattr(designs, "_recent_layouts", lambda *a: [])
    post = Post(headline="عنوان", format="post", design={}, day=1)
    result = designs.generate(db, Brand(dna={"font_ar":"Cairo"},brief={}), post, mode="ai")
    assert result["warnings"]
    assert all(v["mode"] == "template" and not v["bg_url"] for v in result["variants"])


def test_wide_clip_keeps_both_edges(tmp_path):
    s = get_settings()
    if not shutil.which(s.ffmpeg_bin) or not shutil.which(s.ffprobe_bin):
        pytest.skip("FFmpeg and FFprobe required")
    source, result = str(tmp_path / "source.mp4"), str(tmp_path / "out.mp4")
    render._run(["-f", "lavfi", "-i",
                 "color=black:s=640x360,drawbox=0:0:60:360:red:t=fill,drawbox=580:0:60:360:blue:t=fill",
                 "-t", "0.5", "-c:v", "libx264", source])
    render._prep_clip(source, result, .5)
    assert render._size(result) == (1080, 1920)
    data = subprocess.check_output([s.ffmpeg_bin, "-v", "error", "-i", result, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"])
    frame = Image.open(BytesIO(data)).convert("RGB")
    assert frame.getpixel((25, 960))[0] > 160 and frame.getpixel((1050, 960))[2] > 160
