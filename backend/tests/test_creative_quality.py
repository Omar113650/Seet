"""Regression checks for the content, stills and video export paths."""
from types import SimpleNamespace

import pytest

from app.ai import designs, images, mock, quality, templates, verticals
from app.models import Brand, Post
from app.reels import render, service


@pytest.mark.parametrize("sector", [*verticals.PACKS, "other"])
def test_sector_layouts_and_subject(sector):
    brand = Brand(brief={"vertical": sector}, style={"refs": [
        {"kind": "product", "url": "one", "note": "قطعة", "cut_url": "cut"},
        {"kind": "competitor", "url": "no", "note": "قطعة"},
        {"kind": "product", "url": "two", "note": "أخرى", "cut_url": "cut2"},
    ]})
    posts = [Post(format=fmt, headline="قطعة", caption="", design={}) for fmt in ("post", "story", "post")]
    designs.dress(brand, posts)
    assert len({p.design["layout"] for p in posts}) == 3
    assert [p.design["ratio"] for p in posts] == ["4:5", "9:16", "4:5"]
    assert all(p.design["cuts"][0]["url"] == "cut" for p in posts)
    assert images.product_refs(brand, "قطعة") == ["one"]
    assert images.product_refs(brand, "أخرى") == ["two"]
    assert not images.product_refs(brand, "غير محدد")
    assert templates.pack(sector)["photo"] in images.build_prompt(posts[0], brand)
    assert "top third" in images.build_prompt(posts[0], brand, layout="poster")


@pytest.mark.parametrize("sector", [*verticals.PACKS, "other"])
def test_month_without_products_avoids_repeated_and_empty_layouts(sector):
    posts = [Post(format="post", headline="عنوان", design={"layout": k})
             for k in ("price", "spec", "ticket", "poster", "poster", "poster")]
    designs.dress(Brand(brief={"vertical": sector}), posts)
    keys = [p.design["layout"] for p in posts]
    assert not set(keys) & {"spec", "price", "ticket"}
    assert all(a != b for a, b in zip(keys, keys[1:]))


@pytest.mark.parametrize("rhythm", render.RHYTHMS)
@pytest.mark.parametrize("seconds,count", service.SECONDS.items())
def test_reel_timeline(rhythm, seconds, count):
    scenes = [render.Scene("words", "photo", "voice", 2)] * count + [render.Scene("logo", None, None)]
    durations = render.durations(scenes, rhythm, beat=1, target=seconds)
    step = render.RHYTHMS[rhythm]["xfade"]
    assert sum(durations) - count * step == pytest.approx(seconds, abs=.001)
    assert all(d - step >= 2.75 - .001 for d in durations[:-1])
    assert durations[0] - step == pytest.approx(round(durations[0] - step))


def test_long_voice_is_never_cut():
    durations = render.durations([render.Scene("words", None, "voice", 18, "clip"),
                                  render.Scene("logo", None, "end", 3)], target=15)
    assert durations[0] > 18.4 and durations[1] > 3


def test_reel_checks_include_the_spoken_line_and_graphics():
    post = Post(headline="سؤال", design={"badge": "خصم 75%", "reel": {"scenes": [{"voice": "علاج نهائي"}]}})
    result = quality._heuristic_review(Brand(brief={}), post)
    assert not result["checks"]["claims"]["ok"]
    assert "خصم 75%" in quality._creative_text(post)


def test_rejected_offer_cannot_be_hidden_by_a_correct_title(monkeypatch):
    monkeypatch.setattr(designs, "vision_ready", lambda: True)
    monkeypatch.setattr(designs, "vision_json", lambda *args, **kw: {"score": 99, "text_read": "العنوان خصم 50%"})
    result = designs.review(None, Brand(brief={}), Post(headline="العنوان", design={"badge": "خصم 20%"}), b"test", "ai")
    assert result["verdict"] == "fail"


def test_missing_scene_fallback_preserves_previously_fetched_clip(monkeypatch):
    brand = Brand(brief={})
    post = Post(bg_url="owner", design={"reel": {"scenes": [{}, {}]}})

    def fetch(db, brand, post, i, source):
        if i:
            raise service.AIError("no_photo", "missing")
        current = service.reel_of(post, brand)
        current["scenes"][i]["clip_url"] = "clip"
        service.set_reel(post, current)

    monkeypatch.setattr(service, "scene_photo", fetch)
    service._fill_media(SimpleNamespace(), brand, post)
    assert post.design["reel"]["scenes"] == [{"clip_url": "clip"}, {"bg_url": "owner"}]


@pytest.mark.parametrize("sector", [*verticals.PACKS, "other"])
def test_demo_batch_has_unique_headlines_and_no_fake_offers(sector):
    posts = mock.calendar(30, [], vertical=sector)
    assert len({p["headline"] for p in posts}) == 12
    assert not any(p["badge"] for p in posts)
    assert len({s["photo_query"] for s in mock.reel_script(vertical=sector)["scenes"]}) == 3
