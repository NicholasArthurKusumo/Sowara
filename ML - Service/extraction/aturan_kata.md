# Aturan kata untuk ekstrak(teks)

Tujuan: fungsi `ekstrak(teks)` di Python, tanpa LLM, yang mengubah kalimat transaksi menjadi JSON kontrak (bagian 4) dan jalan offline untuk demo. Keluarannya harus sama dengan `prompt_v1.txt` (jadi acuan perilaku), termasuk `harga` selalu `null`.

Daftar kata di bawah diambil dari data **train saja** (kalimat sintetis train milik Arthur, 2.683 kalimat unik, ditambah rekaman manual train dan val, 43 kalimat). Angka dalam kurung adalah berapa kali kata itu muncul. 15 kalimat test manual tidak dipakai.

## 1. Alur (urutan langkah, ini yang dijelaskan saat ditanya)

1. **Normalisasi.** Huruf kecil, koma jadi pemisah, lalu gabungkan frasa tetap menjadi satu penanda: `ga jadi`, `yang tadi`, `baru dateng`, `abis dibeli`, `stok masuk`, `stok habis`, `udah abis`, `nambah stok`, `ganti jadi`, `koreksi jadi`, `perbaiki jadi`, `stoknya jadi`.
2. **Beri label per kata.** Setiap kata diberi satu label: AKSI (dengan jenisnya), ANGKA, SATUAN, PEMISAH, KOREKSI, BATAL, BONUS, PENGISI, atau KATA-NAMA (sisanya).
3. **Koreksi, koreksi terakhir menang.** Kalau ada penanda koreksi sesudah bagian yang berisi aksi + jumlah, bagian yang digantikan dibuang dan hanya hasil akhir yang dipakai (jenis tetap dari kata aksi awal).
4. **Batal.** Kalau kalimat punya kata aksi dan ada item yang dibatalkan di kalimat yang sama ("..., eh X ga jadi deng", "ralat X batal"), item itu dibuang. Kalau semua item dibuang: `tidak_ada_transaksi`. Kalimat tanpa kata aksi yang hanya "barang + jumlah + ga jadi" adalah `batal` (lihat bagian 8).
5. **Pecah jadi segmen**, satu segmen per barang: di tiap pemisah, dan juga di tiap pola "barang jumlah satuan" yang berulang tanpa pemisah ("teh pucuk dua botol oreo tiga bungkus masuk").
6. **Isi tiap segmen.** Ambil jumlah + satuan (barang yang sama dengan dua satuan, "satu dus dan lima bungkus indomie", jadi **dua entri** dengan barang yang sama, konversi oleh backend); kata yang tersisa (setelah aksi, pengisi, dan penanda dibuang) adalah nama barang, lalu dicocokkan ke `catalog.json` (bagian 5).
7. **Warisan kata aksi.** Kata aksi di awal atau di akhir kalimat berlaku untuk semua segmen yang tidak punya kata aksi sendiri ("supermi dua sama pop mie tiga laku": keduanya terjual). Kata aksi milik segmen menang.
8. **Tentukan `status`** (bagian 9) dan keluarkan JSON kontrak.

## 2. Kata aksi → `jenis`

| jenis | kata / frasa | catatan dari data |
|---|---|---|
| terjual | laku (194), kejual (164), terjual (196), keluar (194), abis dibeli / dibeli (177), **abis + jumlah** (334) | "abis" dengan jumlah berarti terjual, keputusan Juan |
| terjual (promo) | `beli N gratis M` (beli 116, gratis 171) | jumlah = N, `bonus` = M |
| masuk | masuk (348), baru dateng (189), nambah / nambah stok (312) | |
| habis | habis / abis tanpa jumlah (90), udah abis (50), kosong (35), stok habis | `jumlah` = null |
| ubah_jumlah | koreksi jadi (26), ganti jadi (40), perbaiki jadi (33), stoknya jadi (19), `stok X jadi N` | dua bentuk, lihat bagian 8 |
| batal | batal (62), ga jadi (76), cancel (29), hapus (15), batalin | lihat bagian 8 |

**"stok" bukan penentu.** Kata ini muncul di kalimat masuk (324), habis (67), dan ubah_jumlah (60). Anggap bagian dari frasa ("stok masuk", "stok habis", "stok X jadi"), jangan jadikan aksi sendiri.

## 3. Angka

