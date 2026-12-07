import { useState } from 'react';
import { Header, Page, Band, WarnIcon } from '../Layout';

const FACTORS = [
  { n: '1', k: 'INTENSITY', t: 'How strong will it be?', d: 'Forecast wind speed and category when the storm reaches land.', bg: '#127F96', fg: '#FFFFFF', sub: '#E3F5F8' },
  { n: '2', k: 'LEAD TIME', t: 'How soon will it arrive?', d: 'Hours between now and the forecast closest approach to land.', bg: '#FFD166', fg: '#2A2100', sub: '#2A2100' },
  { n: '3', k: 'VULNERABILITY', t: 'Who is exposed?', d: 'Coastal population, flood and landslide exposure, and evacuation readiness.', bg: '#C23E15', fg: '#FFFFFF', sub: '#FFE9DF' },
];

const LEVELS = [
  { name: 'WATCH', fill: '#FFD166', mark: '#0D2B45', fg: '#0D2B45', desc: 'A tropical cyclone has been detected (disturbance or depression) more than 48–72 hours before it could affect land.', act: 'Stay informed.' },
  { name: 'WARNING', fill: '#FF8A1F', mark: '#0D2B45', fg: '#0D2B45', desc: 'Forecast Category 1–3 and within 24–48 hours of landfall, with a flood threat or moderate storm surge.', act: 'Get ready to act.' },
  { name: 'EMERGENCY', fill: '#B3120F', mark: '#FFFFFF', fg: '#FFFFFF', desc: 'Forecast Category 4 or higher within 12–24 hours of landfall, with catastrophic hazards such as major floods, landslides or high surge on dense coasts.', act: 'Act now. Protect life.' },
];

const INTENSITY = ['Tropical depression / storm', 'Category 1–3', 'Category 4–5'];
const LEAD = ['More than 48 h', '24–48 h', 'Less than 24 h'];
const VULN = ['Low (sparse coast)', 'Medium', 'High (dense coast, flood-prone)'];

const RESULT = {
  WATCH: { bg: '#FFD166', fg: '#0D2B45', advice: 'Monitor official track updates and check essential supplies.' },
  WARNING: { bg: '#FF8A1F', fg: '#0D2B45', advice: 'Secure your property, charge devices and prepare your go-bag.' },
  EMERGENCY: { bg: '#B3120F', fg: '#FFFFFF', advice: 'Evacuate if you are in a coastal or flood-prone zone, or shelter in an interior room.' },
} as const;

function OptionGroup({ label, items, value, onPick }: { label: string; items: string[]; value: number; onPick: (n: number) => void }) {
  return (
    <div className="cy-optgroup" role="group" aria-label={label}>
      <b>{label.toUpperCase()}</b>
      {items.map((text, n) => (
        <button key={text} className="cy-opt" aria-pressed={value === n} onClick={() => onPick(n)}>{text}</button>
      ))}
    </div>
  );
}

