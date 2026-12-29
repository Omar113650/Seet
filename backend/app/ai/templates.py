"""Designer templates and the art direction that goes with each business type.

The drawing itself lives in frontend/lib/templates.ts (same keys). Here: when to use each one, and which ones suit
each sector, in order. A style study of the brand's own and competitors' posts can reorder them per brand.
"""

TEMPLATES = {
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

# Order = first choice first. "photo": how this sector's best photographers actually shoot it.
PACKS = {
    "restaurants": {"templates": ["poster", "collage", "price", "ticket", "typewall"],
                    "photo": "tight food photography, side or 45 degree angle, steam, char and crumbs visible, one hard warm light, dark natural surface, imperfect hand-made plating"},
    "cars": {"templates": ["spec", "poster", "typewall", "collage", "price"],
             "photo": "real car at three-quarter front angle, low camera, golden hour or overcast sky, clean reflections, real street or showroom floor"},
    "real_estate": {"templates": ["arch", "spec", "editorial", "poster", "typewall"],
                    "photo": "architectural photography, straight verticals, late afternoon light, lived-in details, no fisheye"},
    "clinics": {"templates": ["editorial", "arch", "typewall", "stage", "poster"],
                "photo": "calm daylight clinic interior or real hands at work, natural skin texture, no before/after, no plastic smiles"},
    "ecommerce": {"templates": ["stage", "editorial", "price", "ticket", "collage"],
                  "photo": "the product alone in hard directional light with a crisp shadow, one simple prop, seamless coloured background"},
    "creators": {"templates": ["typewall", "editorial", "poster", "collage", "stage"],
                 "photo": "candid portrait or desk scene, window light, 50mm look, real objects"},
}
DEFAULT_PACK = {"templates": ["poster", "editorial", "typewall", "collage", "stage"],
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


def as_text(vertical: str | None, style: dict | None) -> str:
    p = pack(vertical)
    lines = ["Design playbook for this brand:", f"- Preferred layouts, best first: {', '.join(ranked(vertical, style, has_badge=True, facts=3)[:6])}",
             f"- How to shoot it: {p['photo']}"]
    prof = (style or {}).get("profile") or {}
    if prof:
        lines += [f"- Style study: {prof.get('summary', '')}", f"- Do: {'; '.join(prof.get('do') or [])}",
                  f"- Avoid: {'; '.join(prof.get('avoid') or [])}", f"- What competitors are not doing, so we should: {prof.get('gap', '')}"]
    return "\n".join(lines)
