"""Tahap 1 (final): terapkan koreksi pemetaan/transkrip, salin audio ke nama per nomor skrip,
verifikasi sha256, dan tulis ulang metadata_manual.csv. File asli & salinan lama tidak diubah."""
import csv, hashlib, json, re, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import normalize, wer, wer_ejaan

ROOT = Path(__file__).resolve().parent.parent
MAN = ROOT / "data" / "manual"
NEW_DIR = ROOT / "data" / "manual_16k_numbered"
cache = json.loads((MAN / "mapping_whisper_cache.json").read_text(encoding="utf-8"))
meta = list(csv.DictReader(open(MAN / "metadata_manual.csv", encoding="utf-8")))
mp = {r["original_path"]: r for r in csv.DictReader(open(MAN / "mapping_table.csv", encoding="utf-8"))}

# koreksi pemetaan (Arthur 12 <-> 13)
SWAP = {"data/raw/Arthur/WhatsApp Audio 2026-12-08 at 10.29.18.mp4": 12,
        "data/raw/Arthur/WhatsApp Audio 2026-12-08 at 10.29.16 (2).mp4": 13}
# koreksi transkrip: (speaker, nomor) -> teks yang benar-benar diucapkan
TEXT_FIX = {
    ("arthur", 12): "Mi Sedap dua laku",
    ("arthur", 13): "Sania dua laku",
    ("brandon", 15): "Yang tadi ga jadi, ga jadi",
    ("arthur", 18): "Pepsodent abis",
    ("juan", 18): "Minyak goreng abis",
    ("brandon", 18): "Aqua abis",
}
skrip = {(m["speaker"], int(m["number"])): m["transcript_ref"] for m in meta}  # skrip asli per (spk, no) dari match lama

# nomor final tiap klip
for m in meta:
    if m["original_path"] in SWAP:
        m["number"] = str(SWAP[m["original_path"]])
# transcript_skrip = teks skrip menurut nomor FINAL (ambil dari mapping_table "ref" yg sudah per nomor lama -> bangun ulang dari skrip)
def parse_script():
    sets, cur = {}, None
    for line in (MAN / "skrip_rekaman.txt").read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        mm = re.match(r"Set (\d+)", line)
        if mm: cur = int(mm.group(1)); sets[cur] = {}; continue
        mm = re.match(r"(\d+)\.\s*(.+)", line)
        if mm and cur: sets[cur][int(mm.group(1))] = mm.group(2).strip()
    return sets
S = parse_script(); SET_OF = {"arthur": 1, "juan": 2, "brandon": 3}

mapping_names, out = [], []
for m in meta:
    spk, n = m["speaker"], int(m["number"])
    old_copy = ROOT / m["audio_path"]
    new_name = f"{spk}_{n:03d}"
    new_copy = NEW_DIR / spk / f"{new_name}.wav"
    new_copy.parent.mkdir(parents=True, exist_ok=True)
    assert not new_copy.exists(), f"tidak menimpa: {new_copy}"
    shutil.copy2(old_copy, new_copy)
    h1, h2 = hashlib.sha256(old_copy.read_bytes()).hexdigest(), hashlib.sha256(new_copy.read_bytes()).hexdigest()
    assert h1 == h2, f"sha256 beda: {new_copy}"
    mapping_names.append({"old_name": old_copy.name, "old_path": m["audio_path"],
                          "new_name": new_copy.name, "new_path": str(new_copy.relative_to(ROOT)).replace("\\", "/"),
                          "sha256": h1, "original_path": m["original_path"]})
    ts = S[SET_OF[spk]][n]
    fixed = TEXT_FIX.get((spk, n))
    m.update({"file": new_name, "audio_path": mapping_names[-1]["new_path"], "transcript_skrip": ts,
              "transcript_ref": fixed or ts, "koreksi_manual": str(bool(fixed)),
              "exclude_reason": "uang" if (spk, n) in {("arthur", 20), ("juan", 20)} else ""})
    m["mapping_flag"] = ""
meta.sort(key=lambda r: (r["speaker"], int(r["number"])))
assert len({m["file"] for m in meta}) == 60

cols = ["file", "transcript_ref", "transcript_skrip", "koreksi_manual", "speaker", "source", "split", "number",
        "original_path", "audio_path", "duration_s", "rms", "frac_clip", "frac_clip_orig", "flag_teknis", "exclude_reason"]
with open(MAN / "metadata_manual.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore"); w.writeheader(); w.writerows(meta)
with open(MAN / "rename_map.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(mapping_names[0])); w.writeheader(); w.writerows(mapping_names)

print("sha256 OK untuk", len(mapping_names), "salinan")
print("per speaker:", {s: sum(m["speaker"] == s for m in meta) for s in SET_OF})
print("exclude uang:", [m["file"] for m in meta if m["exclude_reason"]])
kor = [m for m in meta if m["koreksi_manual"] == "True"]
print("koreksi_manual:", len(kor))
for m in kor: print(f"  {m['file']}: skrip='{m['transcript_skrip']}' -> ref='{m['transcript_ref']}'")
print("flag_teknis clipping:", sum(m["flag_teknis"] == "clipping" for m in meta))

# WER ulang vs hasil Whisper (cache)
print("\nKlip dengan WER > 0.30 (strict atau ejaan):")
rows = []
for m in meta:
    hyp = cache[str(ROOT / "data" / "manual_16k" / m["speaker"] / "x")] if False else None
audit = {a["original_path"]: a for a in csv.DictReader(open(ROOT / "data" / "manual_audit.csv", encoding="utf-8"))}
res = []
for m in meta:
    key = str(ROOT / audit[m["original_path"]]["copy_path"])
    hyp = cache[key]
    ws, we = wer(m["transcript_ref"], hyp), wer_ejaan(m["transcript_ref"], hyp)
    res.append((m["file"], ws, we, m["transcript_ref"], hyp))
for f_, ws, we, r, h in res:
    if ws > 0.30 or we > 0.30:
        print(f"{f_}  strict={ws:.2f} ejaan={we:.2f}\n   ref: {r}\n   hyp: {h}")
print("\nmean WER strict (semua 60): %.3f  ejaan: %.3f" % (sum(x[1] for x in res)/60, sum(x[2] for x in res)/60))

# irisan dengan sintetis (identik / substring pada batas kata, dua arah)
syn = {normalize(r["text"]) for r in csv.DictReader(open(ROOT / "data" / "syntethic" / "manifest.csv", encoding="utf-8"))}
def contains(a, b): return f" {b} " in f" {a} "
print("\nIrisan manual vs sintetis:")
for m in meta:
    r = normalize(m["transcript_ref"]); r_s = normalize(m["transcript_skrip"])
    for variant in {r, r_s}:
        for s in syn:
            if variant == s: print(f"  IDENTIK  {m['file']}: '{variant}'")
            elif contains(s, variant): print(f"  manual⊂sintetis {m['file']}: '{variant}' ⊂ '{s}'")
            elif contains(variant, s): print(f"  sintetis⊂manual {m['file']}: '{s}' ⊂ '{variant}'")