export default function Warning() {
  const [i, setI] = useState(1);
  const [l, setL] = useState(1);
  const [v, setV] = useState(1);
  const score = i + l + v;
  const level = score >= 5 ? 'EMERGENCY' : score >= 3 ? 'WARNING' : 'WATCH';
  const r = RESULT[level];

  return (
    <Page>
      <section className="cy-ph warn">
        <Header />
        <div className="body">
          <span className="cy-eyebrow">IMPACT-BASED FORECASTING</span>
          <h1>Alerts built on impact,<br /><span className="em">not only wind speed</span></h1>
          <p>Instead of asking only “how strong is the storm?”, CYCLOPS asks “what could it do to the people in its path?”</p>
        </div>
      </section>

      <Band bg="#E3F0F7" pad="40px clamp(20px,4vw,56px) 72px">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right', gap: 10, marginLeft: 'auto', maxWidth: 700, marginBottom: 32 }}>
          <h2 className="cy-h2">Three factors, <span style={{ color: '#E4572E' }}>added together</span></h2>
          <p className="cy-sub" style={{ color: '#3F5A70' }}>Each factor adds points. The total sets the level.</p>
        </div>
        <div className="cy-factors">
          {FACTORS.map((f) => (
            <div key={f.n} className="cy-factor" style={{ background: f.bg, color: f.fg }}>
              <span className="big">{f.n}</span>
              <span className="k">{f.k}</span>
              <b className="t">{f.t}</b>
              <span className="d" style={{ color: f.sub }}>{f.d}</span>
            </div>
          ))}
        </div>
      </Band>

      <Band bg="#FFF1D6" pad="96px clamp(20px,4vw,56px)">
        <div style={{ textAlign: 'center', margin: '0 auto 40px', maxWidth: 720 }}>
          <h2 className="cy-h2">The three levels, <span className="cy-hl">in detail</span></h2>
        </div>
        <div className="cy-levels">
          {LEVELS.map((x) => (
            <div className="cy-lv" key={x.name}>
              <div className="cy-lvhead">
                <WarnIcon fill={x.fill} mark={x.mark} />
                <h3 style={{ background: x.fill, color: x.fg }}>{x.name}</h3>
              </div>
              <div className="cy-box" style={{ fontSize: 16, lineHeight: 1.6 }}>{x.desc}</div>
              <div className="cy-box" style={{ boxShadow: `6px 6px 0 ${x.fill}` }}><b style={{ fontSize: 17 }}>{x.act}</b></div>
            </div>
          ))}
        </div>
      </Band>

      {/* SIMULATOR */}
      <Band bg="#0B4F61" color="#fff" pad="96px clamp(20px,4vw,56px)">
        <div className="cy-split" style={{ alignItems: 'stretch', gap: '40px 56px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18 }}>
            <span className="cy-eyebrow">TRY IT</span>
            <h2 className="cy-h2">Alert level <span style={{ color: '#FFD166' }}>simulator</span></h2>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: '#CFE6EC' }}>Pick the three factors and see the level. The simulator adds up all three, so it also covers cases the descriptions above do not, such as Category 4 at 30 hours.</p>
          </div>
          <div className="cy-result" role="status" style={{ background: r.bg, color: r.fg }}>
            <span className="k">RESULT · {score} OF 6 POINTS</span>
            <b>{level}</b>
            <span style={{ fontSize: 16, lineHeight: 1.6 }}>{r.advice}</span>
          </div>
        </div>
        <div style={{ marginTop: 44, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(260px,100%),1fr))', gap: '28px 32px', alignItems: 'start' }}>
          <OptionGroup label="1 · Intensity" items={INTENSITY} value={i} onPick={setI} />
          <OptionGroup label="2 · Lead time" items={LEAD} value={l} onPick={setL} />
          <OptionGroup label="3 · Vulnerability" items={VULN} value={v} onPick={setV} />
        </div>
        <p style={{ margin: '36px 0 0', fontSize: 13, lineHeight: 1.6, color: '#9DC3CF', textAlign: 'center' }}>
          Points: intensity 0–2, lead time 0–2, vulnerability 0–2. Total 0–2 Watch, 3–4 Warning, 5–6 Emergency. These thresholds are an educational model by CYCLOPS, not an official standard.
        </p>
      </Band>

      <Band bg="#0D2B45" color="#fff" pad="64px clamp(20px,4vw,56px) 72px">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 40px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 28 }}>Official warnings come from official agencies</b>
            <span style={{ fontSize: 15, lineHeight: 1.65, color: '#C9DBE8' }}>CYCLOPS levels are an awareness aid and are not an NHC “hurricane watch” or “warning”. For the full list of the world's warning centres, use the NOAA RSMC/TCWC directory.</span>
          </div>
          <a href="https://www.nhc.noaa.gov/aboutrsmc.shtml" target="_blank" rel="noopener noreferrer" className="cy-btn" style={{ background: '#FFD166', color: '#0D2B45', fontSize: 16 }}>Open the RSMC/TCWC directory ↗</a>
        </div>
      </Band>
    </Page>
  );
}