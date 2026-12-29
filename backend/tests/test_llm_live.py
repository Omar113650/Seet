"""The live gateway path, with the provider call faked: fallback to the next model, token and cost recording."""

from types import SimpleNamespace

import pytest

from app.ai import llm
from app.config import get_settings
from app.db import SessionLocal
from app.models import Company, UsageEvent

from .conftest import register


@pytest.fixture()
def live(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "ai_mode", "live")
    monkeypatch.setattr(s, "llm_quality_models", "provider-a/down,provider-b/up")
    monkeypatch.setattr(s, "llm_price_overrides", "provider-b/up=2:10")
    calls = []

    def fake_completion(model, messages, **kw):
        calls.append(model)
        if model == "provider-a/down":
            raise RuntimeError("503 overloaded")
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='<think>x</think>{"ok": true}'))],
                               usage=SimpleNamespace(prompt_tokens=1000, completion_tokens=500))

    import litellm
    monkeypatch.setattr(litellm, "completion", fake_completion)
    return calls


def test_fallback_and_cost(client, live):
    register(client)
    db = SessionLocal()
    company = db.query(Company).one()
    data = llm.complete_json(db, "prompt", company_id=company.id, feature="dna", tier="quality")
    assert data == {"ok": True}
    assert live == ["provider-a/down", "provider-b/up"]
    events = db.query(UsageEvent).order_by(UsageEvent.created_at).all()
    assert [e.ok for e in events] == [False, True]
    assert events[1].input_tokens == 1000 and events[1].output_tokens == 500
    assert events[1].cost_usd == pytest.approx(1000 / 1e6 * 2 + 500 / 1e6 * 10)
    db.close()


def _fake_http(monkeypatch, reply):
    """Fakes the provider's HTTP endpoint and records each request body."""
    sent = []

    class Client:
        def __init__(self, **kw): pass
        def __enter__(self): return self
        def __exit__(self, *a): return False

        def post(self, url, headers=None, json=None):
            sent.append(json)
            body = reply(json)
            return SimpleNamespace(status_code=200, json=lambda: body, text="")

    monkeypatch.setattr(llm.httpx, "Client", Client)
    return sent


def _groq_only(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "ai_mode", "live")
    monkeypatch.setattr(s, "llm_quality_models", "")
    for k in ("GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "x")


def test_thinking_does_not_eat_the_answer(client, monkeypatch):
    """A model that thinks for 1,200 tokens and answers in 1,000 used to come back cut with a 2,000 limit."""
    _groq_only(monkeypatch)

    def reply(body):
        limit = body.get("max_completion_tokens") or body.get("max_tokens")
        cut = limit < 2200
        return {"choices": [{"finish_reason": "length" if cut else "stop",
                             "message": {"content": '{"scenes": [{"te' if cut else '{"scenes": []}'}}]}

    sent = _fake_http(monkeypatch, reply)
    register(client)
    db = SessionLocal()
    company = db.query(Company).one()
    assert llm.complete_json(db, "prompt", company_id=company.id, feature="reel", max_tokens=2000) == {"scenes": []}
    assert len(sent) == 1 and sent[0]["reasoning_effort"] == "low" and "max_tokens" not in sent[0]
    db.close()


def test_cut_answer_gives_next_model_more_room(client, monkeypatch):
    _groq_only(monkeypatch)
    sent = _fake_http(monkeypatch, lambda b: {"choices": [{"finish_reason": "length", "message": {"content": ""}}]})
    register(client)
    db = SessionLocal()
    company = db.query(Company).one()
    with pytest.raises(llm.AIError) as e:
        llm.complete_json(db, "prompt", company_id=company.id, feature="reel", max_tokens=2000)
    assert e.value.code == "invalid_json"  # the provider answered, so do not say it is down
    assert [b["max_completion_tokens"] for b in sent] == [3500, 5500]
    db.close()


def test_extra_room_stays_inside_the_minute_limit():
    prompt = "ك" * 9000  # about 3,000 tokens
    opts = llm._groq_options("openai/gpt-oss-120b", prompt, 4000)
    assert 4000 < opts["max_completion_tokens"] <= 8000 - llm.estimate_tokens(prompt)
    assert llm._groq_options("openai/gpt-oss-120b", prompt, 6000)["max_completion_tokens"] == 6000


def test_gemini_3_gets_room_to_think(monkeypatch):
    sent = _fake_http(monkeypatch, lambda b: {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]})
    llm._call_gemini("x", "gemini-3.8-flash", "p", 2000, 5)
    llm._call_gemini("x", "gemini-2.5-flash", "p", 2000, 5)
    a, b = (x["generationConfig"] for x in sent)
    assert a["maxOutputTokens"] == 3500 and a["thinkingConfig"] == {"thinkingLevel": "low"} and "thinkingConfig" not in b


def test_parse_json_slips():
    assert llm.parse_json('{"caption": "سطر\nسطر"}') == {"caption": "سطر\nسطر"}
    assert llm.parse_json('{"caption": "قال “أهلا”",}') == {"caption": "قال “أهلا”"}
    assert llm.parse_json("{“a”: 1}") == {"a": 1}
