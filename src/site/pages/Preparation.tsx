import { useEffect, useState } from 'react';
import { Header, Page, Band } from '../Layout';

const LV = [
  { n: 'WATCH', bg: '#FFD166', fg: '#0D2B45', sh: '#B8860B', t: 'Watch: stay informed and start preparing', a: ['Monitor official track updates.', 'Check essential household supplies.', 'Clear drainage channels and gutters around your property.'] },
  { n: 'WARNING', bg: '#FF8A1F', fg: '#0D2B45', sh: '#B8400A', t: 'Warning: protect your home and get your go-bag ready', a: ['Secure loose outdoor objects such as potted plants, signs and patio furniture.', 'Reinforce windows with storm shutters or plywood.', 'Fully charge mobile phones and power banks.', 'Prepare your emergency go-bag.'] },
  { n: 'EMERGENCY', bg: '#B3120F', fg: '#FFFFFF', sh: '#0D2B45', t: 'Emergency: protect life now', a: ['If you are in a coastal or flash-flood-prone zone, evacuate immediately to a designated safe shelter.', 'Otherwise, shelter in place inside an interior room without windows.', 'Shut off the main electricity and gas valves.'] },
];

const GROUPS: { title: string; accent: string; items: [string, string][] }[] = [
  { title: 'Supplies and medical', accent: '#FFD166', items: [['water', 'Drinking water'], ['food', 'Long-life, ready-to-eat food'], ['aid', 'First-aid kit'], ['meds', 'Personal medication']] },
  { title: 'Communication and light', accent: '#127F96', items: [['torch', 'Flashlight and spare batteries'], ['bank', 'Charged power bank'], ['radio', 'Battery or hand-crank radio']] },
  { title: 'Documents and gear', accent: '#C23E15', items: [['docs', 'Important documents in a waterproof bag'], ['cash', 'Cash in small notes'], ['rain', 'Raincoat'], ['cloth', 'Spare clothes in one waterproof container']] },
];

const KEY = 'cyclops-checklist-v1';
const TOTAL = GROUPS.reduce((n, g) => n + g.items.length, 0);

function load(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

export default function Preparation() {
  const [lv, setLv] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(done));
    } catch {
      /* private mode: progress simply is not saved */
    }
  }, [done]);

  const count = GROUPS.flatMap((g) => g.items).filter(([id]) => done[id]).length;
  const cur = LV[lv];

  return (
    <Page>
      <section className="cy-ph prep">
        <Header />
        <div className="body">
          <span className="cy-eyebrow">BEFORE · DURING · AFTER</span>
          <h1>What to do before,<br /><span className="em">during and after</span></h1>
          <p>Pick an alert level to see the actions that match it. Each level builds on the one before.</p>
        </div>
      </section>

      <Band bg="#E3F0F7" pad="24px clamp(20px,4vw,56px) 64px">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
          <div role="tablist" aria-label="Alert level" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            {LV.map((x, n) => (
              <button
                key={x.n}
                role="tab"
                className="cy-tab"
                aria-selected={n === lv}
                onClick={() => setLv(n)}
                style={n === lv ? { background: x.bg, color: x.fg } : undefined}
              >
                {x.n}
              </button>
            ))}
          </div>
          <div className="cy-lvpanel" role="tabpanel" style={{ background: cur.bg, color: cur.fg, boxShadow: `10px 10px 0 ${cur.sh}` }}>
            <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 'clamp(26px,3vw,36px)', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{cur.t}</b>
            <ul>
              {cur.a.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        </div>
      </Band>

      <Band bg="#FFF1D6">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px 32px', marginBottom: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 640 }}>
            <h2 className="cy-h2">72-hour <span className="cy-hl">survival checklist</span></h2>
            <span style={{ fontSize: 16, lineHeight: 1.6, color: '#4A3B1E' }}>Tick items as you pack them. Your progress stays on this device.</span>
          </div>
          <div role="status" style={{ fontWeight: 800, fontSize: 18, background: '#FFD166', color: '#0D2B45', border: '3px solid #0D2B45', borderRadius: 999, padding: '10px 22px', boxShadow: '4px 4px 0 #0D2B45' }}>
            {count} / {TOTAL} packed
          </div>
        </div>
        <div style={{ height: 14, borderRadius: 999, background: '#F2DDAE', overflow: 'hidden', marginBottom: 24 }} aria-hidden="true">
          <div style={{ height: 14, background: '#C23E15', width: `${Math.round((count / TOTAL) * 100)}%`, transition: 'width .2s' }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px,100%),1fr))', gap: 18 }}>
          {GROUPS.map((g) => (
            <div className="cy-check" key={g.title} style={{ boxShadow: `6px 6px 0 ${g.accent}` }}>
              <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 22, marginBottom: 6 }}>{g.title}</b>
              {g.items.map(([id, label]) => (
                <label key={id}>
                  <input type="checkbox" checked={!!done[id]} onChange={() => setDone({ ...done, [id]: !done[id] })} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </Band>

      <Band bg="#0B4F61" color="#fff">
        <div className="cy-split" style={{ alignItems: 'stretch', gap: '24px 40px' }}>
          <div style={{ background: '#0D2B45', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 30, lineHeight: 1.05, color: '#FFD166' }}>After the storm</b>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 16, lineHeight: 1.65, color: '#CFE6EC' }}>
              <li>Wait for the official “All Clear” before leaving your shelter.</li>
              <li>Watch for downed power lines, damaged buildings and fallen trees.</li>
              <li>Never drive through floodwater, and check that drinking water is safe.</li>
            </ul>
          </div>
          <div style={{ background: '#127F96', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 30, lineHeight: 1.05 }}>Mitigation</b>
            <div style={{ fontSize: 16, lineHeight: 1.65, color: '#E3F5F8' }}><b style={{ color: '#fff' }}>Structural:</b> wind-resistant building codes, seawalls, and mangrove restoration as a buffer against surge.</div>
            <div style={{ fontSize: 16, lineHeight: 1.65, color: '#E3F5F8' }}><b style={{ color: '#fff' }}>Non-structural:</b> hazard mapping, marked evacuation routes and assembly points, and regular drills.</div>
          </div>
        </div>
      </Band>

      <Band bg="#F4F8FB" pad="56px clamp(20px,4vw,56px) 64px">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 40px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 26 }}>Local emergency contacts</b>
            <span style={{ fontSize: 15, lineHeight: 1.65, color: '#3F5A70' }}>In Indonesia, use the numbers shown here (112 is not active in every region). Elsewhere, contact your national disaster agency and weather service.</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {[['112', 'Emergency call'], ['117', 'BNPB · disasters'], ['196', 'BMKG · weather']].map(([num, label]) => (
              <a key={num} href={`tel:${num}`} style={{ border: '2px solid #127F96', borderRadius: 16, padding: '12px 22px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <b style={{ fontSize: 24 }}>{num}</b>
                <span style={{ fontSize: 13 }}>{label}</span>
              </a>
            ))}
          </div>
        </div>
      </Band>
    </Page>
  );
}