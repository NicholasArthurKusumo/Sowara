# Kontrak keluaran `ekstrak(teks)`

Satu-satunya sumber untuk bentuk keluaran ekstraksi. Dipakai layar antrean dan backend (`Backend/src/features/ekstraksi`).
Kalau kontrak berubah, ubah file ini, `prompt_v1.txt` (cadangan LLM), dan `cek_kontrak` di `test_ekstrak.py` sekaligus.
Terakhir diperbarui 19 Des 2026 (Juan).

## 1. Pemakaian

```python
from ekstrak import ekstrak          # ML - Service/extraction/ekstrak.py
hasil = ekstrak("laku dua belas bungkus indomie goreng")    # dict, siap di-JSON-kan
```

- Masukan: satu kalimat hasil STT (string). Huruf besar/kecil dan tanda baca bebas.
- Keluaran: `dict` dengan dua kunci, `status` dan `transaksi` (bagian 2).
- Offline, tanpa API key, tanpa jaringan. Deterministik (kalimat sama, hasil sama). Sekitar 0,05 ms per kalimat.
- Tidak pernah melempar error: kalimat kosong, simbol, emoji, atau 5.000 karakter menghasilkan `tidak_ada_transaksi` atau hasil biasa (diuji dengan 20.000 campuran kata acak).
- Membutuhkan `ML - Service/data/catalog.json` dan `rasa.csv` (dicari otomatis di `../data/` dari `ekstrak.py`, atau lewat variabel lingkungan `SOWARA_CATALOG`). Tanpa katalog tetap jalan, hanya nama barang yang mengandung kata angka/satuan ("kopi sachet luwak", "dua kelinci") kehilangan perlindungan.
- Ekstraktor **tidak** mencocokkan barang ke katalog, tidak mengisi satuan bawaan, tidak mengonversi satuan, tidak mengisi harga. Itu tugas backend (bagian 8).

## 2. Bentuk keluaran

```json
{"status": "ok | perlu_konfirmasi | tidak_ada_transaksi",
  "transaksi": [ { "barang", "jumlah", "satuan", "jenis", "harga", "bonus", "target", "catatan" } ]}
```

| Field | Tipe JSON | Boleh null | Arti |
|---|---|---|---|
| `status` | string | tidak | Status **kalimat** (bagian 3) |
| `transaksi` | array | tidak (bisa `[]`) | Satu entri per barang, **urut seperti diucapkan** |
| `transaksi[].barang` | string | ya | Nama barang **seperti diucapkan**, huruf kecil, tanpa kata pengisi. Salah dengar tidak dibetulkan ("tulur" tetap "tulur"). Merek ambigu (ABC, Gaga, Fortune) tetap apa adanya |
| `transaksi[].jumlah` | number | ya | Bilangan. Utuh ditulis tanpa desimal (`12`), pecahan dengan desimal (`0.25`, `1.5`, `20.5`). Tidak pernah string |
| `transaksi[].satuan` | string | ya | Satuan yang **diucapkan**, sudah disamakan (bagian 6). `null` kalau tidak disebut. Tidak pernah dikarang |
| `transaksi[].jenis` | string | ya | Bagian 4. `null` hanya untuk kalimat tanpa kata aksi |
| `transaksi[].harga` | null | selalu null | Harga diambil backend dari pengaturan item. Nominal yang diucapkan diabaikan |
| `transaksi[].bonus` | integer ≥ 0 | tidak | Jumlah gratis dari "beli N gratis M" (`jumlah` = N, `bonus` = M). Selain itu `0` |
| `transaksi[].target` | string | ya | Hanya untuk `batal` dan `ubah_jumlah` bentuk (b) (bagian 4). Selain itu `null` |
| `transaksi[].catatan` | string | tidak | `""` kalau tidak ada masalah; kalau ada, kalimat pendek dari daftar di bagian 5 |

Tidak ada field `status` per entri: status hanya di tingkat kalimat. Satu barang dengan dua satuan ("satu dus dan lima bungkus indomie") menjadi **dua entri** dengan `barang` sama (konversi satuan oleh backend).

## 3. `status`