| bentuk | aturan |
|---|---|
| satu..sembilan, sepuluh, sebelas | 1..11 |
| `N belas` | N + 10 (dua belas = 12) |
| `N puluh` (+ satuan angka) | N × 10 (+ angka): dua puluh lima = 25 |
| `seratus`, `N ratus` | 100, N × 100 |
| `setengah` | `setengah kilo` = 0,5 kg. `satu setengah kilo` = 1,5 kg, `dua puluh setengah kilo` = 20,5 kg |
| `seperempat`, `seprapat` | 0,25. `N perempat` = N / 4 (`tiga perempat` = 0,75). `N seperempat` = N + 0,25 |
| `koma` | desimal: `satu koma lima` = 1,5, `dua koma dua lima` = 2,25 (cadangan, jarang diucapkan) |
| `N satuan setengah` | `satu kilo setengah` = 1,5 kg (hanya kalau `setengah` tidak diikuti satuan; `dua kilo gula setengah kilo kopi` tetap dua barang) |
| digit (`5`, `2`) | angka itu |
| `sebungkus`, `sebotol`, dst. (32) | 1 + satuan (awalan `se` = satu) |

Jangan tertukar: angka di dekat kata `harga` / `ribu` / `ribuan` bukan jumlah (bagian 9).

## 4. Satuan dan normalisasi

Satuan di data (jumlah label): bungkus 931, sachet 695, botol 466, buah 305, batang 219, kaleng 201, renceng 197, kg 173, dus 138, liter 129, tube 121, kotak 114, butir 91, pouch 90, strip 58, slop 49, karung 45, pcs 43, cup 42, pak 41, gelas 38, tabung 37, galon 29, tray 7. Satuan umum yang belum ada di data train (tambahkan kalau diperlukan): lusin, gram.

Normalisasi, **hanya ini yang disamakan**: kilo / kilogram → `kg`, saset → `sachet`, kardus / karton / box → `dus`, biji → `buah`. Satuan lain tetap persis seperti diucapkan (**kotak ≠ dus**, renceng, slop, galon). Kalau satuan tidak diucapkan: `null`, jangan ditebak.

## 5. Nama barang

- Sumber: `catalog.json` (56 produk, 243 merek, sekitar 312 nama + alias; rasa mie instan dan sejenisnya ada di `rasa.csv`).
- Cara: cari kecocokan **terpanjang** dari urutan kata sisa terhadap nama dan alias; kalau tidak ada, pakai sisa kata apa adanya, huruf kecil. Jangan perbaiki ejaan dan jangan menebak merek.
- **Peringatan.** Di data sintetis 100% nama barang memuat nama dari katalog (4.265 dari 4.267), karena kalimatnya dibuat dari katalog itu. Angka di sintetis akan terlihat bagus. Barang di luar katalog ("tahu bulat", "es jeruk", "nasi uduk", "keripik tempe bu ani") harus tetap bisa diekstrak lewat sisa kata, dan itu yang diuji di set edge case `barang_tidak_dikenal`.
- Jangan membuang kata dari nama selain pengisi. Kata mirip satuan di dalam nama ("minuman sachet tang") dan angka di dalam merek ("teh 2 tang") adalah jebakan.

## 6. Pemisah

`dan` (361), `sama` (366), `,` , `terus` (293), `lalu` (239), `sekalian` (249). Juga batas antar-barang tanpa pemisah (bagian 1 langkah 5).

## 7. Penanda koreksi dan kata pengisi

- **Koreksi:** eh (501), deng (137), dong, maksudnya (78), bukan (70), ralat (104), `ganti jadi` (kalau sebelumnya sudah ada aksi + jumlah), deh, aja. "eh bukan, X" mengganti nama barang, "eh N deng" mengganti jumlah.
- **Pengisi, dibuang:** tadi (851), barusan (322), ya (758), iya (309), oh (309), catet (307), promo (75), beli (kalau tidak berpasangan dengan gratis).
- **"tadi" punya satu fungsi khusus:** di pola "yang ... tadi" (bagian 8 bentuk b) dia menunjuk transaksi sebelumnya. Di tempat lain cuma pengisi.

## 8. Batal dan ubah_jumlah

**Batal setelah tersimpan** (keputusan Arthur, 15 Des):
- "barang + jumlah + ga jadi", mis. "kopi tiga sachet ga jadi": `jenis: batal`, `barang` = nama, `jumlah` dan `satuan` dicatat, `target` = nama barang.
- Tanpa nama ("yang tadi ga jadi", "batalin yang barusan"): `jenis: batal`, `barang: null`, `target: "terakhir"`.
- Backend yang mencari transaksi hari itu (masuk atau terjual) dengan barang + jumlah + satuan sama dan menandainya `dibatalkan`; kalau tidak ada, hasilnya sama dengan tidak ada transaksi.

