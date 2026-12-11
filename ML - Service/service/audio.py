"""Decode unggahan audio (wav, mp3, ogg, webm, m4a/aac) ke mono float32 16 kHz dengan PyAV.

Untuk wav PCM 16-bit mono 16 kHz hasilnya identik bit-per-bit dengan soundfile,
jadi sama dengan load_audio di scripts/infer.py.
"""
import io

import av
import numpy as np

SR = 16000
FORMAT_DITERIMA = {"wav", "mp3", "ogg", "webm", "m4a", "aac"}


class AudioError(ValueError):
    """Berkas kosong, bukan audio yang didukung, atau gagal di-decode."""


def decode_audio(data: bytes, max_samples: int) -> tuple[np.ndarray, int]:
    """Kembalikan (sampel mono float32 16 kHz, paling banyak max_samples, dan jumlah sampel total).

    Sampel setelah max_samples dibuang tapi tetap dihitung, supaya file panjang tidak memenuhi RAM.
    """
    if not data:
        raise AudioError("berkas audio kosong")
    try:
        with av.open(io.BytesIO(data), mode="r") as container:
            nama = set(container.format.name.split(","))
            if not nama & FORMAT_DITERIMA:
                raise AudioError(f"format tidak didukung ({container.format.name}); "
                                 "terima wav, mp3, ogg, webm, m4a, aac")
            if not container.streams.audio:
                raise AudioError("berkas tidak berisi trek audio")
            stream = container.streams.audio[0]
            resampler = av.AudioResampler(format="flt", layout="mono", rate=SR)
            potongan, disimpan, total = [], 0, 0

            def tampung(frames):
                nonlocal disimpan, total
                for frame in frames:
                    y = frame.to_ndarray().reshape(-1)
                    total += len(y)
                    if disimpan < max_samples:
                        y = y[: max_samples - disimpan]
                        potongan.append(y)
                        disimpan += len(y)

            for frame in container.decode(stream):
                tampung(resampler.resample(frame))
            tampung(resampler.resample(None))
    except av.error.FFmpegError as exc:
        raise AudioError("berkas tidak bisa dibaca sebagai audio") from exc
    y = np.concatenate(potongan) if potongan else np.zeros(0, dtype=np.float32)
    return np.ascontiguousarray(y, dtype=np.float32), total
