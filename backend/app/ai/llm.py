"""LLM gateway: one entry point for every AI call.

- Calls Groq, Gemini, and OpenAI REST APIs directly via httpx (zero serverless/tiktoken issues, fast cold starts).
- Falls back cleanly across configured providers and models.
- Parses JSON tolerantly (strips think tags, fences, trailing commas, smart quotes).
- Records tokens and cost for every call against the company (UsageEvent).
- Enforces a monthly AI budget per company.
"""

import base64
import json
from io import BytesIO
import logging
import os
import re
import time
from collections.abc import Callable
from datetime import datetime, timezone

import httpx
from PIL import Image, ImageOps
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Company, UsageEvent

log = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are a structured JSON API for Seet, an Arabic AI marketing platform. "
    "Output ONLY raw valid JSON matching the requested schema. No markdown fences, no commentary."
)

# Default approximate USD prices per 1M tokens (input, output)
DEFAULT_PRICES: dict[str, tuple[float, float]] = {
    "groq/openai/gpt-oss-120b": (0.15, 0.75),
    "groq/openai/gpt-oss-20b": (0.10, 0.50),
    "gemini/gemini-2.5-flash": (0.15, 0.60),
    "openai/gpt-4o-mini": (0.15, 0.60),
}


class AIError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 3)  # Arabic-heavy text: roughly 3 characters per token


def _repair_json_text(raw: str) -> str:
    """Fixes common minor LLM JSON formatting slips without altering content semantics."""
    s = re.sub(r",\s*([}\]])", r"\1", raw.strip())
    s = re.sub(r"(?m)^\s*//.*$", "", s)
    return s.strip()


def _try_loads(text: str):
    repaired = _repair_json_text(text)
    # Curly quotes go last: they are legal inside an Arabic caption and only wrong when used as JSON quotes.
    for candidate in (text, repaired, repaired.replace("\u201c", '"').replace("\u201d", '"')):
        try:
            return True, json.loads(candidate, strict=False)  # not strict: captions often come with raw line breaks
        except json.JSONDecodeError:
            continue
    return False, None


def parse_json(text: str):
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S).strip()
    if not text:
        raise AIError("invalid_json", "رد الـ AI رجع فاضي")
    ok, data = _try_loads(text)
    if ok:
        return data
    for fence in re.finditer(r"```(?:json|JSON)?\s*(.*?)```", text, flags=re.S):
        ok, data = _try_loads(fence.group(1))
        if ok:
            return data
    starts = [i for i in (text.find("{"), text.find("[")) if i >= 0]
    if starts:
        start = min(starts)
        opener = text[start]
        closer = "}" if opener == "{" else "]"
        end = text.rfind(closer)
        if end > start:
            ok, data = _try_loads(text[start : end + 1])
            if ok:
                return data
        end = max(text.rfind("}"), text.rfind("]"))
        if end > start:
            ok, data = _try_loads(text[start : end + 1])
            if ok:
                return data
    raise AIError("invalid_json", "رد الـ AI مكانش JSON صالح")


def month_spend(db: Session, company_id: str) -> float:
    start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    total = db.scalar(
        select(func.coalesce(func.sum(UsageEvent.cost_usd), 0.0)).where(
            UsageEvent.company_id == company_id, UsageEvent.created_at >= start
        )
    )
    return float(total or 0.0)


def _cost(model: str, in_tok: int, out_tok: int) -> float:
    if get_settings().free_ai_only and model.startswith("groq/"):
        return 0.0  # assumes a Free organization; never a billing-plan check
    overrides = get_settings().price_overrides()
    if model in overrides:
        pi, po = overrides[model]
        return in_tok / 1e6 * pi + out_tok / 1e6 * po
    if model in DEFAULT_PRICES:
        pi, po = DEFAULT_PRICES[model]
        return in_tok / 1e6 * pi + out_tok / 1e6 * po
    return 0.0


