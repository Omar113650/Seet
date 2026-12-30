"""Designer templates and the art direction that goes with each business type.

The drawing itself lives in frontend/lib/templates.ts (same keys). Here: when to use each one, and which ones suit
each sector, in order. A style study of the brand's own and competitors' posts can reorder them per brand.
"""

import re

TEMPLATES = {
    "folio": {"photo": True, "use": "wide documentary photograph with a quiet caption rail and a precise typographic masthead"},
    "dispatch": {"photo": False, "use": "one useful observation or tip, a short supporting detail and a signed footer"},
    "poster": {"photo": True, "use": "one strong photo with a short dramatic line; food, places, people"},
    "editorial": {"photo": True, "use": "premium product or person, calm magazine page"},
    "arch": {"photo": True, "use": "architecture, interiors, clinics; elegant and quiet"},
    "stage": {"photo": True, "use": "launch of a single product, with a short badge such as 'جديد'"},
    "collage": {"photo": True, "use": "texture, craft and detail; food close-ups, materials, behind the scenes"},
    "spec": {"photo": True, "use": "cars, property, devices; needs 2-3 real facts in 'facts'"},
    "price": {"photo": True, "use": "a real price or deal from the owner, written in 'badge'"},
    "ticket": {"photo": False, "use": "a discount or limited offer given by the owner, written in 'badge'"},
    "typewall": {"photo": False, "use": "a bold question, opinion or tip of 4-8 words; no photo"},
}

# Designs built around the client's own product with its background removed. Drawn by frontend/lib/designs (same keys).
# cuts: how many different products it needs. label: needs the product's name. facts / badge / words: what the text must have.
# when: only offered by itself if the post is really about this; the owner can still pick it by hand.
CUT_DESIGNS = {
    "car_giant": {"cuts": 1, "label": True, "use": "one hero car, its name huge behind it"},
    "car_gauge": {"cuts": 1, "use": "a push to decide, a needle that reaches the answer"},
    "car_roadsign": {"cuts": 3, "label": True, "use": "several models as exits on a highway sign"},
    "car_blueprint": {"cuts": 1, "use": "engineering or inspection, half drawing and half car"},
    "car_plate": {"cuts": 1, "words": 3, "use": "a headline of 1-3 words set as a number plate"},
    "car_parking": {"cuts": 1, "use": "a place waiting at the customer's home"},
    "car_boarding": {"cuts": 1, "use": "travel, holidays and road trips"},
    "car_cover": {"cuts": 1, "label": True, "use": "a premium car as a magazine cover star"},
    "car_salary": {"cuts": 1, "badge": r"^\d{1,2}$", "use": "a date that matters; the day number is in badge"},
    "car_chat": {"cuts": 1, "use": "the answer to a question customers really ask"},
    "car_paintchip": {"cuts": 1, "when": r"لون|أخضر|أحمر|أزرق|أبيض|أسود|رمادي|فضي", "use": "a car with a special colour"},
    "car_racing": {"cuts": 1, "use": "energy, sport trims"},
    "car_road": {"cuts": 1, "use": "trust, a new beginning, the way starts here"},
    "car_contact": {"cuts": 2, "same": True, "use": "two or more angles of the same car"},
    "car_callouts": {"cuts": 1, "facts": 2, "use": "2-4 real features around the car"},
    "car_versus": {"cuts": 2, "label": True, "when": r"ولا|أو |مقارنة|تختار|أنهي|أي ", "use": "two models head to head, asks for comments"},
    "car_lookbook": {"cuts": 6, "label": True, "use": "six models at once, shows the range"},
    "car_newspaper": {"cuts": 1, "when": r"وصل|افتتاح|جديد|خبر|نزل", "use": "real news: an arrival, an opening"},
    "car_halftone": {"cuts": 1, "use": "street style for young buyers"},
    "car_lens": {"cuts": 1, "when": r"قر[ّ]?ب|تفاصيل|تفصيل|داخل|مقاعد|جلد", "use": "one detail worth a close look"},
    "car_teaser": {"cuts": 1, "when": r"خم[ّ]?ن|قريب|تعرف مين|انتظر|استنى", "use": "tease a car before it is announced"},
    "car_stamp": {"cuts": 1, "use": "heritage, collectors' tone"},
    "car_sticker": {"cuts": 1, "facts": 2, "use": "an honest spec sheet"},
    "car_swiss": {"cuts": 1, "use": "calm confidence, one short line"},
    "car_lockscreen": {"cuts": 1, "when": r"جاهز|استلام|تسليم|موعد|ميعاد|رسالة", "use": "a message that arrives as a phone notification"},
    "car_keytag": {"cuts": 1, "when": r"مبروك|تسليم|استلام|مفتاح", "use": "delivery day, congratulations"},
    "car_echo": {"cuts": 1, "label": True, "use": "the car's name repeated like a chant"},
    "car_sadu": {"cuts": 1, "when": r"وطن|رمضان|عيد|تأسيس|علم|أهل", "market": ("SA", "AE"), "use": "national days, Ramadan, Gulf identity"},
    "car_dunes": {"cuts": 1, "use": "off-road, trucks, big SUVs, open road"},
    "car_price": {"cuts": 1, "badge": r"\d", "use": "a real price or instalment, written in badge"},
}

