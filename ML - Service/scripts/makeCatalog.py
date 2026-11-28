import csv
import json
import re
from collections import defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def split(s: str) -> list[str]:
    return [x.strip() for x in s.split(";") if x.strip()]


produk = {}
with open(DATA_DIR / "catalog.csv", encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        pid = "P-" + slug(r["produk"])
        p = produk.setdefault(pid, {
            "produk_id": pid,
            "nama": r["produk"],
            "kategori": r["kategori"],
            "alias": [],
            "satuan": [],
            "merek": [],
        })
        for s in split(r["satuan"]):
            if s not in p["satuan"]:
                p["satuan"].append(s)
        if r["merek"]:
            p["merek"].append({
                "merek_id": "M-" + slug(r["merek"]),
                "nama": r["merek"],
                "alias": split(r["alias"]),
                "ambigu": False,
                "rasa": [],
            })
        else:
            for a in split(r["alias"]):
                if a not in p["alias"]:
                    p["alias"].append(a)

# rasa per (produk, merek)
rasa = defaultdict(list)
with open(DATA_DIR / "rasa.csv", encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        for nama in split(r["rasa"]):
            rasa[(slug(r["produk"]), slug(r["merek"]))].append(
                {"nama": nama, "tipe": r["tipe"]}
            )

# tandai merek yang muncul di lebih dari satu produk
dipakai = defaultdict(set)
for p in produk.values():
    for m in p["merek"]:
        dipakai[m["merek_id"]].add(p["produk_id"])

for p in produk.values():
    for m in p["merek"]:
        m["ambigu"] = len(dipakai[m["merek_id"]]) > 1
        m["rasa"] = rasa.get((slug(p["nama"]), slug(m["nama"])), [])

with open(DATA_DIR / "catalog.json", "w", encoding="utf-8") as f:
    json.dump(list(produk.values()), f, ensure_ascii=False, indent=2)

jml_merek = sum(len(p["merek"]) for p in produk.values())
print(f"{len(produk)} produk, {jml_merek} varian merek")
print("Merek ambigu:", sorted(k for k, v in dipakai.items() if len(v) > 1))
