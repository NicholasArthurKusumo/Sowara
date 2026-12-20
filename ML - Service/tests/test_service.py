"""Tahap B: test API STT (service/app.py) dengan STT palsu.

SowaraSTT asli dari scripts/infer.py dipakai tanpa __init__ (tanpa unduh/muat model): hanya processor
dan model yang diganti tiruan, jadi saringan penolakan dan GEN_KW tetap milik infer.py.
Semua audio dibuat sintetis di sini; tidak ada klip test yang dipakai.
"""
import asyncio
import io
import sys
import threading
import time
from pathlib import Path
from types import SimpleNamespace

import av
import httpx
import numpy as np
import pytest
import soundfile as sf
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))

import infer
from service import app as service_app
from service.app import MAX_UPLOAD_BYTES, create_app
from service.audio import decode_audio

KUNCI = "kunci-uji-lokal"
SR = 16000



class FakeProcessor:
    def __init__(self):
        self.diterima = []
        self.feature_extractor = self._fe

    def _fe(self, y, sampling_rate, return_tensors):
        assert sampling_rate == SR and return_tensors == "pt"
        self.diterima.append(np.array(y, copy=True))
        return SimpleNamespace(input_features="fitur")

    def batch_decode(self, ids, skip_special_tokens):
        assert skip_special_tokens
        return [" teks palsu "]


class FakeModel:
    def __init__(self, generate=None):
        self.kw = []
        self._generate = generate

    def generate(self, input_features, **kw):
        self.kw.append(kw)
        if self._generate:
            self._generate()
        return [[1, 2, 3]]


def fake_stt(generate=None):
    stt = infer.SowaraSTT.__new__(infer.SowaraSTT)
    stt.processor = FakeProcessor()
    stt.model = FakeModel(generate)
    return stt


@pytest.fixture
def stt():
    return fake_stt()


@pytest.fixture
def client(stt):
    with TestClient(create_app(stt=stt, api_key=KUNCI, allowed_origins="")) as c:
        yield c



def nada(detik, amp=0.3, sr=SR):
    t = np.arange(int(detik * sr)) / sr
    rng = np.random.default_rng(42)
    return (amp * np.sin(2 * np.pi * 220 * t) + 0.01 * rng.standard_normal(len(t))).astype(np.float32)


def wav_bytes(y, sr=SR, subtype="PCM_16"):
    buf = io.BytesIO()
    sf.write(buf, y, sr, subtype=subtype, format="WAV")
    return buf.getvalue()


def encode(y, fmt, codec, rate):
    """Encode mono float32 16 kHz ke format lain dengan PyAV."""
    buf = io.BytesIO()
    with av.open(buf, mode="w", format=fmt) as out:
        stream = out.add_stream(codec, rate=rate)
        stream.layout = "mono"
        frame = av.AudioFrame.from_ndarray((y * 32767).astype(np.int16).reshape(1, -1), format="s16",
                                           layout="mono")
        frame.sample_rate = SR
        rs = av.AudioResampler(format=stream.codec_context.format.name, layout="mono", rate=rate)
        for f in rs.resample(frame) + rs.resample(None):
            for p in stream.encode(f):
                out.mux(p)
        for p in stream.encode(None):
            out.mux(p)
    return buf.getvalue()


FORMAT = {
    "webm": ("webm", "libopus", 48000, "rekaman.webm"),
    "ogg": ("ogg", "libopus", 48000, "rekaman.ogg"),
    "mp3": ("mp3", "libmp3lame", 44100, "rekaman.mp3"),
    "m4a": ("ipod", "aac", 44100, "rekaman.m4a"),
    "aac": ("adts", "aac", 44100, "rekaman.aac"),
}


def kirim(client, data, nama="rekaman.wav", kunci=KUNCI, tipe="application/octet-stream"):
    headers = {"X-API-Key": kunci} if kunci is not None else {}
    return client.post("/transcribe", headers=headers, files={"audio": (nama, data, tipe)})



def test_health_tanpa_kunci(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "model": "lora_r16_k10_seed42"}



