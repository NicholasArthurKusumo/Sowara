import json
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_extraction as rx  # noqa: E402

PROMPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prompt_v1.txt")
OK_JSON = '{"status":"ok","transaksi":[]}'


class FakeResp:
    def __init__(self, status=200, data=None, headers=None, text=""):
        self.status_code, self._data, self.headers, self.text = status, data, headers or {}, text

    def json(self):
        return self._data


def groq_ok(content=OK_JSON):
    return FakeResp(200, {"choices": [{"message": {"content": content}}]})


def test_prompt_is_split_into_system_and_examples():
    system, examples = rx.load_prompt(PROMPT)
    assert "Balas HANYA JSON" in system and "### CONTOH" not in system
    assert len(examples) >= 10
    msgs = rx.build_messages(system, examples, "gaga laku lima")
    assert len(msgs) == 2 + 2 * len(examples)
    assert [m["role"] for m in msgs[:3]] == ["system", "user", "assistant"]
    assert msgs[-1] == {"role": "user", "content": "gaga laku lima"}


def test_gemini_request_shape_and_key_not_in_url():
    msgs = rx.build_messages("SYS", [("a", "{}")], "b")
    url, body = rx.build_request("gemini", "m1", msgs)
    assert url.endswith("m1:generateContent") and "key" not in url
    assert body["systemInstruction"]["parts"][0]["text"] == "SYS"
    assert [c["role"] for c in body["contents"]] == ["user", "model", "user"]
    assert rx.extract_text("gemini", {"candidates": [{"content": {"parts": [{"text": "x"}]}}]}) == "x"


def test_retries_on_429_then_succeeds(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    calls = []

    def post(url, headers, json, timeout):
        calls.append(1)
        return FakeResp(429, headers={"Retry-After": "1"}) if len(calls) < 3 else groq_ok()

    assert rx.call_llm("groq", "m", [{"role": "user", "content": "x"}], "k", post) == OK_JSON
    assert len(calls) == 3


def test_http_error_does_not_leak_key_and_gives_up_on_repeated_429(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    with pytest.raises(RuntimeError, match="HTTP 401"):
        rx.call_llm("groq", "m", [], "SECRET", lambda *a, **k: FakeResp(401, text="bad key"))
    with pytest.raises(RuntimeError, match="gave up"):
        rx.call_llm("groq", "m", [], "SECRET", lambda *a, **k: FakeResp(429), retries=2)


def test_run_writes_resumes_and_retries_errors(tmp_path, monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    out = str(tmp_path / "p.jsonl")
    rows = [{"file": "a", "text": "satu"}, {"file": "b", "text": "dua"}]

    def flaky(url, headers, json, timeout):
        if json["messages"][-1]["content"] == "dua":
            return FakeResp(401, text="nope")
        return groq_ok()

    assert rx.run(rows, "groq", "m", "k", out, "SYS", [], post=flaky) == 1
    lines = [json.loads(l) for l in open(out, encoding="utf-8")]
    assert [("error" in l) for l in lines] == [False, True]

    seen = []

    def good(url, headers, json, timeout):
        seen.append(json["messages"][-1]["content"])
        return groq_ok()

    assert rx.run(rows, "groq", "m", "k", out, "SYS", [], post=good) == 0
    assert seen == ["dua"]  # "satu" was skipped, the failed one retried


def test_leakage_check_blocks_example_that_is_also_scored():
    with pytest.raises(SystemExit):
        rx.check_no_leakage([("Gaga laku lima!", "{}")], ["gaga laku lima"])
    rx.check_no_leakage([("a b c", "{}")], ["gaga laku lima"])


def test_stratified_sample_is_balanced_and_repeatable():
    rows = [{"file": f"{k}{i}", "kategori": k, "text": "x"} for k in "abc" for i in range(20)]
    s1 = rx.stratified_sample(rows, 9, seed=1)
    assert [r["file"] for r in s1] == [r["file"] for r in rx.stratified_sample(rows, 9, seed=1)]
    assert sorted(r["kategori"] for r in s1) == list("aaabbbccc")


def test_get_key_prefers_env_then_prompts_then_exits(monkeypatch):
    import getpass
    monkeypatch.setenv("GROQ_API_KEY", "from-env")
    assert rx.get_key("groq") == "from-env"
    monkeypatch.delenv("GROQ_API_KEY")
    monkeypatch.setattr(rx.sys.stdin, "isatty", lambda: True)
    monkeypatch.setattr(getpass, "getpass", lambda prompt: "  typed-key \n")
    assert rx.get_key("groq") == "typed-key"
    monkeypatch.setattr(getpass, "getpass", lambda prompt: "")
    with pytest.raises(SystemExit):
        rx.get_key("groq")
    monkeypatch.setattr(rx.sys.stdin, "isatty", lambda: False)
    with pytest.raises(SystemExit):
        rx.get_key("groq")


def test_retries_on_dropped_connection_and_timeout(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    errors = [rx.requests.exceptions.ConnectionError("reset"), rx.requests.exceptions.Timeout("slow")]
    calls = []

    def post(url, headers, json, timeout):
        calls.append(timeout)
        if errors:
            raise errors.pop(0)
        return groq_ok()

    assert rx.call_llm("groq", "m", [{"role": "user", "content": "x"}], "k", post) == OK_JSON
    assert len(calls) == 3 and calls[0] == rx.REQUEST_TIMEOUT


def test_json_validate_failed_is_retried_without_json_mode(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    seen = []

    def post(url, headers, json, timeout):
        seen.append("response_format" in json)
        if len(seen) == 1:
            return FakeResp(400, text='{"error":{"code":"json_validate_failed"}}')
        return groq_ok()

    assert rx.call_llm("groq", "m", [{"role": "user", "content": "x"}], "k", post) == OK_JSON
    assert seen == [True, False]


def test_giving_up_reports_the_last_problem(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)

    def post(url, headers, json, timeout):
        raise rx.requests.exceptions.Timeout("slow")

    with pytest.raises(RuntimeError, match="network error"):
        rx.call_llm("groq", "m", [], "k", post, retries=2)


def test_final_error_keeps_the_providers_429_message(monkeypatch):
    monkeypatch.setattr(rx.time, "sleep", lambda s: None)
    body = '{"error":{"message":"Rate limit reached for model on tokens per day (TPD)"}}'
    with pytest.raises(RuntimeError, match="tokens per day"):
        rx.call_llm("groq", "m", [], "SECRET-KEY", lambda *a, **k: FakeResp(429, text=body), retries=2)
    try:
        rx.call_llm("groq", "m", [], "SECRET-KEY", lambda *a, **k: FakeResp(429, text=body), retries=1)
    except RuntimeError as e:
        assert "SECRET-KEY" not in str(e)
