#!/usr/bin/env python3
"""
Unduh suhu 2 m + tekanan permukaan laut (GFS 1 derajat) dan tinggi gelombang signifikan
(GFS-Wave) dari NOMADS, lalu resample semuanya ke grid 1 derajat yang sama dengan
gfs_wind.py (lon 0..359, lat 90..-90). Hasil: satu file scalar-fXXX.json per jam prakiraan,
disimpan di folder yang sama dengan file angin.

Pemakaian:  python scripts/gfs_scalar.py out_dir [max_hour] [step]
Syarat: out_dir/meta.json dari gfs_wind.py (supaya siklus GFS-nya sama).
"""
import json
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from eccodes import (codes_get, codes_get_values, codes_grib_new_from_file,
                     codes_release, codes_set)

ATMOS = (
    "https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_1p00.pl"
    "?dir=%2Fgfs.{ymd}%2F{hh}%2Fatmos&file=gfs.t{hh}z.pgrb2.1p00.f{fff}"
    "&var_TMP=on&var_PRMSL=on&lev_2_m_above_ground=on&lev_mean_sea_level=on"
)
WAVE = (
    "https://nomads.ncep.noaa.gov/cgi-bin/filter_gfswave.pl"
    "?dir=%2Fgfs.{ymd}%2F{hh}%2Fwave%2Fgridded&file=gfswave.t{hh}z.global.0p25.f{fff}.grib2"
    "&var_HTSGW=on&lev_surface=on"
)
UA = {"User-Agent": "eyewall-wind-pipeline/1.0"}
# (discipline, parameterCategory, parameterNumber) -> nama
KNOWN = {(0, 0, 0): "temp", (0, 3, 1): "pres", (10, 0, 3): "wave"}


def fetch(url: str, dest: Path, tries: int = 3) -> bool:
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
            if data[:4] == b"GRIB":
                dest.write_bytes(data)
                return True
        except Exception as e:  # noqa: BLE001
            print(f"  percobaan {i + 1} gagal: {e}")
        time.sleep(3 * (i + 1))
    return False


def to_1deg(vals, lo1, la1, di, dj):
    """Resample (nearest) grid lat/lon biasa ke grid 1 derajat: lat 90..-90, lon 0..359.

    di/dj = langkah antar titik (derajat). dj BERTANDA: negatif jika baris pertama di utara
    (utara -> selatan), positif jika selatan -> utara. Diturunkan dari titik pertama dan
    terakhir di file, jadi tidak bergantung pada flag arah pemindaian.
    """
    ny, nx = vals.shape
    lats = 90 - np.arange(181)
    lons = np.arange(360)
    j = np.rint((lats - la1) / dj).astype(int)
    i = np.rint(((lons - lo1) % 360) / di).astype(int)
    if abs(di * nx - 360) < 0.5 * di:  # grid global: sambung di bujur 360
        i = i % nx
    jok = (j >= 0) & (j < ny)
    iok = (i >= 0) & (i < nx)
    out = vals[np.clip(j, 0, ny - 1)][:, np.clip(i, 0, nx - 1)].astype(float)
    out[~jok, :] = np.nan
    out[:, ~iok] = np.nan
    # tutup celah 1 baris (jahitan antar-grid, mis. lintang -15): isi dari baris atas & bawah
    for r in range(1, out.shape[0] - 1):
        gap = np.isnan(out[r]) & ~np.isnan(out[r - 1]) & ~np.isnan(out[r + 1])
        out[r, gap] = 0.5 * (out[r - 1, gap] + out[r + 1, gap])
    return out


_logged = set()