def test_transcribe_wav_ok(client, stt):
    r = kirim(client, wav_bytes(nada(2.0)))
    assert r.status_code == 200
    j = r.json()
    assert set(j) == {"text", "durasi_s", "waktu_s", "ditolak"}
    assert j["text"] == "teks palsu" and j["ditolak"] is None
    assert j["durasi_s"] == 2.0 and isinstance(j["waktu_s"], float)
    assert stt.model.kw == [infer.GEN_KW]


def test_wav_16k_identik_dengan_load_audio(client, stt, tmp_path):
    data = wav_bytes(nada(3.0))
    p = tmp_path / "x.wav"
    p.write_bytes(data)
    assert kirim(client, data).status_code == 200
    assert np.array_equal(stt.processor.diterima[0], infer.load_audio(p))


def test_decode_wav_16k_identik_tanpa_server():
    y = nada(1.5)
    data = wav_bytes(y)
    ref, _ = sf.read(io.BytesIO(data), dtype="float32")
    hasil, total = decode_audio(data, 10 * SR)
    assert total == len(ref) and np.array_equal(hasil, ref)


def test_wav_stereo_44k_jadi_mono_16k(client, stt):
    y = nada(2.0, sr=44100)
    data = wav_bytes(np.stack([y, y], axis=1), sr=44100)
    r = kirim(client, data)
    assert r.status_code == 200 and r.json()["ditolak"] is None
    assert abs(len(stt.processor.diterima[0]) - 2 * SR) <= 2


@pytest.mark.parametrize("nama", list(FORMAT))
def test_decode_format_lain(client, stt, nama):
    fmt, codec, rate, berkas = FORMAT[nama]
    r = kirim(client, encode(nada(2.0), fmt, codec, rate), nama=berkas)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["ditolak"] is None and j["text"] == "teks palsu"
    assert abs(j["durasi_s"] - 2.0) < 0.1
    y = stt.processor.diterima[0]
    assert y.dtype == np.float32 and y.ndim == 1


def test_decode_webm_isi_sinyal_terjaga(stt, client):
    y = nada(2.0)
    kirim(client, encode(y, "webm", "libopus", 48000), nama="rekaman.webm")
    hasil = stt.processor.diterima[0]
    rms = lambda a: float(np.sqrt(np.mean(np.square(a))))
    assert rms(hasil) == pytest.approx(rms(y), rel=0.1)



def test_ditolak_terlalu_pendek(client, stt):
    j = kirim(client, wav_bytes(nada(0.3))).json()
    assert j["ditolak"] == "terlalu_pendek" and j["text"] == "" and j["durasi_s"] == 0.3
    assert stt.model.kw == []


def test_ditolak_berkas_audio_tanpa_sampel(client):
    j = kirim(client, wav_bytes(np.zeros(0, dtype=np.float32))).json()
    assert j["ditolak"] == "terlalu_pendek" and j["durasi_s"] == 0.0


def test_ditolak_senyap(client, stt):
    j = kirim(client, wav_bytes(np.zeros(2 * SR, dtype=np.float32))).json()
    assert j["ditolak"] == "senyap" and j["text"] == "" and j["durasi_s"] == 2.0
    assert stt.model.kw == []


def test_ditolak_terlalu_panjang_wav(client, stt):
    j = kirim(client, wav_bytes(nada(31.0))).json()
    assert j["ditolak"] == "terlalu_panjang" and j["durasi_s"] == 31.0
    assert stt.model.kw == []


def test_ditolak_terlalu_panjang_durasi_asli_dilaporkan(client, stt):
    """Audio terkompresi panjang: sampel dipotong saat decode, durasi asli tetap dilaporkan."""
    j = kirim(client, encode(nada(90.0), "webm", "libopus", 48000), nama="panjang.webm").json()
    assert j["ditolak"] == "terlalu_panjang"
    assert abs(j["durasi_s"] - 90.0) < 0.2
    assert len(stt.processor.diterima) == 0



@pytest.mark.parametrize("kunci", [None, "", "salah", KUNCI + "x"])
def test_401_kunci_tidak_ada_atau_salah(client, stt, kunci):
    r = kirim(client, wav_bytes(nada(2.0)), kunci=kunci)
    assert r.status_code == 401
    assert "X-API-Key" in r.json()["detail"]
    assert stt.model.kw == []