| Nilai | Kapan |
|---|---|
| `ok` | Jelas. Semua entri punya nama (kecuali `batal` dan `ubah_jumlah` bentuk b), jenis, dan jumlah yang dibutuhkan |
| `perlu_konfirmasi` | Setidaknya satu entri punya `catatan` tidak kosong (bagian 5). Pengguna harus mengecek sebelum disimpan |
| `tidak_ada_transaksi` | Bukan transaksi ("halo tes", kosong, noise), atau semua entri dibatalkan di kalimat yang sama ("laku dua gula, eh gula ga jadi deng"). `transaksi` = `[]` |

`transaksi` kosong **kalau dan hanya kalau** status `tidak_ada_transaksi`.

## 4. `jenis` dan isi field yang menyertainya

| `jenis` | Kata pemicu (contoh) | `jumlah` | `target` |
|---|---|---|---|
| `terjual` | laku, kejual, keluar, dibeli, "beli N gratis M"; **abis + jumlah** | jumlah, atau null jika tidak disebut (perlu_konfirmasi) | null |
| `masuk` | masuk, nambah, datang, "stok masuk" | sama | null |
| `habis` | abis/habis **tanpa jumlah**, kosong, "udah abis" | **selalu null** | null |
| `ubah_jumlah` | (a) atur stok: "stok X jadi N", "koreksi jadi X N". (b) koreksi transaksi sebelumnya: "yang tiga tadi ganti jadi lima" | jumlah baru | (a) null. (b) `"terakhir"` |
| `batal` | batal, ga jadi, cancel, hapus (kalimat **tanpa** kata aksi lain): "kopi tiga sachet ga jadi" | seperti diucapkan, atau null | nama barang yang dibatalkan (sama dengan `barang`), atau `"terakhir"` jika tidak ada nama |
| `null` | kalimat punya barang dan jumlah tapi **tanpa kata aksi** ("gula tiga kilo") | seperti diucapkan | null |

Aturan penting:
- `jenis: null` selalu bersama status `perlu_konfirmasi` dan catatan "kata aksi tidak disebut". Jenis tidak ditebak (keputusan Arthur, 18 Des). "beli N gratis M", "ganti jadi", dan "ga jadi" dihitung punya kata aksi.
- `target` tidak null hanya untuk `batal` dan `ubah_jumlah`. `batal` **selalu** punya `target`. Backend memakai `barang` + `jumlah` + `satuan` entri batal untuk mencari transaksi yang dibatalkan.
- Koreksi dalam kalimat yang sama ("laku lima, eh ganti jadi tiga") tidak menghasilkan entri baru: nilai terakhir menang, jenis tetap dari kata aksi awal. Pembatalan dalam kalimat ("..., eh X ga jadi deng") membuang X.
- `ubah_jumlah` bentuk (b) boleh `barang: null` (merujuk transaksi terakhir tanpa nama).

## 5. `catatan`

Nilai tetap (bisa digabung dengan `"; "`, mis. `"kata aksi tidak disebut; satu jumlah untuk beberapa barang"`):

| `catatan` | Arti | Terjadi pada |
|---|---|---|
| `""` | tidak ada masalah | status `ok` |
| `jumlah tidak disebut` | ada barang dan aksi tapi tanpa jumlah. Nominal rupiah saja ("laku sepuluh ribu") juga masuk sini | terjual, masuk, ubah_jumlah |
| `satu jumlah untuk beberapa barang` | dua barang atau lebih disambung dengan SATU jumlah ("A dan B 4 botol"): jumlah dan satuan disalin ke semuanya | semua entri yang berbagi jumlah |
| `kata aksi tidak disebut` | tanpa kata aksi, jenis dibiarkan null | jenis null |
| `nama barang tidak disebut` | ada jumlah dan aksi tapi tidak ada nama ("laku tiga bungkus") | semua jenis kecuali batal dan ubah_jumlah (b) |

## 6. `satuan` dan `jumlah`

- Satuan yang mungkin muncul: `bal, batang, botol, buah, bungkus, butir, cup, dus, galon, gelas, gram, ikat, kaleng, karung, kg, kotak, lembar, liter, lusin, ons, pak, pcs, porsi, pouch, renceng, sachet, slop, strip, tabung, tray, tube`, atau `null`.
- Disamakan: kilo/kilogram → `kg`; saset → `sachet`; kardus/karton/box → `dus`; biji → `buah`. **kotak dan dus berbeda.** "sebungkus" = 1 bungkus.
- Satuan hanya dibaca kalau langsung sesudah angka, jadi kata mirip satuan di nama ("kopi sachet luwak") tetap nama.
- Pecahan: setengah = 0.5, "N setengah" = N+0.5 ("dua puluh empat setengah kilo" = 24.5), seperempat/seprapat = 0.25, tiga perempat = 0.75, "satu koma lima" = 1.5, "satu kilo setengah" = 1.5. Ejaan Whisper ("stengah", "sepra empat", "seper-empat", "sepap") dibetulkan lebih dulu (`aturan_kata.md` bagian 17).
- Satuan tidak disebut ("gula laku seprapat"): `satuan: null`, `jumlah` tetap. Backend mengisi satuan bawaan.

