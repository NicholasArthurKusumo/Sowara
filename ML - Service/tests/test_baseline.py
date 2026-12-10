"""Tahap 3: test baseline Groq (tanpa jaringan; klien Groq di-mock).

    $env:PYTHONUTF8="1"; python -m pytest tests/test_baseline.py -v
"""
import csv
import json
import shutil
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import baseline_groq as bg  # noqa: E402

PREFIX = "gsk" + "_"  # ditulis terpisah agar git grep kunci tetap bersih
FAKE_KEY = PREFIX + "FAKEKEYuntukTEST0123456789"


class RateLimit(Exception):
    status_code = 429


class FakeClient:
    """Meniru client.audio.transcriptions.create; mencatat argumen, bisa gagal N kali dulu."""

    def __init__(self, fail_first=0, exc=RateLimit, reply="hasil mock"):
        self.calls = []
        self.fail_first = fail_first
        self.exc = exc
        self.reply = reply
        self.audio = self
        self.transcriptions = self

    def create(self, **kw):
        self.calls.append({k: v for k, v in kw.items() if k != "file"})
        if len(self.calls) <= self.fail_first:
            raise self.exc(f"rate limited, key={FAKE_KEY}")
        return self.reply


@pytest.fixture
def fake_env(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", FAKE_KEY)


@pytest.fixture
def no_sleep(monkeypatch):
    monkeypatch.setattr(bg.time, "sleep", lambda s: None)


# ---------- 1. WER gabungan ----------
def test_wer_toy():
    m = bg.clip_metrics("sarimi laku tiga bungkus", "pesari mie laku 3 bungkus", brands=[])
    assert m["jumlah_edit"] == 2 and m["jumlah_kata_ref"] == 4
    assert m["wer_strict"] == pytest.approx(0.5)


def test_wer_gabungan_beda_dari_rata_rata():
    rows = [bg.clip_metrics("sarimi laku tiga bungkus", "pesari mie laku 3 bungkus", brands=[]),  # 2/4
            bg.clip_metrics("aqua dua botol laku sekarang juga ya bu", "aqua dua botol laku sekarang juga ya bu",
                            brands=[])]                                                             # 0/8
    agg = bg.aggregate(rows)
    assert agg["wer_gabungan_strict"] == pytest.approx(2 / 12)
    assert agg["wer_rata2_klip_strict"] == pytest.approx(0.25)
    assert agg["wer_gabungan_strict"] != pytest.approx(agg["wer_rata2_klip_strict"])


# ---------- 2. strict vs ejaan ----------
def test_ejaan_vs_strict():
    m = bg.clip_metrics("pantene ga jadi, pepsodent abis", "pantene gak jadi pepsodent habis", brands=[])
    assert m["wer_strict"] > 0
    assert m["wer_ejaan"] == 0
    assert m["jumlah_edit_ejaan"] == 0


def test_brand_metrics():
    brands = bg.normalize_brands(["Pepsodent", "Aqua", "mi sedap"])
    m = bg.clip_metrics("Pepsodent abis, Aqua dua", "pepsoden abis aqua 2", brands=brands)
    assert m["brand_ref"] == "aqua;pepsodent"
    assert m["brand_total"] == 2 and m["brand_hit"] == 1


# ---------- 3. cache ----------
def test_cache_tidak_memanggil_ulang(tmp_path, fake_env, no_sleep):
    client = FakeClient()
    factory_calls = []

    def factory():
        factory_calls.append(1)
        return client

    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFF")
    cache_path = tmp_path / "cache_m.json"
    c = bg.Cache(cache_path, "m")
    h1 = bg.get_hypothesis(c, factory, "m", "a", audio)
    c2 = bg.Cache(cache_path, "m")  # muat ulang dari disk
    h2 = bg.get_hypothesis(c2, factory, "m", "a", audio)
    assert h1 == h2 == "hasil mock"
    assert len(client.calls) == 1 and len(factory_calls) == 1
    data = json.loads(cache_path.read_text(encoding="utf-8"))
    assert data == {"model": "m", "items": {"a": "hasil mock"}}


# ---------- 4. penjaga test-lock ----------
def _copy_split(tmp_path):
    d = tmp_path / "splits"
    d.mkdir()
    for n in ("test.csv", "test_lock.json", "manual_split.csv"):
        shutil.copy(ROOT / "data" / "splits" / n, d / n)
    return d


def test_lock_asli_lolos():
    rows = bg.load_locked_test(ROOT / "data" / "splits")
    assert len(rows) == 15


@pytest.mark.parametrize("kolom,nilai", [("file", "arthur_001"), ("transcript_ref", "teks diubah")])
def test_lock_menolak_test_diubah(tmp_path, kolom, nilai, fake_env):
    d = _copy_split(tmp_path)
    with open(d / "test.csv", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    rows[0][kolom] = nilai
    with open(d / "test.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    client = FakeClient()
    with pytest.raises(bg.TestLockError):
        bg.main(["--models", "m", "--splits-dir", str(d), "--out-dir", str(tmp_path / "out")],
                client_factory=lambda: client)
    assert client.calls == []
    assert not (tmp_path / "out").exists()


# ---------- 5. kunci tidak bocor ----------
def test_kunci_tidak_bocor(tmp_path, fake_env, no_sleep, capsys):
    client = FakeClient(fail_first=1)
    bg.main(["--models", "m1", "m2", "--out-dir", str(tmp_path)], client_factory=lambda: client)
    out = capsys.readouterr()
    assert PREFIX not in out.out + out.err
    for p in tmp_path.iterdir():
        assert PREFIX not in p.read_text(encoding="utf-8"), p.name
    assert {p.name for p in tmp_path.iterdir()} == {
        "cache_m1.json", "cache_m2.json", "groq_m1_test.csv", "groq_m2_test.csv", "groq_summary.json"}


def test_redaksi(fake_env):
    msg = bg.redact(f"Error code: 401 - invalid key {FAKE_KEY} / " + PREFIX + "lainLAIN999")
    assert FAKE_KEY not in msg and PREFIX not in msg


def test_kunci_kosong(monkeypatch, tmp_path):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with pytest.raises(SystemExit):
        bg.make_client()


# ---------- 6. parameter panggilan ----------
def test_parameter_panggilan(tmp_path, fake_env, no_sleep):
    client = FakeClient()
    bg.main(["--models", "whisper-large-v3", "--out-dir", str(tmp_path)], client_factory=lambda: client)
    assert len(client.calls) == 15
    for kw in client.calls:
        assert kw["language"] == "id"
        assert kw["temperature"] == 0
        assert kw["model"] == "whisper-large-v3"
        assert "prompt" not in kw


# ---------- 7. retry ----------
def test_retry_lalu_berhasil(tmp_path, no_sleep, fake_env):
    client = FakeClient(fail_first=2)
    assert bg.transcribe(client, "m", ROOT / "data" / "splits" / "test.csv") == "hasil mock"
    assert len(client.calls) == 3


def test_retry_berhenti_di_batas(no_sleep, fake_env):
    client = FakeClient(fail_first=100)
    with pytest.raises(bg.TranscribeError) as e:
        bg.transcribe(client, "m", ROOT / "data" / "splits" / "test.csv")
    assert len(client.calls) == bg.MAX_ATTEMPTS == 5
    assert PREFIX not in str(e.value)


def test_error_tak_terduga_tidak_diulang(no_sleep, fake_env):
    client = FakeClient(fail_first=100, exc=ValueError)
    with pytest.raises(bg.TranscribeError):
        bg.transcribe(client, "m", ROOT / "data" / "splits" / "test.csv")
    assert len(client.calls) == 1