def _record(db: Session, *, company_id: str, brand_id: str | None, feature: str, model: str,
            in_tok: int, out_tok: int, cost: float, ms: int, ok: bool) -> None:
    db.add(UsageEvent(company_id=company_id, brand_id=brand_id, feature=feature, model=model,
                      input_tokens=in_tok, output_tokens=out_tok, cost_usd=cost, latency_ms=ms, ok=ok))
    db.commit()


# These models think before they answer, and the thinking is paid from the same output limit. Without room for it
# the limit runs out mid-answer and the JSON comes back empty or cut.
REASONING_HEADROOM = 1500
GROQ_REQUEST_TOKENS = 7800  # Groq's base plan allows 8K tokens a minute per model; leave a little for estimate error


def _groq_options(model_id: str, prompt: str, max_tokens: int) -> dict:
    room = GROQ_REQUEST_TOKENS - estimate_tokens(SYSTEM_PROMPT + prompt)
    asked = min(max_tokens, 6000)  # the size limits the extra room only: a step never gets less than it asked for
    opts: dict = {"max_completion_tokens": max(asked, min(max_tokens + REASONING_HEADROOM, room))}
    if model_id == "qwen/qwen3.8-27b":
        opts.update(reasoning_effort="none", max_completion_tokens=asked)
    if "gpt-oss" in model_id:
        opts.update(reasoning_effort="low", include_reasoning=False)
    return opts


def _key(env_name: str, attr_name: str) -> str:
    s = get_settings()
    if s.free_ai_only and env_name != "GROQ_API_KEY":
        return ""
    return (os.environ.get(env_name) or getattr(s, attr_name, "") or "").strip()


def _mime(data: bytes) -> str:
    return "image/png" if data[:4] == b"\x89PNG" else "image/webp" if data[8:12] == b"WEBP" else "image/jpeg"


def _call_openai_compat(url: str, api_key: str, model_id: str, prompt: str, max_tokens: int, timeout: int,
                 images: list[bytes] | None = None, options: dict | None = None) -> tuple[str, int, int]:
    payload = {
        "model": model_id,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt if not images else [
                {"type": "text", "text": prompt},
                *({"type": "image_url", "image_url": {"url": f"data:{_mime(i)};base64,{base64.b64encode(i).decode()}"}} for i in images)]},
        ],
        "temperature": 0.4,
        **(options or {"max_tokens": max_tokens}),
    }
    with httpx.Client(timeout=timeout) as c:
        resp = c.post(url, headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}, json=payload)
    if resp.status_code >= 400:
        err_msg = ""
        try:
            body = resp.json()
            err_msg = (body.get("error") or {}).get("message") or str(body)[:180]
        except Exception:
            err_msg = resp.text[:180]
        raise RuntimeError(f"HTTP {resp.status_code}: {err_msg}")
    data = resp.json()
    choice = (data.get("choices") or [{}])[0]
    text = (choice.get("message") or {}).get("content") or ""
    if choice.get("finish_reason") == "length":
        log.warning("model %s hit its output limit (%d characters of answer)", model_id, len(text))
    usage = data.get("usage") or {}
    in_tok = int(usage.get("prompt_tokens") or estimate_tokens(prompt))
    out_tok = int(usage.get("completion_tokens") or estimate_tokens(text))
    return text, in_tok, out_tok


def _call_gemini(api_key: str, model_id: str, prompt: str, max_tokens: int, timeout: int,
                 images: list[bytes] | None = None) -> tuple[str, int, int]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}, *(
            {"inlineData": {"mimeType": _mime(i), "data": base64.b64encode(i).decode()}} for i in images or [])]}],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": max_tokens + REASONING_HEADROOM,
            "responseMimeType": "application/json",
            **({"thinkingConfig": {"thinkingLevel": "low"}} if model_id.startswith("gemini-3") else {}),
        },
    }
    with httpx.Client(timeout=timeout) as c:
        resp = c.post(url, headers={"x-goog-api-key": api_key, "Content-Type": "application/json"}, json=payload)
    if resp.status_code >= 400:
        err_msg = ""
        try:
            body = resp.json()
            err_msg = (body.get("error") or {}).get("message") or str(body)[:180]
        except Exception:
            err_msg = resp.text[:180]
        raise RuntimeError(f"HTTP {resp.status_code}: {err_msg}")
    data = resp.json()
    cands = data.get("candidates") or []
    parts = ((cands[0].get("content") or {}).get("parts") or []) if cands else []
    text = "".join(str(p.get("text") or "") for p in parts)
    if cands and cands[0].get("finishReason") == "MAX_TOKENS":
        log.warning("model %s hit its output limit (%d characters of answer)", model_id, len(text))
    meta = data.get("usageMetadata") or {}
    in_tok = int(meta.get("promptTokenCount") or estimate_tokens(prompt))
    out_tok = int(meta.get("candidatesTokenCount") or estimate_tokens(text))
    return text, in_tok, out_tok