## 7. Contoh (dihasilkan langsung oleh `ekstrak`, bukan ditulis tangan)

**Penjualan biasa** — `laku dua belas bungkus indomie goreng`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "indomie goreng",
      "jumlah": 12,
      "satuan": "bungkus",
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Dua barang, dua kata aksi sama** — `masuk tiga dus aqua dan lima botol sirup marjan`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "aqua",
      "jumlah": 3,
      "satuan": "dus",
      "jenis": "masuk",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    },
    {
      "barang": "sirup marjan",
      "jumlah": 5,
      "satuan": "botol",
      "jenis": "masuk",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Pecahan (satuan kg dari 'kilo')** — `laku seperempat kilo gula pasir`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "gula pasir",
      "jumlah": 0.25,
      "satuan": "kg",
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Habis (tanpa jumlah)** — `sania abis`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "sania",
      "jumlah": null,
      "satuan": null,
      "jenis": "habis",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Promo beli-gratis (`bonus`)** — `beli enam kopi gratis dua`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "kopi",
      "jumlah": 6,
      "satuan": null,
      "jenis": "terjual",
      "harga": null,
      "bonus": 2,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Batal bernama (target = nama barang)** — `kopi tiga sachet ga jadi`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "kopi",
      "jumlah": 3,
      "satuan": "sachet",
      "jenis": "batal",
      "harga": null,
      "bonus": 0,
      "target": "kopi",
      "catatan": ""
    }
  ]
}
```

**Batal tanpa nama (target = "terakhir")** — `batalin yang barusan`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": null,
      "jumlah": null,
      "satuan": null,
      "jenis": "batal",
      "harga": null,
      "bonus": 0,
      "target": "terakhir",
      "catatan": ""
    }
  ]
}
```

