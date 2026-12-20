# Sowara STT API

API lokal yang mengubah rekaman suara transaksi warung menjadi teks. Model: Whisper small +
adapter LoRA `models/lora_r16_k10_seed42`, memakai class `SowaraSTT` dari `scripts/infer.py`.
Berjalan di CPU, bind ke `127.0.0.1` saja.

## Menjalankan

Dari folder `ML - Service`, PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt   # sekali saja

Copy-Item service\.env.example service\.env                    # lalu isi STT_API_KEY
Get-Content service\.env | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
    $k, $v = $_ -split '=', 2; Set-Item "env:$($k.Trim())" $v.Trim() }

$env:PYTHONUTF8 = "1"
.\.venv\Scripts\python.exe -m service.app
```

Model dimuat sekali saat server menyala. Server siap saat log menampilkan `model siap` dan
`Uvicorn running on http://127.0.0.1:8001`.

| Variabel | Wajib | Arti |
|---|---|---|
| `STT_API_KEY` | ya | Kunci untuk header `X-API-Key`. Kosong = server menolak menyala. |
| `STT_BASE_MODEL` | tidak | Folder lokal model dasar, misalnya `C:\models\whisper-small`. Kosong atau folder tidak ada = pakai `openai/whisper-small` dari Hugging Face (diunduh ke cache HF default). |
| `ALLOWED_ORIGINS` | tidak | Origin browser yang diizinkan (CORS), dipisah koma. Kosong = tanpa CORS. |
| `STT_PORT` | tidak | Port, default `8001`. |
| `STT_PROMPT` | tidak | Teks prompt biasing untuk Whisper. Kosong = nonaktif. `dev.ps1` mengisinya otomatis dengan contoh pecahan (tidak menimpa nilai yang sudah ada); pakai `.\dev.ps1 -TanpaPrompt` untuk menonaktifkannya. |

Saat start, log menampilkan satu baris `base model: ... | adapter: ...` yang menyebut sumber model
(lokal atau Hugging Face). `HF_HUB_OFFLINE=1` hanya perlu diset kalau folder lokal valid dan Anda
ingin menjamin tidak ada akses jaringan; jangan diset kalau model diunduh dari Hugging Face.
`dev.ps1` mengaturnya otomatis.

`service/.env` diabaikan git. Jangan tulis kunci di kode, log, atau perintah yang disimpan.

## Endpoint

### `GET /health`

Tanpa kunci. Tetap menjawab saat transkripsi sedang berjalan.

```json
{"status": "ok", "model": "lora_r16_k10_seed42"}
```

### `POST /transcribe`

- Header `X-API-Key: <STT_API_KEY>`
- Body `multipart/form-data`, field `audio` berisi berkas wav, mp3, ogg, webm, m4a, atau aac,
  maksimal 5 MB.
- Audio di-decode dengan PyAV ke mono 16 kHz. Untuk wav 16 kHz hasilnya identik dengan
  `load_audio` di `scripts/infer.py`.
- Permintaan diproses satu per satu; permintaan lain menunggu giliran.

Respons 200:

```json
{"text": "<hasil transkripsi>", "durasi_s": 2.84, "waktu_s": 2.91, "ditolak": null}
```

| Field | Tipe | Arti |
|---|---|---|
| `text` | string | Hasil transkripsi. String kosong kalau ditolak. |
| `durasi_s` | float | Durasi audio dalam detik. |
| `waktu_s` | float | Waktu inferensi model dalam detik (0.0 kalau ditolak). |
| `ditolak` | null atau string | `null` kalau diproses; `"terlalu_pendek"` (< 0,5 s), `"terlalu_panjang"` (> 30 s), atau `"senyap"` (RMS < 0,005). |

Penolakan tetap berstatus 200: berkasnya sah, tapi tidak layak ditranskripsi.

Error berbentuk `{"detail": "<pesan>"}`:

| Status | Kapan |
|---|---|
| 400 | Bukan multipart, field `audio` tidak ada, berkas kosong, bukan audio, atau format tidak didukung |
| 401 | Header `X-API-Key` tidak ada atau salah |
| 413 | Unggahan lebih dari 5 MB |
| 500 | Kesalahan tak terduga di server |

### `POST /ekstrak`

Header `X-API-Key`, body JSON `{"teks": "..."}` (maks. 500 karakter); respons dan kode status (200, 400, 401, 413) mengikuti [`extraction/kontrak_ekstrak.md`](../extraction/kontrak_ekstrak.md).

## Contoh `curl.exe`

Pakai `curl.exe`, bukan `curl` (di PowerShell `curl` adalah alias `Invoke-WebRequest`).

```powershell
curl.exe http://127.0.0.1:8001/health

curl.exe -X POST http://127.0.0.1:8001/transcribe `
  -H "X-API-Key: $env:STT_API_KEY" `
  -F "audio=@rekaman.wav"

curl.exe -X POST http://127.0.0.1:8001/transcribe `
  -H "X-API-Key: $env:STT_API_KEY" `
  -F "audio=@rekaman.webm;type=audio/webm"
```

## Test

```powershell
$env:PYTHONUTF8 = "1"
.\.venv\Scripts\python.exe -m pytest tests/test_service.py -q
```

Test memakai STT palsu (tanpa memuat atau mengunduh model) dan audio sintetis.
