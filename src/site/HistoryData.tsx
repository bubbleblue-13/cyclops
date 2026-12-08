import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import Chart from 'chart.js/auto';
import bootstrapCss from 'bootstrap/dist/css/bootstrap.min.css?inline';
import leafletCss from 'leaflet/dist/leaflet.css?inline';
import TrackViewer from './TrackViewer';

interface Row {
  name: string;
  year: number;
  lat: number;
  lon: number;
  pressure_hpa: number;
}

function Content() {
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState('Loading data…');
  const mapEl = useRef<HTMLDivElement>(null);
  const chartEl = useRef<HTMLCanvasElement>(null);

  // 1. Ambil data dari API (Node.js -> PostgreSQL)
  useEffect(() => {
    fetch('/api/histories')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Row[]) => {
        setRows(data);
        setMsg('');
      })
      .catch(() => setMsg('Database data is not available right now.'));
  }, []);

  // 2. Peta Leaflet
  useEffect(() => {
    if (!mapEl.current || !rows.length) return;
    const map = L.map(mapEl.current, { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    rows.forEach((s) => {
      L.circleMarker([s.lat, s.lon], { radius: 8, color: '#B3120F', fillOpacity: 0.8 })
        .bindPopup(`<b>${s.name}</b> (${s.year})<br>${s.pressure_hpa} hPa`)
        .addTo(map);
    });
    map.fitBounds(L.latLngBounds(rows.map((s) => [s.lat, s.lon] as [number, number])), { padding: [20, 20] });
    return () => {
      map.remove();
    };
  }, [rows]);

  // 3. Grafik Chart.js
  useEffect(() => {
    if (!chartEl.current || !rows.length) return;
    const chart = new Chart(chartEl.current, {
      type: 'bar',
      data: {
        labels: rows.map((s) => s.name),
        datasets: [{ label: 'Pressure drop below 1010 hPa', data: rows.map((s) => 1010 - s.pressure_hpa), backgroundColor: '#127F96' }],
      },
      options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: 'hPa' } } } },
    });
    return () => chart.destroy();
  }, [rows]);

  // 4. Tampilan Bootstrap
  return (
    <div className="container py-5" data-bs-theme="light">
      <h2 className="text-center fw-bold mb-4">Storm data: map and intensity</h2>
      {msg && <div className="alert alert-info text-center">{msg}</div>}
      {rows.length > 0 && (
        <>
          <div className="row g-4">
            <div className="col-lg-7">
              <div className="card shadow-sm">
                <div className="card-header fw-semibold">Approximate locations</div>
                <div ref={mapEl} style={{ height: 360 }} />
              </div>
            </div>
            <div className="col-lg-5">
              <div className="card shadow-sm">
                <div className="card-header fw-semibold">Intensity (taller = stronger)</div>
                <div className="card-body" style={{ height: 360 }}>
                  <canvas ref={chartEl} />
                </div>
              </div>
            </div>
          </div>
          <div className="table-responsive mt-4">
            <table className="table table-striped table-bordered align-middle">
              <thead className="table-dark">
                <tr><th>Cyclone</th><th>Year</th><th>Minimum pressure (hPa)</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.name}><td>{s.name}</td><td>{s.year}</td><td>{s.pressure_hpa}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-secondary small text-center">Pressure values are agency estimates and methods differ between agencies.</p>
        </>
      )}
      <TrackViewer />
    </div>
  );
}

/** Shadow DOM menjaga CSS Bootstrap tidak bentrok dengan Tailwind dan site.css. */
export default function HistoryData() {
  const host = useRef<HTMLElement>(null);
  const [root, setRoot] = useState<ShadowRoot | null>(null);

  useEffect(() => {
    const el = host.current!;
    setRoot(el.shadowRoot ?? el.attachShadow({ mode: 'open' }));
  }, []);

  return (
    <section ref={host} style={{ display: 'block', background: '#F4F8FB', color: '#0D2B45' }}>
      {root &&
        createPortal(
          <>
            <style>{bootstrapCss + leafletCss}</style>
            <Content />
          </>,
          root,
        )}
    </section>
  );
}