#!/usr/bin/env python3
"""Run extraction prompt v1 on sentences and save the model output.

Output: a .jsonl file, one line per sentence:
  {"file": "juan_013", "text": "...", "pred": "<raw model output>", "model": "...", "latency_s": 0.8}
Feed it to evaluate_extraction.py with --pred. A sentence that failed gets an
"error" field and is retried on the next run (finished ones are skipped, so
the script is safe to stop and restart, e.g. when the free tier rate-limits).

The API key is read from an environment variable; if that is not set, the script
asks for it (hidden input). It is never printed or written to disk. Never put it
in a file that is committed (rule 5).
  Windows cmd        : set GROQ_API_KEY=<key>      (no quotes)
  Windows PowerShell : $env:GROQ_API_KEY = "<key>"
  bash / macOS       : export GROQ_API_KEY="<key>"
  (Gemini: GEMINI_API_KEY)

Examples:
  # quick check of one sentence
  python run_extraction.py --text "Kapal Api laku lima sachet, eh ganti jadi tiga sachet dong"
  # the 15 manual test sentences
  python run_extraction.py --gold "../data/manual/gold_manual.csv" --split test --out preds_manual_test.jsonl
  # synthetic val (298 sentences; use --sleep to stay under the free-tier limit)
  python run_extraction.py --gold ../data/syntethic/manifest.csv \\
      --split-file ../data/splits/synth_split.csv --split val --out preds_synth_val.jsonl
"""
import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evaluate_extraction import load_gold, parse_prediction  # noqa: E402

DEFAULT_PROMPT = Path(__file__).resolve().with_name("prompt_v1.txt")
PROVIDERS = {
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "env": "GROQ_API_KEY",
        "model": "openai/gpt-oss-20b",
    },
    "gemini": {
        "url": "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        "env": "GEMINI_API_KEY",
        "model": "gemini-2.5-flash",
    },
}


# ---------------------------------------------------------------- prompt
def load_prompt(path):
    """Split prompt_v1.txt into (system_text, [(sentence, json_string), ...])."""
    text = Path(path).read_text(encoding="utf-8")
    try:
        system = text.split("### SYSTEM", 1)[1].split("### CONTOH", 1)[0].strip()
        block = text.split("### CONTOH", 1)[1].split("### FORMAT", 1)[0]
    except IndexError:
        sys.exit(f"{path}: expected '### SYSTEM' and '### CONTOH' sections.")
    examples = re.findall(r"Kalimat: (.*)\n(\{.*\})", block)
    for _, j in examples:
        json.loads(j)  # fail early on a broken example
    return system, examples


def build_messages(system, examples, sentence):
    msgs = [{"role": "system", "content": system}]
    for s, j in examples:
        msgs.append({"role": "user", "content": s})
        msgs.append({"role": "assistant", "content": j})
    msgs.append({"role": "user", "content": sentence})
    return msgs


def _norm(s):
    return re.sub(r"[^a-z0-9 ]", "", s.lower()).strip()


def check_no_leakage(examples, sentences):
    """Rule 3: no sentence may be both in the prompt and in the data being scored."""
    ex = {_norm(s) for s, _ in examples}
    hit = sorted({s for s in sentences if _norm(s) in ex})
    if hit:
        sys.exit("Leakage: these sentences are few-shot examples in the prompt and also "
                 "in the data being scored; change the examples:\n  " + "\n  ".join(hit))


# ---------------------------------------------------------------- API
def build_request(provider, model, messages):
    cfg = PROVIDERS[provider]
    if provider == "groq":
        body = {"model": model, "messages": messages, "temperature": 0,
                "response_format": {"type": "json_object"}}
        return cfg["url"], body
    system = messages[0]["content"]
    contents = [{"role": "model" if m["role"] == "assistant" else "user",
                 "parts": [{"text": m["content"]}]} for m in messages[1:]]
    body = {"systemInstruction": {"parts": [{"text": system}]}, "contents": contents,
            "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}}
    return cfg["url"].format(model=model), body


def extract_text(provider, data):
    try:
        if provider == "groq":
            return data["choices"][0]["message"]["content"]
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError):
        raise RuntimeError(f"unexpected response shape: {str(data)[:200]}")


REQUEST_TIMEOUT = 120  # seconds; reasoning models such as gpt-oss can be slow


def call_llm(provider, model, messages, key, post=requests.post, retries=5):
    """Call the model, retrying on: rate limit / server error, dropped connection,
    timeout, and Groq's 'json_validate_failed' (the model produced no valid JSON).
    After the first json_validate_failed, JSON mode is switched off for the retries;
    the prompt already demands JSON and the parser tolerates stray text."""
    url, body = build_request(provider, model, messages)
    headers = ({"Authorization": f"Bearer {key}"} if provider == "groq"
               else {"x-goog-api-key": key})
    last = "no attempt made"
    for attempt in range(retries):
        try:
            resp = post(url, headers=headers, json=body, timeout=REQUEST_TIMEOUT)
        except (requests.exceptions.ConnectionError, requests.exceptions.Timeout) as e:
            last = f"network error ({type(e).__name__})"
            time.sleep(min(2.0 * (2 ** attempt), 30))
            continue
        if resp.status_code == 429 or resp.status_code >= 500:
            last = f"HTTP {resp.status_code}: {resp.text[:300]}"  # keep the provider message (e.g. which limit was hit)
            try:
                wait = float(resp.headers.get("Retry-After", ""))
            except (TypeError, ValueError):
                wait = 2.0 * (2 ** attempt)
            time.sleep(min(wait, 60))
            continue
        if resp.status_code == 400 and "json_validate_failed" in resp.text:
            last = "model did not return valid JSON"
            body.pop("response_format", None)
            time.sleep(1)
            continue
        if resp.status_code != 200:
            raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:300]}")
        return extract_text(provider, resp.json())
    raise RuntimeError(f"gave up after {retries} attempts (last problem: {last})")