**Atur stok (ubah_jumlah bentuk a, target null)** — `stok aqua jadi dua belas dus`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": "aqua",
      "jumlah": 12,
      "satuan": "dus",
      "jenis": "ubah_jumlah",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": ""
    }
  ]
}
```

**Koreksi transaksi sebelumnya (ubah_jumlah bentuk b, target "terakhir")** — `yang tiga tadi ganti jadi lima`

```json
{
  "status": "ok",
  "transaksi": [
    {
      "barang": null,
      "jumlah": 5,
      "satuan": null,
      "jenis": "ubah_jumlah",
      "harga": null,
      "bonus": 0,
      "target": "terakhir",
      "catatan": ""
    }
  ]
}
```

**Satu jumlah untuk dua barang (perlu_konfirmasi)** — `teh sosro dan teh pucuk empat botol laku`

```json
{
  "status": "perlu_konfirmasi",
  "transaksi": [
    {
      "barang": "teh sosro",
      "jumlah": 4,
      "satuan": "botol",
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": "satu jumlah untuk beberapa barang"
    },
    {
      "barang": "teh pucuk",
      "jumlah": 4,
      "satuan": "botol",
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": "satu jumlah untuk beberapa barang"
    }
  ]
}
```

**Jumlah tidak disebut (perlu_konfirmasi)** — `tahu isi laku sepuluh ribu` — nominal rupiah diabaikan, `harga` tetap null

```json
{
  "status": "perlu_konfirmasi",
  "transaksi": [
    {
      "barang": "tahu isi",
      "jumlah": null,
      "satuan": null,
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": "jumlah tidak disebut"
    }
  ]
}
```

**Tanpa kata aksi (jenis null, perlu_konfirmasi)** — `gula sepra empat kilo` — ejaan Whisper dibetulkan jadi 0,25

```json
{
  "status": "perlu_konfirmasi",
  "transaksi": [
    {
      "barang": "gula",
      "jumlah": 0.25,
      "satuan": "kg",
      "jenis": null,
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": "kata aksi tidak disebut"
    }
  ]
}
```

**Tanpa nama barang (perlu_konfirmasi)** — `laku tiga bungkus`

```json
{
  "status": "perlu_konfirmasi",
  "transaksi": [
    {
      "barang": null,
      "jumlah": 3,
      "satuan": "bungkus",
      "jenis": "terjual",
      "harga": null,
      "bonus": 0,
      "target": null,
      "catatan": "nama barang tidak disebut"
    }
  ]
}
```

**Bukan transaksi** — `halo tes tes`

```json
{
  "status": "tidak_ada_transaksi",
  "transaksi": []
}
```

## 8. Yang dikerjakan backend, bukan ekstraktor

Yang kulihat sudah dikerjakan `ekstraksiService.ts`: mencocokkan `barang` ke katalog (fuzzy, termasuk salah dengar), mengisi `satuan` bawaan kalau `null`, dan menurunkan `perluKonfirmasi` + `alasan` dari status, `catatan`, dan jenis null. Pengisian harga, konversi satuan, dan pencarian transaksi yang dibatalkan/dikoreksi (dari `barang` + `jumlah` + `satuan` atau `target: "terakhir"`) tidak ada di file itu; kalau memang belum ada, itu pekerjaan backend berikutnya, bukan ekstraktor.

Kesesuaian dengan `hasilEkstrakSchema` (zod): semua keluaran di bawah ini dicek terhadap aturan yang sama (3.158 kalimat sintetis train/val, manual train/val, dan edge, tanpa pelanggaran): `status` enum tiga nilai, `barang`/`satuan`/`target` string atau null, `jumlah` angka hingga atau null, `jenis` enum lima nilai atau null, `bonus` angka, `catatan` string. Field `harga` tidak ada di skema zod, jadi dibuang otomatis (selalu null, aman).

Catatan kecil untuk backend: untuk `jenis: null` dan `barang: null` backend menulis alasannya sendiri **dan** menambahkan `catatan` dari ekstraktor, jadi pesan bisa terbaca dobel ("nama barang tidak disebut; nama barang tidak disebut"). Cukup dedupe atau pakai salah satunya.

## 9. Menyambung ke `service/app.py` (usulan, sudah diuji di aplikasi FastAPI kecil)

Backend sudah memanggil `POST {STT_URL}/ekstrak` dengan header `X-API-Key` dan body `{"teks": "..."}`, dan menolak apa pun selain HTTP 200. Yang belum ada adalah endpoint-nya di `app.py` (port 8001). Dua potongan, keduanya meniru gaya `app.py` (`_cek_kunci`, `HTTPException`, `run_in_threadpool`):

**Potongan 1**: di bagian import atas, sesudah `import infer`:

```python
EKSTRAKSI = ROOT / "extraction"
if str(EKSTRAKSI) not in sys.path:
    sys.path.insert(0, str(EKSTRAKSI))
from ekstrak import ekstrak

MAX_TEKS = 500
```

**Potongan 2**: di dalam `create_app`, sesudah endpoint `/transcribe`, sebelum `return app`:

```python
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
```

Perilaku: 200 + JSON kontrak di atas; 401 tanpa/salah `X-API-Key`; 400 untuk body bukan JSON, tanpa `teks`, `teks` bukan string, atau kosong; 413 untuk teks lebih dari 500 karakter (sama dengan batas zod di backend). Tidak perlu `app.state.antrian` karena tidak memakai model. Tes di aplikasi kecil lulus (200, jenis null lewat JSON, `tidak_ada_transaksi` tetap 200, 401, lima bentuk masukan salah yang 400, 413, emoji); **belum** dijalankan di `app.py` asli (butuh torch dan model), jadi tes sekali setelah ditempel:

```
curl -X POST http://127.0.0.1:8001/ekstrak -H "X-API-Key: <kunci>" -H "Content-Type: application/json" -d @body.json
```

dengan `body.json` berisi `{"teks": "laku dua belas bungkus indomie goreng"}`.

## 10. Batas yang diketahui

Lihat `aturan_kata.md` bagian 15: sapaan sebelum nama ("bu tadi indomie goreng ...") ikut masuk nama; "satu karung dua puluh lima kilo" menjadi dua entri; nama salah dengar yang mengandung kata angka/satuan kehilangan perlindungan katalog ("dua klinci" dibaca jumlah 2, barang "klinci"); ejaan Whisper baru yang jauh dari daftar harus ditambah manual.