**Batal di kalimat yang sama:** hanya kalau ada kata aksi ("laku dua gula, eh gula ga jadi deng"). Item dibuang dari daftar, `target` tidak dipakai.

**ubah_jumlah bentuk (a), atur stok** (`target: null`): "stok X jadi N", "koreksi jadi X N", "ganti jadi N X", "perbaiki jadi X N", hanya kalau sebelum kata itu belum ada aksi + jumlah. "tadi" dan "eh" di sini cuma pengisi.

**ubah_jumlah bentuk (b), koreksi transaksi sebelumnya** (`target: "terakhir"`): tanpa kata stok / koreksi jadi / ganti jadi / perbaiki jadi, mis. "teh pucuk yang lima tadi, eh jadi tujuh aja", "yang tadi maksudnya tiga aja".

## 9. Harga, bonus, dan status

- `harga` **selalu `null`**. Nominal ("harga empat ribu", "lima ribuan", goceng) diabaikan dan tidak pernah dipakai menghitung jumlah.
- `bonus`: "beli N gratis M" → `jumlah` N, `bonus` M. Selain itu 0.
- `status`:
  - `ok`: selain di bawah.
  - `perlu_konfirmasi`: (1) dua barang atau lebih dengan **satu** jumlah di akhir ("teh sosro dan teh pucuk empat botol laku"): jumlah dan satuan yang sama disalin ke semua barang; (2) nominal rupiah tanpa jumlah ("tahu isi laku sepuluh ribu"): `terjual`, jumlah null.
  - `perlu_konfirmasi` (3): ada barang dan jumlah tapi **tanpa kata aksi** ("gula tiga kilo"): `jenis: null`, catatan "kata aksi tidak disebut" (bagian 14).
  - `tidak_ada_transaksi`: tidak ada kata aksi dan tidak ada angka ("halo tes", "makasih", "terima kasih telah menonton"), atau semua item dibatalkan di kalimat yang sama. `transaksi: []`.
  - Merek yang bisa berarti beberapa produk (ABC, Gaga, Fortune) tetap `ok`: pencocokan merek tugas backend.

## 10. Batas aturan kata (siapkan penjelasannya)

- Merek dengan angka atau kata satuan di dalamnya ("teh 2 tang", "minuman sachet tang").
- Salah dengar dari STT ("Indomie" jadi "pop mie") tidak bisa ditangkap di sini. Layar konfirmasi yang menangkapnya.
- Kalimat yang strukturnya tidak ada di daftar akan salah atau jatuh ke "tidak ada transaksi". Itu kelemahan utama pendekatan aturan dibanding LLM, dan sebabnya ukuran akurasi per kasus penting.
- Label sintetis Arthur: "satu setengah kilo" semula ditulis jumlah 1 + satuan "setengah kg". Arthur setuju diubah ke 1,5 kg (hanya data train); `fix_setengah_kg.py` melakukannya. Baris val (10) masih memakai label lama, jadi kasus itu akan terhitung salah di val sampai ikut diperbaiki.

## 11. Cara menguji (sesuai rencana)

1. Kembangkan dan perbaiki hanya di **train** (sintetis + manual).
2. Ukur di **val** (298 sintetis + 9 manual). Angka sintetis dan manual **dipisah**, dan sintetis bukan akurasi final.
3. 15 kalimat test manual dan `edge_cases.csv` (110 kalimat, 17 kategori) **dibuka sekali di akhir**, setelah aturan dibekukan. Kalau setelah itu masih diubah, sebutkan di laporan.

```
python evaluate_extraction.py --gold ../data/manual/edge_cases.csv --pred hasil_aturan.jsonl --errors-csv errors_aturan.csv
```

## 12. Keputusan Arthur (16 Des)

1. Batal bernama: `barang` diisi nama yang sama dengan `target`; `jumlah` dan `satuan` tetap diisi (dipakai backend untuk mencocokkan transaksi yang dibatalkan).
2. Satu barang dengan dua satuan: dua entri. Konversi satuan oleh backend.
3. `kotak` dan `dus` adalah satuan berbeda.
4. Label sintetis: "satu setengah kilo" = jumlah 1,5 satuan kg; "setengah kg" = 0,5. Hanya data train yang diubah; test 15 manual tidak disentuh.