# ---------------------------------------------------------------- batch run
def stratified_sample(rows, n, seed=42):
    """n rows spread evenly over the categories (same seed = same rows, so a
    stopped run can be resumed)."""
    import random
    rng = random.Random(seed)
    groups = {}
    for r in rows:
        groups.setdefault(r["kategori"], []).append(r)
    for g in groups.values():
        rng.shuffle(g)
    out = []
    while len(out) < n and any(groups.values()):
        for k in sorted(groups):
            if groups[k] and len(out) < n:
                out.append(groups[k].pop())
    return sorted(out, key=lambda r: r["file"])


def load_done(out_path):
    done = set()
    if Path(out_path).exists():
        with open(out_path, encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    o = json.loads(line)
                    if "error" not in o:
                        done.add(o["file"])
    return done


def run(rows, provider, model, key, out_path, system, examples, sleep_s=0.0, post=requests.post):
    done = load_done(out_path)
    todo = [r for r in rows if r["file"] not in done]
    print(f"{len(rows)} sentences, {len(done)} already done, {len(todo)} to run ({provider}/{model})")
    n_err = 0
    with open(out_path, "a", encoding="utf-8") as out:
        for i, r in enumerate(todo, 1):
            rec = {"file": r["file"], "text": r["text"], "model": model}
            t0 = time.time()
            try:
                rec["pred"] = call_llm(provider, model, build_messages(system, examples, r["text"]),
                                       key, post)
                rec["latency_s"] = round(time.time() - t0, 2)
                state = "ok" if parse_prediction(rec["pred"]) else "ok (output is not valid JSON)"
            except Exception as e:  # keep going; the failed row is retried next run
                rec["pred"], rec["error"] = "", str(e)
                n_err += 1
                state = f"ERROR {e}"
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
            out.flush()
            print(f"[{i}/{len(todo)}] {r['file']}: {state}")
            if sleep_s and i < len(todo):
                time.sleep(sleep_s)
    if n_err:
        print(f"\n{n_err} sentence(s) failed. Run the same command again to retry only those.")
    return n_err


def get_key(provider):
    """Key from the environment; if it is not set and we are in an interactive
    terminal, ask for it (typing is hidden). It is kept only in memory for this run."""
    env = PROVIDERS[provider]["env"]
    key = os.environ.get(env)
    if key:
        return key
    if sys.stdin.isatty():
        import getpass
        key = getpass.getpass(f"Paste your {provider} API key ({env}) and press Enter "
                              "(nothing is shown while you type/paste): ").strip()
        if key:
            return key
    sys.exit(f"{env} is empty. Set it for this session only:\n"
             f'  cmd:        set {env}=<your key>\n'
             f'  PowerShell: $env:{env} = "<your key>"\n'
             f'  bash:       export {env}="<your key>"')


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--provider", choices=list(PROVIDERS), default="groq")
    ap.add_argument("--model", help="default: groq openai/gpt-oss-20b, gemini gemini-2.5-flash "
                                    "(check the provider's current model names if you get a 404)")
    ap.add_argument("--prompt", default=str(DEFAULT_PROMPT))
    ap.add_argument("--text", help="run one sentence and print the result (no file written)")
    ap.add_argument("--gold")
    ap.add_argument("--split", default="")
    ap.add_argument("--split-file")
    ap.add_argument("--out", help="output .jsonl (required with --gold)")
    ap.add_argument("--limit", type=int, help="only the first N sentences (a cheap trial)")
    ap.add_argument("--sample", type=int,
                    help="N sentences spread evenly over the categories (use this, not --limit, "
                         "for the synthetic set); score with evaluate_extraction.py --only-predicted")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--sleep", type=float, default=2.0, help="seconds between calls (free-tier rate limit)")
    a = ap.parse_args(argv)

    model = a.model or PROVIDERS[a.provider]["model"]
    system, examples = load_prompt(a.prompt)
    key = get_key(a.provider)

    if a.text:
        raw = call_llm(a.provider, model, build_messages(system, examples, a.text), key)
        print(raw)
        parsed = parse_prediction(raw)
        print("\nvalid JSON:", "yes" if parsed else "NO")
        return
    if not (a.gold and a.out):
        sys.exit("Give --text, or both --gold and --out.")
    splits = {s.strip() for s in a.split.split(",") if s.strip()} or None
    rows = load_gold(a.gold, splits, a.split_file)
    if a.sample:
        rows = stratified_sample(rows, a.sample, a.seed)
    elif a.limit:
        rows = rows[:a.limit]
    if not rows:
        sys.exit("No rows after filtering. Check --gold and --split.")
    check_no_leakage(examples, [r["text"] for r in rows])
    sys.exit(1 if run(rows, a.provider, model, key, a.out, system, examples, a.sleep) else 0)


if __name__ == "__main__":
    main()
