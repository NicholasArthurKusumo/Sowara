"""API STT Sowara: FastAPI di atas SowaraSTT dari scripts/infer.py.

Jalankan dari folder "ML - Service":
    python -m service.app

Environment:
    STT_API_KEY      wajib; server tidak menyala kalau kosong
    STT_BASE_MODEL   model dasar Whisper (nama Hugging Face atau folder lokal), default openai/whisper-small
    ALLOWED_ORIGINS  daftar origin CORS dipisah koma; kosong = tanpa CORS
    STT_PORT         port, default 8001 (selalu bind 127.0.0.1)
"""
import asyncio
import hmac
import logging
import os
import sys
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path

import soundfile as sf
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))
import infer

EKSTRAKSI = ROOT / "extraction"
if str(EKSTRAKSI) not in sys.path:
    sys.path.insert(0, str(EKSTRAKSI))
from ekstrak import ekstrak

MAX_TEKS = 500

from .audio import AudioError, decode_audio

HOST = "127.0.0.1"
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MULTIPART_OVERHEAD = 64 * 1024
MAX_SAMPLES = int((infer.MAX_DURATION_S + 1) * infer.SR)
KUNCI_RESPON = ("text", "durasi_s", "waktu_s", "ditolak")

log = logging.getLogger("sowara.stt")


def _origins(nilai):
    return [o.strip() for o in (nilai or "").split(",") if o.strip()]


def _pilih_base(nilai):
    jalur = (nilai or "").strip()
    if jalur and Path(jalur).is_dir():
        return jalur, "lokal"
    if jalur:
        log.warning("STT_BASE_MODEL %s tidak ditemukan, memakai %s dari Hugging Face", jalur, infer.BASE_MODEL)
    return infer.BASE_MODEL, "Hugging Face"


def _cek_kunci(request: Request, kunci: str) -> None:
    diberi = request.headers.get("x-api-key", "")
    if not hmac.compare_digest(diberi.encode("utf-8"), kunci.encode("utf-8")):
        raise HTTPException(status_code=401, detail="header X-API-Key tidak ada atau salah")


async def _baca_body(request: Request) -> bytes:
    batas = MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD
    panjang = request.headers.get("content-length")
    if panjang is not None:
        try:
            if int(panjang) > batas:
                raise HTTPException(status_code=413, detail="unggahan melebihi batas 5 MB")
        except ValueError:
            raise HTTPException(status_code=400, detail="Content-Length tidak valid") from None
    body = bytearray()
    async for potong in request.stream():
        body += potong
        if len(body) > batas:
            raise HTTPException(status_code=413, detail="unggahan melebihi batas 5 MB")
    return bytes(body)


async def _ambil_audio(request: Request, body: bytes) -> bytes:
    if not request.headers.get("content-type", "").lower().startswith("multipart/form-data"):
        raise HTTPException(status_code=400, detail='kirim multipart/form-data dengan field "audio"')

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    form = await Request(request.scope, receive).form(max_files=1, max_fields=10)
    try:
        berkas = form.get("audio")
        if not isinstance(berkas, UploadFile):
            raise HTTPException(status_code=400, detail='field "audio" (berkas) wajib ada')
        data = await berkas.read()
    finally:
        await form.close()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="berkas audio melebihi batas 5 MB")
    return data


def _transkripsi(stt, y):
    """Tulis sampel ke wav float32 sementara lalu serahkan ke SowaraSTT.transcribe (load_audio membaca ulang
    sampel yang sama persis). Berkas sementara selalu dihapus."""
    fd, nama = tempfile.mkstemp(prefix="sowara_", suffix=".wav")
    os.close(fd)
    try:
        sf.write(nama, y, infer.SR, subtype="FLOAT")
        return stt.transcribe(nama)
    finally:
        Path(nama).unlink(missing_ok=True)


def create_app(stt=None, api_key=None, allowed_origins=None):
    """Buat aplikasi. stt=None berarti SowaraSTT asli dimuat sekali saat server menyala."""
    kunci = os.environ.get("STT_API_KEY", "") if api_key is None else api_key
    if not kunci.strip():
        raise RuntimeError("STT_API_KEY kosong: server tidak dinyalakan")
    origins = _origins(os.environ.get("ALLOWED_ORIGINS") if allowed_origins is None else allowed_origins)
    adapter = Path(infer.ADAPTER_DIR)

    @asynccontextmanager
    async def lifespan(app):
        if app.state.stt is None:
            base, sumber = _pilih_base(os.environ.get("STT_BASE_MODEL"))
            log.info("base model: %s (%s) | adapter: %s", base, sumber, adapter.name)
            prompt = os.environ.get("STT_PROMPT", "").strip()
            extra = {"prompt": prompt} if prompt else {}
            log.info("prompt: %s", f"aktif ({len(prompt)} karakter)" if prompt else "nonaktif")
            app.state.stt = await run_in_threadpool(lambda: infer.SowaraSTT(base, adapter, **extra))
            log.info("model siap")
        yield

    app = FastAPI(title="Sowara STT", lifespan=lifespan)
    app.state.stt = stt
    app.state.antrian = asyncio.Lock()
    if origins:
        app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False,
                           allow_methods=["GET", "POST"], allow_headers=["X-API-Key", "Content-Type"])

    @app.get("/health")
    async def health():
        return {"status": "ok", "model": adapter.name}

    @app.post("/transcribe")
    async def transcribe(request: Request):
        _cek_kunci(request, kunci)
        body = await _baca_body(request)
        data = await _ambil_audio(request, body)
        try:
            y, total = await run_in_threadpool(decode_audio, data, MAX_SAMPLES)
        except AudioError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from None
        async with app.state.antrian:
            hasil = await run_in_threadpool(_transkripsi, app.state.stt, y)
        hasil = {k: hasil[k] for k in KUNCI_RESPON}
        if total > len(y):
            hasil["durasi_s"] = round(total / infer.SR, 2)
        return hasil

    @app.post("/ekstrak")
    async def ekstrak_teks(request: Request):
        _cek_kunci(request, kunci)
        try:
            isi = await request.json()
        except ValueError:
            raise HTTPException(status_code=400, detail="body harus JSON") from None
        teks = isi.get("teks") if isinstance(isi, dict) else None
        if not isinstance(teks, str) or not teks.strip():
            raise HTTPException(status_code=400, detail='field "teks" (string, tidak kosong) wajib ada')
        if len(teks) > MAX_TEKS:
            raise HTTPException(status_code=413, detail=f"teks melebihi {MAX_TEKS} karakter")
        return await run_in_threadpool(ekstrak, teks.strip())

    return app


def main():
    import uvicorn

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    port = int(os.environ.get("STT_PORT", "8001"))
    try:
        app = create_app()
    except RuntimeError as exc:
        log.error("%s", exc)
        sys.exit(1)
    uvicorn.run(app, host=HOST, port=port)


if __name__ == "__main__":
    main()