def test_401_diperiksa_sebelum_ukuran(client):
    r = kirim(client, b"\0" * (MAX_UPLOAD_BYTES + 1), kunci="salah")
    assert r.status_code == 401



def test_400_tanpa_field_audio(client):
    r = client.post("/transcribe", headers={"X-API-Key": KUNCI}, files={"lain": ("a.wav", b"x")})
    assert r.status_code == 400 and "audio" in r.json()["detail"]


def test_400_field_audio_bukan_berkas(client):
    r = client.post("/transcribe", headers={"X-API-Key": KUNCI}, data={"audio": "teks"},
                    files={"dummy": ("d.txt", b"x")})
    assert r.status_code == 400


def test_400_bukan_multipart(client):
    r = client.post("/transcribe", headers={"X-API-Key": KUNCI}, content=wav_bytes(nada(1.0)))
    assert r.status_code == 400 and "multipart" in r.json()["detail"]


def test_400_berkas_kosong(client):
    r = kirim(client, b"")
    assert r.status_code == 400 and "kosong" in r.json()["detail"]


def test_400_bukan_audio(client):
    r = kirim(client, b"ini bukan audio sama sekali" * 100, nama="x.wav")
    assert r.status_code == 400


def test_400_format_tidak_didukung(client):
    buf = io.BytesIO()
    sf.write(buf, nada(1.0), SR, format="FLAC")
    r = kirim(client, buf.getvalue(), nama="x.flac")
    assert r.status_code == 400 and "format tidak didukung" in r.json()["detail"]


def test_400_content_length_tidak_valid(client):
    r = client.post("/transcribe", headers={"X-API-Key": KUNCI, "Content-Length": "abc",
                                            "Content-Type": "multipart/form-data; boundary=x"},
                    content=b"")
    assert r.status_code == 400



def test_413_berkas_lebih_dari_5mb(client, stt):
    r = kirim(client, b"\0" * (MAX_UPLOAD_BYTES + 1))
    assert r.status_code == 413 and "5 MB" in r.json()["detail"]
    assert stt.model.kw == []


def test_413_body_besar_ditolak(client):
    r = kirim(client, b"\0" * (MAX_UPLOAD_BYTES + 200 * 1024))
    assert r.status_code == 413


def test_tepat_5mb_tidak_413(client):
    r = kirim(client, b"\0" * MAX_UPLOAD_BYTES)
    assert r.status_code == 400



@pytest.fixture
def temp_terisolasi(tmp_path, monkeypatch):
    d = tmp_path / "temp"
    d.mkdir()
    monkeypatch.setattr(service_app.tempfile, "tempdir", str(d))
    return d


def test_berkas_sementara_dihapus(client, temp_terisolasi):
    assert kirim(client, wav_bytes(nada(2.0))).status_code == 200
    assert kirim(client, wav_bytes(nada(0.2))).status_code == 200
    assert list(temp_terisolasi.iterdir()) == []


def test_berkas_sementara_dihapus_saat_stt_gagal(temp_terisolasi):
    def meledak():
        raise RuntimeError("gagal")

    app = create_app(stt=fake_stt(meledak), api_key=KUNCI, allowed_origins="")
    with TestClient(app, raise_server_exceptions=False) as c:
        assert kirim(c, wav_bytes(nada(2.0))).status_code == 500
    assert list(temp_terisolasi.iterdir()) == []



def test_health_tidak_terblokir_dan_transkripsi_berurutan():
    lepas = threading.Event()
    aktif, puncak, kunci_hitung = [0], [0], threading.Lock()

    def lambat():
        with kunci_hitung:
            aktif[0] += 1
            puncak[0] = max(puncak[0], aktif[0])
        lepas.wait(5)
        time.sleep(0.05)
        with kunci_hitung:
            aktif[0] -= 1

    app = create_app(stt=fake_stt(lambat), api_key=KUNCI, allowed_origins="")
    data = wav_bytes(nada(2.0))

    async def jalan():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://uji") as c:
            async def satu():
                return await c.post("/transcribe", headers={"X-API-Key": KUNCI},
                                    files={"audio": ("a.wav", data, "audio/wav")})
            tugas = [asyncio.create_task(satu()) for _ in range(3)]
            await asyncio.sleep(0.3)
            t0 = time.perf_counter()
            h = await c.get("/health")
            waktu_health = time.perf_counter() - t0
            assert not lepas.is_set()
            lepas.set()
            hasil = await asyncio.gather(*tugas)
            return h, waktu_health, hasil

    h, waktu_health, hasil = asyncio.run(jalan())
    assert h.status_code == 200 and waktu_health < 1.0
    assert [r.status_code for r in hasil] == [200, 200, 200]
    assert puncak[0] == 1