PRODUCT_LAYOUTS = ("product_still", "product_column", "product_cover")
CUT_DESIGNS.update({key: {"cuts": 1} for key in PRODUCT_LAYOUTS})

# Order = first choice first. "photo": how this sector's best photographers actually shoot it.
PACKS = {
    "restaurants": {"templates": ["poster", "folio", "collage", "price", "ticket", "dispatch"],
                    "photo": "tight food photography, side or 45 degree angle, steam, char and crumbs visible, one hard warm light, dark natural surface, imperfect hand-made plating"},
    "cars": {"templates": ["spec", "poster", "typewall", "collage", "price"],
             "photo": "real car at three-quarter front angle, low camera, golden hour or overcast sky, clean reflections, real street or showroom floor"},
    "real_estate": {"templates": ["folio", "spec", "editorial", "arch", "dispatch"],
                    "photo": "architectural photography, straight verticals, late afternoon light, lived-in details, no fisheye"},
    "clinics": {"templates": ["editorial", "folio", "dispatch", "arch", "poster"],
                "photo": "calm daylight clinic interior or real hands at work, natural skin texture, no before/after, no plastic smiles"},
    "ecommerce": {"templates": ["editorial", "price", "folio", "ticket", "collage"],
                  "photo": "the product alone in hard directional light with a crisp shadow, one simple prop, seamless coloured background"},
    "creators": {"templates": ["dispatch", "poster", "folio", "typewall", "editorial"],
                 "photo": "candid portrait or desk scene, window light, 50mm look, real objects"},
}
DEFAULT_PACK = {"templates": ["folio", "editorial", "dispatch", "poster", "collage"],
                "photo": "documentary commercial photography, one clear subject, natural directional light, real surfaces"}


def pack(vertical: str | None) -> dict:
    return PACKS.get(vertical or "", DEFAULT_PACK)


def ranked(vertical: str | None, style: dict | None, recent: list[str] | None = None, *, has_badge: bool = False,
           facts: int = 0) -> list[str]:
    """Templates for one post, best first: the brand's style study, then the sector, minus what the feed just used."""
    learned = [t for t in (((style or {}).get("profile") or {}).get("templates") or []) if t in TEMPLATES]
    order = list(dict.fromkeys([*learned, *pack(vertical)["templates"], *TEMPLATES]))
    if not has_badge:  # these two are built around an offer; without one they would be empty or need an invented one
        order = [t for t in order if t not in ("price", "ticket")]
    if facts < 2:
        order = [t for t in order if t != "spec"] + (["spec"] if "spec" in order else [])
    used = set((recent or [])[:3])
    return [t for t in order if t not in used] + [t for t in order if t in used]


