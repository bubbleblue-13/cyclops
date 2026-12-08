// Mengambil jalur 6 badai dari IBTrACS (NOAA) lalu menulis tracks.sql
import { writeFileSync } from 'node:fs';

const BASE = 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/';

const STORMS = [
  { name: 'Bhola', basin: 'NI', season: '1970' }, // tidak bernama di IBTrACS
  { name: 'Tip', basin: 'WP', season: '1979' },
  { name: 'Haiyan', basin: 'WP', season: '2013' },
  { name: 'Patricia', basin: 'EP', season: '2015' },
  { name: 'Harvey', basin: 'NA', season: '2017' },
  { name: 'Seroja', basin: 'SI', season: '2021' },
];

const num = (...values) => {
  for (const v of values) if (v && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return null;
};

const files = {};
async function load(basin) {
  if (!files[basin]) {
    console.log(`Mengunduh basin ${basin}...`);
    const res = await fetch(`${BASE}ibtracs.${basin}.list.v04r01.csv`);
    if (!res.ok) throw new Error(`Gagal mengunduh ${basin}: HTTP ${res.status}`);
    const lines = (await res.text()).split(/\r?\n/);
    const head = lines[0].split(',');
    // baris ke-2 berisi satuan, jadi dilewati
    files[basin] = lines.slice(2).filter(Boolean).map((line) => {
      const cells = line.split(',');
      return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']));
    });
  }
  return files[basin];
}

const values = [];
for (const storm of STORMS) {
  const rows = (await load(storm.basin)).filter((r) => r.SEASON === storm.season);
  let match;
  if (storm.name === 'Bhola') {
    const hit = rows.find((r) => r.ISO_TIME.startsWith('1970-11-12') && +r.LAT > 16 && +r.LON > 86 && +r.LON < 94);
    match = hit ? rows.filter((r) => r.SID === hit.SID) : [];
  } else {
    match = rows.filter((r) => r.NAME.split(':').includes(storm.name.toUpperCase()));
  }
  console.log(`${storm.name}: ${match.length} titik`);
  for (const r of match) {
    const wind = num(r.USA_WIND, r.WMO_WIND);
    const pres = num(r.WMO_PRES, r.USA_PRES);
    values.push(`('${r.SID}', '${storm.name}', ${storm.season}, '${r.ISO_TIME}', ${+r.LAT}, ${+r.LON}, ${wind ?? 'NULL'}, ${pres ?? 'NULL'})`);
  }
}

if (!values.length) throw new Error('Tidak ada data yang cocok');

writeFileSync('tracks.sql', `CREATE TABLE IF NOT EXISTS tracks (
  sid          TEXT      NOT NULL,
  name         TEXT      NOT NULL,
  season       INT       NOT NULL,
  obs_time     TIMESTAMP NOT NULL,
  lat          REAL      NOT NULL,
  lon          REAL      NOT NULL,
  wind_kt      INT,
  pressure_hpa INT,
  PRIMARY KEY (sid, obs_time)
);

INSERT INTO tracks VALUES
${values.join(',\n')}
ON CONFLICT (sid, obs_time) DO NOTHING;

SELECT name, COUNT(*) AS points FROM tracks GROUP BY name ORDER BY name;
`);
console.log(`Selesai: tracks.sql (${values.length} titik)`);