## 13. Pecahan dan koma (Arthur, 18 Des)

- seperempat / seprapat = 0,25; tiga perempat = 0,75; setengah = 0,5; "N setengah" = N + 0,5.
- Di data train kata seperempat dan seprapat ada **0 kali**, jadi aturannya ditulis manual (tidak ada contoh untuk dipelajari) dan hanya diuji oleh kategori `pecahan` di `edge_cases.csv` (8 kalimat) dan `test_ekstrak.py`.
- "koma" sebagai desimal (`satu koma lima` = 1,5) adalah cadangan. Angka desimal yang ditulis STT sebagai `1,5` atau `1.5` juga dibaca satu angka.
- Tambahan saya, belum diminta: `satu kilo setengah` = 1,5 kg (urutan ini wajar diucapkan). Kalau tidak setuju, hapus dua baris `nilai + 0.5` di `baca_kuantitas`.

## 14. Keputusan saya waktu menulis ekstrak.py (mohon dikonfirmasi)

1. **Ada jumlah + satuan atau nama katalog, tapi tanpa kata aksi** ("gula tiga kilo"): **jenis tidak ditebak**. `jenis: null`, status `perlu_konfirmasi`, catatan "kata aksi tidak disebut" (keputusan Arthur, 18 Des; sebelumnya saya menebak `terjual`). Tanpa satuan dan tanpa nama katalog ("halo tes satu dua tiga") dianggap bukan transaksi. "beli N gratis M", "ganti jadi" (ubah_jumlah) dan "ga jadi" (batal) **dihitung punya kata aksi**, jadi tidak kena aturan ini.
2. **Jenis `terjual`, `masuk`, `ubah_jumlah` tanpa jumlah** ("laku teh"): status `perlu_konfirmasi`, catatan "jumlah tidak disebut". Sama dengan kasus nominal rupiah di aturan prompt.
3. **"abis" di dua barang dengan satu jumlah** ("abis A dan B tiga bungkus", "A sama B abis tiga bungkus"): keduanya `terjual` dengan jumlah yang sama, `perlu_konfirmasi`. Kalau A dan B sama-sama punya "abis" sendiri ("A abis, B abis tiga"), A `habis` dan B `terjual`.
4. **`ubah_jumlah` bentuk (b) juga memakai "ganti jadi"** kalau di depannya ada angka lama ("yang tiga tadi ganti jadi dua puluh empat"). Aturan prompt bilang bentuk (b) tanpa "ganti jadi"; data sintetis Arthur memberi label (b) untuk kalimat ini, jadi saya ikut data.
5. **Harga per satuan** ("lima ribu sebungkus", "tiga ribu per bungkus") bukan jumlah.
6. **Entri tanpa nama barang** ("laku tiga bungkus"): `perlu_konfirmasi`, catatan "nama barang tidak disebut". Pengecualian: `batal` dan `ubah_jumlah` bentuk (b) boleh tanpa nama (`target` = "terakhir"). Sebelumnya status `ok`; backend sudah menandai ini sendiri, sekarang ekstraktor konsisten.
7. Kata pengisi tambahan: udah, sudah, catatan, transaksi (ditambahkan setelah satu kalimat val dan tiga kalimat edge meleset).

## 15. Yang tidak bisa (diketahui)

- Sapaan sebelum nama barang ("bu tadi indomie goreng laku lima") ikut masuk nama: `bu indomie goreng`. "bu" dan "pak" tidak bisa dibuang begitu saja karena ada nama seperti "keripik tempe bu ani".
- "gula setengah kilo laku tiga" (dua jumlah untuk satu barang, tidak jelas maksudnya) menghasilkan dua entri.
- "satu karung dua puluh lima kilo" menghasilkan dua entri (karung dan kg) karena aturan satu barang dua satuan = dua entri; konversi oleh backend.
- Salah dengar STT dan merek yang salah eja tidak bisa diperbaiki di sini.
- Label sintetis: 3 kalimat self_correction ("X setengah kilo ..., eh bukan, Y deng") berlabel jumlah tanpa "setengah"; `ekstrak` membaca 12,5 kg yang memang diucapkan. Dihitung salah di skor sintetis.

## 16. Tinjauan label sintetis tanpa kata aksi (18 Des)