def preflight(c, origin):
    return c.options("/transcribe", headers={"Origin": origin, "Access-Control-Request-Method": "POST",
                                             "Access-Control-Request-Headers": "x-api-key"})


def test_cors_hanya_origin_dari_env(monkeypatch, stt):
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:5173, https://sowara.example")
    with TestClient(create_app(stt=stt, api_key=KUNCI)) as c:
        ok = preflight(c, "http://localhost:5173")
        assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
        jahat = preflight(c, "https://jahat.example")
        assert jahat.headers.get("access-control-allow-origin") is None
        r = c.get("/health", headers={"Origin": "https://jahat.example"})
        assert "access-control-allow-origin" not in r.headers


def test_cors_kosong_tanpa_header(monkeypatch, stt):
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    with TestClient(create_app(stt=stt, api_key=KUNCI)) as c:
        r = c.get("/health", headers={"Origin": "http://localhost:5173"})
        assert "access-control-allow-origin" not in r.headers



@pytest.mark.parametrize("nilai", [None, "", "   "])
def test_tolak_menyala_tanpa_api_key(monkeypatch, stt, nilai):
    if nilai is None:
        monkeypatch.delenv("STT_API_KEY", raising=False)
    else:
        monkeypatch.setenv("STT_API_KEY", nilai)
    with pytest.raises(RuntimeError, match="STT_API_KEY"):
        create_app(stt=stt)


def test_api_key_dari_env(monkeypatch, stt):
    monkeypatch.setenv("STT_API_KEY", "dari-env")
    with TestClient(create_app(stt=stt, allowed_origins="")) as c:
        assert kirim(c, wav_bytes(nada(2.0)), kunci="dari-env").status_code == 200
        assert kirim(c, wav_bytes(nada(2.0)), kunci=KUNCI).status_code == 401


class PencatatSTT:
    dibuat = []

    def __init__(self, base, adapter):
        PencatatSTT.dibuat.append((base, Path(adapter)))


@pytest.mark.parametrize("mode", ["kosong", "ada", "tidak_ada"])
def test_model_dimuat_sekali_dari_stt_base_model(monkeypatch, tmp_path, mode):
    PencatatSTT.dibuat = []
    monkeypatch.setattr(infer, "SowaraSTT", PencatatSTT)
    harap = "openai/whisper-small"
    if mode == "kosong":
        monkeypatch.delenv("STT_BASE_MODEL", raising=False)
    elif mode == "ada":
        harap = str(tmp_path)
        monkeypatch.setenv("STT_BASE_MODEL", harap)
    else:
        monkeypatch.setenv("STT_BASE_MODEL", str(tmp_path / "tidak-ada"))
    with TestClient(create_app(api_key=KUNCI, allowed_origins="")) as c:
        c.get("/health")
        c.get("/health")
    assert PencatatSTT.dibuat == [(harap, Path(infer.ADAPTER_DIR))]


def test_main_bind_127_0_0_1(monkeypatch, stt):
    import uvicorn

    dipanggil = {}
    monkeypatch.setenv("STT_API_KEY", KUNCI)
    monkeypatch.setattr(service_app, "create_app", lambda: "aplikasi")
    monkeypatch.setattr(uvicorn, "run", lambda app, host, port: dipanggil.update(app=app, host=host, port=port))
    service_app.main()
    assert dipanggil == {"app": "aplikasi", "host": "127.0.0.1", "port": 8001}