GROQ_VISION = "groq/qwen/qwen3.8-27b"
FREE_MODELS = {"groq/openai/gpt-oss-120b", "groq/openai/gpt-oss-20b", GROQ_VISION}


def _vision_inputs(images: list[bytes]) -> tuple[list[bytes], str]:
    """Fit Groq's three-image limit. Preserve ordering and owner/competitor labels in style studies."""
    sheets = []
    step = (len(images) + 2) // 3
    for pos in range(0, len(images), step):
        batch = images[pos:pos + step]
        cols = min(2, len(batch))
        edge = 512 if step > 1 else 1152
        sheet = Image.new("RGB", (cols * edge, ((len(batch) + cols - 1) // cols) * edge), "white")
        for i, data in enumerate(batch):
            with Image.open(BytesIO(data)) as src:
                if src.width * src.height > 32000000:
                    raise ValueError("الصورة كبيرة للمراجعة")
                img = ImageOps.exif_transpose(src)
                img.thumbnail((edge, edge))
                if step == 1:
                    sheet = img.convert("RGB")
                else:
                    sheet.paste(img.convert("RGB"), (i % cols * edge, i // cols * edge))
        out = BytesIO()
        sheet.save(out, "JPEG", quality=89)
        sheets.append(out.getvalue())
    note = (f" Each attached sheet contains up to {step} images in two columns, left to right, then top to bottom. "
            "Number the individual images continuously across sheets, ignoring blank trailing slots.") if step > 1 else ""
    return sheets, note


def _call_model(model: str, prompt: str, max_tokens: int, timeout: int,
                 images: list[bytes] | None = None) -> tuple[str, int, int]:
    if get_settings().free_ai_only and model not in FREE_MODELS:
        raise RuntimeError("الموديل خارج قائمة التجربة المجانية")
    if model.startswith("groq/"):
        key = _key("GROQ_API_KEY", "groq_api_key")
        if not key:
            raise RuntimeError("GROQ_API_KEY غير مضبوط")
        if images:
            if model != GROQ_VISION:
                raise RuntimeError("الموديل ده مش مخصص لمراجعة الصور")
            images, note = _vision_inputs(images)
            prompt += note
        return _call_openai_compat("https://api.groq.com/openai/v1/chat/completions", key, model[5:], prompt, max_tokens, timeout, images,
                                   options=_groq_options(model[5:], prompt, max_tokens))
    if model.startswith("gemini/"):
        key = _key("GEMINI_API_KEY", "gemini_api_key")
        if not key:
            raise RuntimeError("GEMINI_API_KEY غير مضبوط")
        return _call_gemini(key, model[7:], prompt, max_tokens, timeout, images)
    if model.startswith("openai/"):
        key = _key("OPENAI_API_KEY", "openai_api_key")
        if not key:
            raise RuntimeError("OPENAI_API_KEY غير مضبوط")
        return _call_openai_compat("https://api.openai.com/v1/chat/completions", key, model[7:], prompt, max_tokens, timeout, images)
    import litellm

    response = litellm.completion(
        model=model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        max_tokens=max_tokens,
        timeout=timeout,
    )
    text = response.choices[0].message.content or ""
    usage = getattr(response, "usage", None)
    in_tok = getattr(usage, "prompt_tokens", None) or estimate_tokens(prompt)
    out_tok = getattr(usage, "completion_tokens", None) or estimate_tokens(text)
    return text, int(in_tok), int(out_tok)


def candidate_models(tier: str) -> list[str]:
    """Builds an ordered, deduplicated chain of live models based on which API keys are configured."""
    s = get_settings()
    has_groq = bool(_key("GROQ_API_KEY", "groq_api_key"))
    has_gemini = bool(_key("GEMINI_API_KEY", "gemini_api_key"))
    has_openai = bool(_key("OPENAI_API_KEY", "openai_api_key"))
    has_anthropic = bool(_key("ANTHROPIC_API_KEY", "anthropic_api_key"))

    out: list[str] = []

    def add(m: str):
        if m and m not in out:
            out.append(m)

    # Groq shut down its Llama models on 2026-08-16 and Google shut down gemini-2.0-flash on 2026-06-01.
    if has_groq:
        add("groq/openai/gpt-oss-20b" if tier == "fast" else "groq/openai/gpt-oss-120b")
        add("groq/openai/gpt-oss-120b" if tier == "fast" else "groq/openai/gpt-oss-20b")

    if s.free_ai_only:
        return out + [GROQ_VISION] if has_groq else []
    if has_gemini:
        add("gemini/gemini-3.8-flash")

    if has_openai:
        add("openai/gpt-4o-mini")

    # Finally any custom models configured in env whose provider key is present
    for m in s.model_list(tier):
        if m.startswith("groq/") and not has_groq:
            continue
        if m.startswith("gemini/") and not has_gemini:
            continue
        if m.startswith("openai/") and not has_openai:
            continue
        if m.startswith("anthropic/") and not has_anthropic:
            continue
        add(m)

    return out


def probe_providers() -> dict[str, str]:
    """Quick connectivity check for configured live AI providers (never exposes API keys)."""
    results: dict[str, str] = {}
    if _key("GROQ_API_KEY", "groq_api_key"):
        try:
            _call_model("groq/openai/gpt-oss-20b", 'Return {"ok":true}', 256, 15)
            results["groq"] = "ok"
        except Exception as exc:
            results["groq"] = f"error: {str(exc)[:140]}"
    else:
        results["groq"] = "unconfigured"

    if _key("GEMINI_API_KEY", "gemini_api_key"):
        try:
            _call_model("gemini/gemini-3.8-flash", 'Return {"ok":true}', 256, 15)
            results["gemini"] = "ok"
        except Exception as exc:
            results["gemini"] = f"error: {str(exc)[:140]}"
    else:
        results["gemini"] = "unconfigured"

    if _key("OPENAI_API_KEY", "openai_api_key"):
        try:
            _call_model("openai/gpt-4o-mini", 'Return {"ok":true}', 32, 15)
            results["openai"] = "ok"
        except Exception as exc:
            results["openai"] = f"error: {str(exc)[:140]}"
    return results


def complete_json(db: Session, prompt: str, *, company_id: str, feature: str, tier: str = "quality",
                  brand_id: str | None = None, mock: Callable[[], object] | None = None, max_tokens: int = 6000):
    s = get_settings()
    company = db.get(Company, company_id)
    budget = company.monthly_ai_budget_usd if company else s.default_monthly_ai_budget_usd
    if budget and month_spend(db, company_id) >= budget:
        raise AIError("budget_exceeded", "الشركة وصلت لحد ميزانية الـ AI الشهرية")

    if not s.ai_live:
        started = time.monotonic()
        data = mock() if mock else {}
        text = json.dumps(data, ensure_ascii=False)
        _record(db, company_id=company_id, brand_id=brand_id, feature=feature, model="mock",
                in_tok=estimate_tokens(prompt), out_tok=estimate_tokens(text), cost=0.0,
                ms=int((time.monotonic() - started) * 1000), ok=True)
        return data

    models = candidate_models(tier)
    req_timeout = min(s.llm_timeout_seconds, 45) if os.environ.get("VERCEL") else s.llm_timeout_seconds
    last_error: AIError | None = None
    errors_summary: list[str] = []
    all_unreadable = True
    budget_tokens = max_tokens

    for idx, model in enumerate(models):
        msg_content = prompt if idx == 0 else (
            prompt + "\n\nCRITICAL: Return ONLY raw valid JSON matching the exact schema. No markdown fences, no commentary."
        )
        started = time.monotonic()
        try:
            text, in_tok, out_tok = _call_model(model, msg_content, budget_tokens, req_timeout)
        except Exception as exc:
            log.warning("model %s failed: %s", model, exc)
            _record(db, company_id=company_id, brand_id=brand_id, feature=feature, model=model,
                    in_tok=0, out_tok=0, cost=0.0, ms=int((time.monotonic() - started) * 1000), ok=False)
            short = f"{model}: {str(exc)[:140]}"
            errors_summary.append(short)
            last_error = AIError("upstream_error", short)
            all_unreadable = False
            continue

        ms = int((time.monotonic() - started) * 1000)
        cost = _cost(model, in_tok, out_tok)
        try:
            data = parse_json(text)
        except AIError as exc:
            _record(db, company_id=company_id, brand_id=brand_id, feature=feature, model=model,
                    in_tok=in_tok, out_tok=out_tok, cost=cost, ms=ms, ok=False)
            errors_summary.append(f"{model}: invalid_json")
            last_error = exc
            log.warning("model %s returned unreadable JSON: %d characters, %d output tokens", model, len(text), out_tok)
            budget_tokens = max_tokens * 2  # most often the answer was cut, so give the next model more room
            continue

        _record(db, company_id=company_id, brand_id=brand_id, feature=feature, model=model,
                in_tok=in_tok, out_tok=out_tok, cost=cost, ms=ms, ok=True)
        return data

    # If all live providers failed in auto mode (e.g. quota/key revoked), surface clear detail
    if errors_summary:
        raise AIError("invalid_json" if all_unreadable else "upstream_error", " | ".join(errors_summary[:4]))
    raise last_error or AIError("no_models", "مفيش موديلات متظبطة للـ AI")


def vision_models() -> list[str]:
    groq = _key("GROQ_API_KEY", "groq_api_key")
    if get_settings().free_ai_only:
        return [GROQ_VISION] if groq else []
    keys = {"groq": groq, "gemini": _key("GEMINI_API_KEY", "gemini_api_key"), "openai": _key("OPENAI_API_KEY", "openai_api_key")}
    return [m.strip() for m in get_settings().llm_vision_models.split(",") if keys.get(m.strip().split("/", 1)[0])]


def vision_ready() -> bool:
    return get_settings().ai_live and bool(vision_models())


def vision_json(db: Session, prompt: str, images: list[bytes], *, company_id: str, feature: str, brand_id: str | None = None,
                max_tokens: int = 2000):
    """Like complete_json, for models that can look at pictures. The images are sent inline, never as public links."""
    s = get_settings()
    company = db.get(Company, company_id)
    budget = company.monthly_ai_budget_usd if company else s.default_monthly_ai_budget_usd
    if budget and month_spend(db, company_id) >= budget:
        raise AIError("budget_exceeded", "الشركة وصلت لحد ميزانية الـ AI الشهرية")
    errors = []
    for model in vision_models():
        started = time.monotonic()
        in_tok = out_tok = 0
        try:
            text, in_tok, out_tok = _call_model(model, prompt, max_tokens, s.llm_timeout_seconds, images)
            data = parse_json(text)
        except Exception as exc:
            log.warning("vision model %s failed: %s", model, exc)
            errors.append(f"{model}: {str(exc)[:140]}")
            data = None
        _record(db, company_id=company_id, brand_id=brand_id, feature=feature, model=model, in_tok=in_tok, out_tok=out_tok,
                cost=_cost(model, in_tok, out_tok), ms=int((time.monotonic() - started) * 1000), ok=data is not None)
        if data is not None:
            return data
    raise AIError("upstream_error", " | ".join(errors[:2]) or "مفيش موديل بيشوف صور متظبط")
