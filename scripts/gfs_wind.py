#!/usr/bin/env python3
"""
Unduh angin 10 m (UGRD/VGRD) GFS 1 derajat dari NOMADS dan ubah menjadi JSON
berformat grib2json, satu file per jam prakiraan: wind-f000.json, wind-f003.json, ...

Pemakaian:  python scripts/gfs_wind.py out_dir [max_hour]
"""
import json
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from eccodes import (codes_get, codes_get_values, codes_grib_new_from_file,
                     codes_release)

NOMADS = (
    "https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_1p00.pl"
    "?dir=%2Fgfs.{ymd}%2F{hh}%2Fatmos&file=gfs.t{hh}z.pgrb2.1p00.f{fff}"
    "&var_UGRD=on&var_VGRD=on&lev_10_m_above_ground=on"
)
UA = {"User-Agent": "eyewall-wind-pipeline/1.0"}


def fetch(url: str, dest: Path, tries: int = 3) -> bool:
    """Unduh url ke dest. True jika isinya benar-benar GRIB (NOMADS kadang
    membalas 200 dengan halaman error HTML)."""
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if data[:4] == b"GRIB":
                dest.write_bytes(data)
                return True
        except Exception as e:  # noqa: BLE001
            print(f"  percobaan {i + 1} gagal: {e}")
        time.sleep(3 * (i + 1))
    return False


def pick_cycle(tmp: Path) -> tuple[datetime, Path]:
    """Cari siklus GFS terbaru yang f000-nya sudah tersedia."""
    now = datetime.now(timezone.utc) - timedelta(hours=3)
    base = now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for k in range(5):
        cyc = base - timedelta(hours=6 * k)
        dest = tmp / "f000.grib2"
        url = NOMADS.format(ymd=cyc.strftime("%Y%m%d"), hh=cyc.strftime("%H"), fff="000")
        print(f"Cek siklus {cyc:%Y-%m-%d %H}Z")
        if fetch(url, dest, tries=1):
            return cyc, dest
    sys.exit("Tidak ada siklus GFS yang tersedia di NOMADS.")


def read_uv(path: Path):
    """Baca UGRD/VGRD dari file GRIB, kembalikan dict {'u': (hdr, data), 'v': ...}."""
    out = {}
    with open(path, "rb") as f:
        while True:
            gid = codes_grib_new_from_file(f)
            if gid is None:
                break
            try:
                cat = codes_get(gid, "parameterCategory")
                num = codes_get(gid, "parameterNumber")
                if cat != 2 or num not in (2, 3):
                    continue
                ni, nj = codes_get(gid, "Ni"), codes_get(gid, "Nj")
                vals = codes_get_values(gid).reshape(nj, ni)
                if codes_get(gid, "jScansPositively"):  # pastikan utara -> selatan
                    vals = vals[::-1]
                la1 = codes_get(gid, "latitudeOfFirstGridPointInDegrees")
                la2 = codes_get(gid, "latitudeOfLastGridPointInDegrees")
                lo1 = codes_get(gid, "longitudeOfFirstGridPointInDegrees")
                lo2 = codes_get(gid, "longitudeOfLastGridPointInDegrees")
                if codes_get(gid, "jScansPositively"):
                    la1, la2 = la2, la1
                hdr = dict(
                    nx=ni, ny=nj, lo1=lo1, la1=max(la1, la2), lo2=lo2,
                    la2=min(la1, la2),
                    dx=codes_get(gid, "iDirectionIncrementInDegrees"),
                    dy=codes_get(gid, "jDirectionIncrementInDegrees"),
                    parameterCategory=2, parameterNumber=num,
                    parameterNumberName="U-component_of_wind" if num == 2 else "V-component_of_wind",
                    parameterUnit="m.s-1", scanMode=0, numberPoints=ni * nj,
                )
                out["u" if num == 2 else "v"] = (hdr, np.round(vals, 2))
            finally:
                codes_release(gid)
    if set(out) != {"u", "v"}:
        raise RuntimeError(f"UGRD/VGRD tidak lengkap di {path}")
    return out


def main():
    out_dir = Path(sys.argv[1])
    max_hour = int(sys.argv[2]) if len(sys.argv) > 2 else 120
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = out_dir / "_tmp"
    tmp.mkdir(exist_ok=True)

    cyc, first = pick_cycle(tmp)
    ref = cyc.strftime("%Y-%m-%dT%H:00:00.000Z")
    done = 0
    for h in range(0, max_hour + 1, 3):
        fff = f"{h:03d}"
        src = first if h == 0 else tmp / f"f{fff}.grib2"
        if h > 0:
            url = NOMADS.format(ymd=cyc.strftime("%Y%m%d"), hh=cyc.strftime("%H"), fff=fff)
            if not fetch(url, src):
                print(f"f{fff} gagal diunduh, dilewati")
                continue
        uv = read_uv(src)
        payload = []
        for key in ("u", "v"):
            hdr, arr = uv[key]
            hdr.update(refTime=ref, forecastTime=h)
            payload.append({"header": hdr, "data": arr.flatten().tolist()})
        (out_dir / f"wind-f{fff}.json").write_text(json.dumps(payload, separators=(",", ":")))
        src.unlink()
        done += 1
        print(f"wind-f{fff}.json ok")

    if done == 0:
        sys.exit("Tidak ada file yang berhasil dibuat.")
    (out_dir / "meta.json").write_text(json.dumps(
        {"cycle": ref, "files": done, "updated": datetime.now(timezone.utc).isoformat()}))
    for p in tmp.glob("*"):
        p.unlink()
    tmp.rmdir()


if __name__ == "__main__":
    main()