def test_main_keluar_tanpa_api_key(monkeypatch):
    monkeypatch.delenv("STT_API_KEY", raising=False)
    with pytest.raises(SystemExit) as e:
        service_app.main()
    assert e.value.code == 1


def _wav_sintetis(tmp_path):
    t = np.arange(SR) / SR
    jalur = tmp_path / "nada.wav"
    sf.write(str(jalur), (0.3 * np.sin(2 * np.pi * 440 * t)).astype("float32"), SR)
    return jalur


def test_default_tanpa_prompt_ids_dan_kw_sama_dengan_gen_kw(tmp_path):
    stt = fake_stt()
    hasil = stt.transcribe(_wav_sintetis(tmp_path))
    assert stt.model.kw == [infer.GEN_KW]
    assert "prompt_ids" not in stt.model.kw[0]
    assert hasil["text"] == "teks palsu"


def test_prompt_ids_dikirim_ke_generate_dan_teks_prompt_dibuang(tmp_path):
    stt = fake_stt()
    stt.prompt = "gula seperempat kilo"
    stt.prompt_ids = "ids-prompt"
    stt.processor.batch_decode = lambda ids, skip_special_tokens: [" gula seperempat kilo telur dua kilo "]
    hasil = stt.transcribe(_wav_sintetis(tmp_path))
    assert stt.model.kw[0]["prompt_ids"] == "ids-prompt"
    assert {k: v for k, v in stt.model.kw[0].items() if k != "prompt_ids"} == infer.GEN_KW
    assert hasil["text"] == "telur dua kilo"


@pytest.mark.parametrize("env,kw", [(None, {}), ("", {}), ("  ", {}), ("gula seperempat kilo", {"prompt": "gula seperempat kilo"})])
def test_stt_prompt_env_diteruskan_hanya_bila_terisi(monkeypatch, env, kw):
    dibuat = []

    class Perekam:
        def __init__(self, base, adapter, **extra):
            dibuat.append(extra)

    monkeypatch.setattr(infer, "SowaraSTT", Perekam)
    if env is None:
        monkeypatch.delenv("STT_PROMPT", raising=False)
    else:
        monkeypatch.setenv("STT_PROMPT", env)
    with TestClient(create_app(api_key=KUNCI, allowed_origins="")):
        pass
    assert dibuat == [kw]


def kirim_teks(client, teks, kunci=KUNCI):
    headers = {"X-API-Key": kunci} if kunci is not None else {}
    return client.post("/ekstrak", headers=headers, json={"teks": teks})


@pytest.mark.parametrize("kunci", [None, "", "salah"])
def test_ekstrak_401_kunci_tidak_ada_atau_salah(client, kunci):
    r = kirim_teks(client, "laku tiga bungkus", kunci=kunci)
    assert r.status_code == 401
    assert "X-API-Key" in r.json()["detail"]


@pytest.mark.parametrize("teks", ["", "   "])
def test_ekstrak_400_teks_kosong(client, teks):
    r = kirim_teks(client, teks)
    assert r.status_code == 400 and "teks" in r.json()["detail"]


@pytest.mark.parametrize("teks,jumlah,satuan", [("gula laku seprapat", 0.25, None),
                                                ("Telur stengah kilo", 0.5, "kg")])
def test_ekstrak_jumlah_pecahan_dan_satuan(client, teks, jumlah, satuan):
    r = kirim_teks(client, teks)
    assert r.status_code == 200, r.text
    [t] = r.json()["transaksi"]
    assert t["jumlah"] == jumlah and t["satuan"] == satuan


def test_ekstrak_tanpa_nama_barang_perlu_konfirmasi(client):
    r = kirim_teks(client, "laku tiga bungkus")
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["status"] == "perlu_konfirmasi"
    assert [t["catatan"] for t in j["transaksi"]] == ["nama barang tidak disebut"]


def test_ekstrak_kalimat_tidak_dikenali(client):
    r = kirim_teks(client, "halo tes tes")
    assert r.status_code == 200, r.text
    assert r.json() == {"status": "tidak_ada_transaksi", "transaksi": []}


def test_ekstrak_413_teks_sangat_panjang(client):
    r = kirim_teks(client, "a" * 5000)
    assert r.status_code == 413
