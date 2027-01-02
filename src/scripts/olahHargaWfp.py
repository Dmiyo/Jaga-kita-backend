"""Ringkas CSV WFP per pasar dan komoditas. Jalankan dengan input CSV dan output JSON."""
import csv
import json
import sys
from pathlib import Path

# Hanya komoditas KG yang sepadan dengan katalog menu.
KOMODITAS = {
    "Rice (medium quality)": "beras",
    "Rice": "beras",
    "Eggs": "telur",
    "Eggs (broiler)": "telur",
    "Meat (chicken)": "ayam",
    "Meat (chicken, broiler)": "ayam",
    "Garlic (medium)": "putih",
    "Garlic": "putih",
    "Onions (shallot, medium)": "bawang",
    "Onions (shallot)": "bawang",
}

def olah(sumber):
    pasar = {}
    with open(sumber, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            try:
                lat, lon = float(r["latitude"]), float(r["longitude"])
                harga = float(r["price"])
                if not (-11 <= lat <= 6.5 and 95 <= lon <= 141.5 and 0 < harga < 10000000):
                    continue
            except (ValueError, TypeError):
                continue
            id_bahan = KOMODITAS.get(r["commodity"])
            if not id_bahan or r["unit"].upper() != "KG" or r["currency"] != "IDR":
                continue
            if r["pricetype"] != "Retail" or not r["date"] or not r["market_id"]:
                continue
            id_pasar = r["market_id"]
            p = pasar.setdefault(id_pasar, {
                "id": id_pasar, "nama": r["market"], "provinsi": r["admin1"],
                "kabupaten": r["admin2"], "lat": lat, "lon": lon, "harga": {},
            })
            lama = p["harga"].get(id_bahan)
            # Tanggal terbaru, lalu utamakan observasi actual pada tanggal sama.
            peringkat = (r["date"], r["priceflag"] == "actual")
            if lama and peringkat <= (lama["tanggal"], lama["flag"] == "actual"):
                continue
            p["harga"][id_bahan] = {
                "rupiah": round(harga), "tanggal": r["date"], "flag": r["priceflag"],
                "komoditas": r["commodity"],
            }
    return sorted(pasar.values(), key=lambda p: (p["provinsi"], p["kabupaten"], p["nama"]))

if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Gunakan: python olahHargaWfp.py input.csv output.json")
    Path(sys.argv[2]).write_text(json.dumps(olah(sys.argv[1]), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