def read_fields(path: Path):
    """{'temp': °C, 'pres': hPa, 'wave': m} sebagai array (181, 360), NaN = tidak ada data."""
    out = {}
    with open(path, "rb") as f:
        while True:
            gid = codes_grib_new_from_file(f)
            if gid is None:
                break
            try:
                key = (codes_get(gid, "discipline"), codes_get(gid, "parameterCategory"),
                       codes_get(gid, "parameterNumber"))
                name = KNOWN.get(key)
                if name is None:
                    continue
                codes_set(gid, "missingValue", 1e20)
                ni, nj = codes_get(gid, "Ni"), codes_get(gid, "Nj")
                vals = codes_get_values(gid).reshape(nj, ni).astype(float)
                vals[vals >= 1e19] = np.nan
                la1 = codes_get(gid, "latitudeOfFirstGridPointInDegrees")
                la2 = codes_get(gid, "latitudeOfLastGridPointInDegrees")
                lo1 = codes_get(gid, "longitudeOfFirstGridPointInDegrees")
                lo2 = codes_get(gid, "longitudeOfLastGridPointInDegrees")
                dj = (la2 - la1) / (nj - 1)  # bertanda
                di = (((lo2 - lo1) % 360) or 360.0) / (ni - 1)
                arr = to_1deg(vals, lo1, la1, di, dj)
                if name not in _logged:  # diagnostik sekali per jenis data
                    _logged.add(name)
                    rows = np.where(np.isfinite(arr).any(axis=1))[0]
                    cover = f"{90 - rows.max()}..{90 - rows.min()}" if rows.size else "kosong"
                    print(f"    [{name}] Ni={ni} Nj={nj} lat {la1}..{la2} lon {lo1}..{lo2} "
                          f"di={di:.4f} dj={dj:.4f} -> data lintang {cover}, "
                          f"{np.isfinite(vals).mean() * 100:.0f}% titik bernilai")
                if name == "temp":
                    arr = arr - 273.15
                elif name == "pres":
                    arr = arr / 100.0
                out[name] = arr
            finally:
                codes_release(gid)
    return out


def as_list(a, nd=1):
    return [None if not np.isfinite(x) else round(float(x), nd) for x in a.ravel()]


def main():
    out_dir = Path(sys.argv[1])
    max_hour = int(sys.argv[2]) if len(sys.argv) > 2 else 120
    step = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    meta_path = out_dir / "meta.json"
    meta = json.loads(meta_path.read_text())
    ref = meta["cycle"]
    cyc = datetime.strptime(ref, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)
    ymd, hh = cyc.strftime("%Y%m%d"), cyc.strftime("%H")

    tmp = out_dir / "_tmp2"
    tmp.mkdir(exist_ok=True)
    done = 0
    for h in range(0, max_hour + 1, step):
        fff = f"{h:03d}"
        fields = {}
        a = tmp / f"a{fff}.grib2"
        if fetch(ATMOS.format(ymd=ymd, hh=hh, fff=fff), a):
            fields.update(read_fields(a))
            a.unlink()
        w = tmp / f"w{fff}.grib2"
        if fetch(WAVE.format(ymd=ymd, hh=hh, fff=fff), w):
            fields.update(read_fields(w))
            w.unlink()
        if not fields:
            print(f"f{fff}: tidak ada data, dilewati")
            continue
        payload = {"header": dict(nx=360, ny=181, lo1=0, la1=90, lo2=359, la2=-90, dx=1, dy=1,
                                  refTime=ref, forecastTime=h)}
        for k in ("temp", "pres", "wave"):
            if k in fields:
                payload[k] = as_list(fields[k])
        (out_dir / f"scalar-f{fff}.json").write_text(json.dumps(payload, separators=(",", ":")))
        done += 1
        print(f"scalar-f{fff}.json ok ({', '.join(k for k in payload if k != 'header')})")

    for p in tmp.glob("*"):
        p.unlink()
    tmp.rmdir()
    if done == 0:
        sys.exit("Tidak ada file scalar yang berhasil dibuat.")
    meta["scalarFiles"] = done
    meta_path.write_text(json.dumps(meta))


if __name__ == "__main__":
    main()