import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import Chart from 'chart.js/auto';

interface Point {
  time: string;
  lat: number;
  lon: number;
  wind_kt: number | null;
  pressure_hpa: number | null;
}

const NAMES = ['Bhola', 'Tip', 'Haiyan', 'Patricia', 'Harvey', 'Seroja'];

// Skala Saffir-Simpson (knot)
const SCALE = [
  { min: 137, color: '#7B1FA2', label: 'Cat 5' },
  { min: 113, color: '#B3120F', label: 'Cat 4' },
  { min: 96, color: '#E4572E', label: 'Cat 3' },
  { min: 83, color: '#FF8A1F', label: 'Cat 2' },
  { min: 64, color: '#E0A800', label: 'Cat 1' },
  { min: 34, color: '#2E9E5B', label: 'Tropical storm' },
  { min: 0, color: '#127F96', label: 'Depression' },
];
const colorOf = (wind: number | null) => (wind === null ? '#6C757D' : SCALE.find((s) => wind >= s.min)!.color);

export default function TrackViewer() {
  const [name, setName] = useState('Tip');
  const [points, setPoints] = useState<Point[]>([]);
  const [msg, setMsg] = useState('');
  const mapEl = useRef<HTMLDivElement>(null);
  const chartEl = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setPoints([]);
    setMsg('Loading track…');
    fetch(`/api/tracks?name=${name}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Point[]) => {
        setPoints(data);
        setMsg(data.length ? '' : 'No track data for this storm.');
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setMsg('Track data is not available right now.');
      });
    return () => ctrl.abort();
  }, [name]);

  useEffect(() => {
    if (!mapEl.current || !chartEl.current || !points.length) return;

    const map = L.map(mapEl.current, { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Track: NOAA IBTrACS',
    }).addTo(map);
    const path = points.map((p) => [p.lat, p.lon] as [number, number]);
    points.forEach((p, i) => {
      if (i > 0) L.polyline([path[i - 1], path[i]], { color: colorOf(p.wind_kt), weight: 4 }).addTo(map);
      L.circleMarker(path[i], { radius: 4, color: colorOf(p.wind_kt), fillOpacity: 1 })
        .bindPopup(`<b>${p.time} UTC</b><br>Wind: ${p.wind_kt ?? '–'} kt<br>Pressure: ${p.pressure_hpa ?? '–'} hPa`)
        .addTo(map);
    });
    map.fitBounds(L.latLngBounds(path), { padding: [25, 25] });

    const chart = new Chart(chartEl.current, {
      type: 'line',
      data: {
        labels: points.map((p) => p.time.slice(5, 16)),
        datasets: [
          { label: 'Wind (kt)', data: points.map((p) => p.wind_kt), borderColor: '#B3120F', pointRadius: 1, yAxisID: 'y' },
          { label: 'Pressure (hPa)', data: points.map((p) => p.pressure_hpa), borderColor: '#127F96', pointRadius: 1, yAxisID: 'y1' },
        ],
      },
      options: {
        maintainAspectRatio: false,
        spanGaps: true,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { ticks: { maxTicksLimit: 8 }, title: { display: true, text: 'Month-day hour (UTC)' } },
          y: { title: { display: true, text: 'kt' } },
          y1: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'hPa' } },
        },
      },
    });

    return () => {
      map.remove();
      chart.destroy();
    };
  }, [points]);

  return (
    <div className="mt-5">
      <h2 className="text-center fw-bold mb-3">Storm track explorer</h2>
      <div className="d-flex flex-wrap justify-content-center gap-2 mb-3">
        {NAMES.map((n) => (
          <button key={n} type="button" className={`btn ${n === name ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setName(n)}>
            {n}
          </button>
        ))}
      </div>
      {msg && <div className="alert alert-info text-center">{msg}</div>}
      <div className={points.length ? '' : 'd-none'}>
        <div className="card shadow-sm mb-2">
          <div ref={mapEl} style={{ height: 420 }} />
        </div>
        <div className="d-flex flex-wrap justify-content-center gap-3 small mb-3">
          {[...SCALE].reverse().map((s) => (
            <span key={s.label}><span style={{ color: s.color }}>●</span> {s.label}</span>
          ))}
          <span><span style={{ color: '#6C757D' }}>●</span> No wind data</span>
        </div>
        <div className="card shadow-sm">
          <div className="card-body" style={{ height: 300 }}>
            <canvas ref={chartEl} />
          </div>
        </div>
      </div>
    </div>
  );
}