def usable_cuts(style: dict | None) -> list[dict]:
    return [{"url": r["cut_url"], "label": r.get("note") or ""} for r in (style or {}).get("refs") or [] if r.get("kind") == "product" and r.get("cut_url")]


def pick_cuts(style: dict | None, text: str, turn: int = 0) -> list[dict]:
    """The brand's cut-outs for one post: products named in the text first, otherwise a different one each time."""
    cuts = usable_cuts(style)
    named = sorted((c for c in cuts if c["label"] and c["label"].casefold() in text.casefold()),
                   key=lambda c: -len(c["label"]))
    rest = [c for c in cuts if c not in named]
    k = turn % len(rest) if rest else 0
    return named + rest[k:] + rest[:k]


def cut_ranked(vertical: str | None, cuts: list[dict], post: dict, market: str = "", recent: list[str] | None = None, turn: int = 0) -> list[str]:
    """Product designs this post can really carry, best first. post: headline, subheadline, badge, facts, occasion."""
    if not cuts:
        return []
    if vertical != "cars":
        first = {"restaurants": "product_cover", "ecommerce": "product_still",
                 "creators": "product_cover"}.get(vertical, "product_column")
        order = [first, *(k for k in PRODUCT_LAYOUTS if k != first)]
        return sorted(order, key=lambda k: k in (recent or []))
    words = " ".join(str(post.get(k) or "") for k in ("headline", "subheadline", "occasion"))
    labels = list(dict.fromkeys(c["label"] for c in cuts if c["label"]))
    fits, special = [], []
    for key, n in CUT_DESIGNS.items():
        if key in PRODUCT_LAYOUTS:
            continue
        if n.get("same"):
            enough = bool(cuts[0]["label"]) and sum(c["label"] == cuts[0]["label"] for c in cuts) >= n["cuts"]
        elif n.get("label"):
            enough = bool(cuts[0]["label"]) and len(labels) >= n["cuts"]
        else:
            enough = len(cuts) >= n["cuts"]
        if (not enough or len(post.get("facts") or []) < n.get("facts", 0)
                or ("badge" in n and not re.search(n["badge"], str(post.get("badge") or "").strip()))
                or ("words" in n and len(str(post.get("headline") or "").split()) > n["words"])
                or ("market" in n and market not in n["market"])
                or ("when" in n and not re.search(n["when"], words))):
            continue
        (special if "when" in n or "badge" in n or "words" in n else fits).append(key)
    k = (turn * 7) % len(fits) if fits else 0  # 7 steps along, so neighbours in the feed never look related
    order, used = special + fits[k:] + fits[:k], set(recent or [])
    return [t for t in order if t not in used] + [t for t in order if t in used]


def cuts_for(key: str, cuts: list[dict]) -> list[dict]:
    """Exactly the products one design shows: angles of one car, or different cars."""
    n = CUT_DESIGNS[key]
    if n.get("same"):
        return [c for c in cuts if c["label"] == cuts[0]["label"]][:3]
    if n["cuts"] > 1:
        seen: set[str] = set()
        return [c for c in cuts if not (c["label"] in seen or seen.add(c["label"]))][: n["cuts"]]
    return cuts[:1]


def as_text(vertical: str | None, style: dict | None) -> str:
    p = pack(vertical)
    lines = ["Design playbook for this brand:", f"- Preferred layouts, best first: {', '.join(ranked(vertical, style, has_badge=True, facts=3)[:6])}",
             f"- How to shoot it: {p['photo']}"]
    names = list(dict.fromkeys(r["note"] for r in (style or {}).get("refs") or []
                               if r.get("kind") == "product" and r.get("note")))
    if names:
        lines.append(f"- Products with real photos ready to use. Name one exactly like this when a post is about it: {', '.join(names[:12])}")
    prof = (style or {}).get("profile") or {}
    if prof:
        lines += [f"- Style study: {prof.get('summary', '')}", f"- Do: {'; '.join(prof.get('do') or [])}",
                  f"- Avoid: {'; '.join(prof.get('avoid') or [])}", f"- What competitors are not doing, so we should: {prof.get('gap', '')}"]
    return "\n".join(lines)