Dari 2.981 kalimat sintetis unik (train + val), 180 tidak punya kata aksi (laku, masuk, abis, ga jadi, ganti jadi, ...):
- 93 kategori `single_bonus` ("promo beli lima gratis satu", "beli tiga botol komix gratis satu"), berlabel `terjual`. Ini bentuk "beli N gratis M" yang sudah ada di tabel kata aksi (bagian 2), jadi labelnya sudah benar dan tidak diubah.
- 87 kategori `edge_koreksi_sebagian` ("yang tiga tadi ganti jadi dua puluh empat ya"), berlabel `ubah_jumlah` bentuk (b). Ada kata "ganti jadi" / "jadi", jadi bukan kalimat tanpa kata aksi. Tidak diubah.
- **0 kalimat** berbentuk "barang + jumlah" saja. Jadi tidak ada label sintetis yang perlu diubah, dan perilaku `jenis: null` belum punya data sintetis sama sekali. Ia diuji oleh `test_ekstrak.py` dan kategori `tanpa_kata_aksi` di `edge_cases.csv`. Kalau Arthur mau, generator bisa menambah kategori `single_tanpa_aksi` ("sabun cuci dua bungkus" -> jenis null, `perlu_konfirmasi`).

## 17. Ejaan pecahan dari Whisper dan kalimat tanpa satuan (Arthur, 19 Des, tes mic)

**Normalisasi ejaan** (`normalisasi_ejaan` di `ekstrak.py`, dijalankan sebelum angka dibaca; dibetulkan di aturan, bukan dengan melatih ulang STT):

| Keluaran Whisper | Dibaca sebagai | Nilai |
|---|---|---|
| `stengah`, `setngah` | setengah | 0,5 |
| `seper empat`, `sepra empat`, `seperang empat`, `seprang empat`, `sepera empat`, `seper-empat`, `seprempat` | seperempat | 0,25 |
| `sepap`, `sepra pat`, `seper pat`, `sepera pat` | seprapat | 0,25 |
| `tiga per empat` | tiga perempat | 0,75 |

- Aturan umum: kata pecahan yang terpecah dua digabung dulu; kata (6 huruf atau lebih) yang beda **satu huruf** dari setengah / seperempat / seprapat dianggap kata itu, kecuali kata itu ada di nama katalog.
- Pemetaan di atas diambil dari tes mic Arthur (stengah 5 dari 5; seper empat, seperang empat, sepra empat, seper-empat; sepap sekali). Varian "sepra pat", "setngah", "seprang", dan "sepera" adalah tebakan saya yang belum pernah terlihat.
- Diperiksa: normalisasi tidak mengubah satu pun dari 5.976 kalimat sintetis (train + val), dan "sepatu" tetap "sepatu" ("sepatu empat buah" tidak digabung jadi pecahan).
- Daftar ini hanya menutup ejaan yang sudah kelihatan. Ejaan baru yang jauh dari ini ("sepap" mirip, tapi "sepat" tidak) harus ditambah ke `EJAAN_TUNGGAL` atau `AWAL_SEPEREMPAT` di `ekstrak.py`.

**Satuan tidak disebut**: `satuan: null`, `jumlah` tetap ("gula laku seprapat" = gula, 0,25, null). Ekstraktor tidak mengarang satuan; backend mengisi satuan bawaan barang setelah mencocokkan katalog. Sudah begitu sebelumnya, sekarang ada tes dan kategori `satuan_tidak_disebut` (5 kalimat) di `edge_cases.csv`.

**Nama barang salah dengar** ("tulur", "kelur" untuk telur): ekstraktor tidak membetulkannya. `barang` dikembalikan seperti terdengar ("tulur"), pencocokan fuzzy ke katalog adalah tugas backend. Yang diuji di sini hanya bahwa salah dengar itu tidak merusak jumlah dan satuan ("laku tulur dua kilo" = tulur, 2 kg). Batas yang diketahui: katalog hanya dipakai untuk melindungi nama yang mengandung kata angka, satuan, atau aksi ("kopi sachet luwak", "dua kelinci"). Nama salah dengar yang mengandung kata seperti itu kehilangan perlindungan, misalnya "kopi sachet luwk" tetap utuh karena "sachet" tidak langsung sesudah angka, tapi "dua klinci" akan dibaca sebagai jumlah 2 dengan barang "klinci".

**Catatan**: contoh dari tes mic ("gula sepra empat kilo", "Telur stengah kilo") tidak punya kata aksi, jadi hasilnya `jenis: null`, `perlu_konfirmasi` (bagian 14). Itu perilaku yang diminta, bukan salah baca pecahan.
