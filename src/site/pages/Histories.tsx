import { useState } from 'react';
import { Header, Page, Band } from '../Layout';
import HistoryData from '../HistoryData';

/* Card images: put files in public/img/histories/ and add  image: '/img/histories/bhola.jpg', credit: 'NOAA'  to a storm below. */
interface Storm {
  name: string;
  year: string;
  basin: string;
  key: string;
  note: string;
  tags: string[];
  accent: string;
  accentFg: string;
  image?: string;
  credit?: string;
}

const STORMS: Storm[] = [
  { name: 'Bhola', year: '1970', basin: 'Bay of Bengal · East Pakistan (now Bangladesh) and West Bengal, India', key: '300,000–500,000 deaths', note: 'The deadliest tropical cyclone on record. Storm surge flooded the low-lying islands of the Ganges delta.', tags: ['Deadliest'], accent: '#B3120F', accentFg: '#FFFFFF', image: '/img/histories/bhola.jpg' },
  { name: 'Typhoon Tip', year: '1979', basin: 'Northwest Pacific', key: '870 hPa', note: 'Lowest sea-level pressure ever recorded in a tropical cyclone, and the largest on record, about 2,200 km across.', tags: ['Most Intense'], accent: '#127F96', accentFg: '#FFFFFF', image: '/img/histories/tip.jpg' },
  { name: 'Haiyan (Yolanda)', year: '2013', basin: 'Northwest Pacific · Philippines', key: '6,300+ deaths', note: 'Made landfall at Guiuan, Eastern Samar. JTWC estimated 1-minute winds near 315 km/h, among the strongest landfalls ever estimated.', tags: ['Deadliest', 'Most Intense'], accent: '#C23E15', accentFg: '#FFFFFF', image: '/img/histories/haiyan.jpg' },
  { name: 'Patricia', year: '2015', basin: 'Eastern Pacific · Mexico', key: '345 km/h · 872 hPa', note: 'Highest sustained winds on record (1-minute) and the strongest cyclone in the Western Hemisphere. It weakened before landfall and caused relatively limited damage.', tags: ['Most Intense'], accent: '#FFD166', accentFg: '#0D2B45', image: '/img/histories/patricia.jpg' },
  { name: 'Harvey', year: '2017', basin: 'North Atlantic · Texas, USA', key: '1,539 mm rainfall', note: 'Slowed to a crawl over Texas and became the wettest tropical cyclone on record in the United States, with catastrophic flooding.', tags: ['Extreme Rainfall'], accent: '#0B4F61', accentFg: '#FFFFFF', image: '/img/histories/harvey.jpg' },
  { name: 'Seroja', year: '2021', basin: 'Timor Sea · Nusa Tenggara, Indonesia', key: '167+ deaths in Indonesia', note: 'A rare strong system near Indonesia. Flash floods and landslides hit East and West Nusa Tenggara.', tags: ['Extreme Rainfall', 'Indonesia / Regional'], accent: '#FF8A1F', accentFg: '#0D2B45', image: '/img/histories/seroja.jpg' },
];

const FILTERS = ['All', 'Deadliest', 'Most Intense', 'Extreme Rainfall', 'Indonesia / Regional'];

const KPIS = [
  { k: 'DEADLIEST', v: '300–500k', s: 'Bhola, 1970', bg: '#B3120F', fg: '#FFFFFF' },
  { k: 'LOWEST PRESSURE', v: '870 hPa', s: 'Typhoon Tip, 1979', bg: '#127F96', fg: '#FFFFFF' },
  { k: 'STRONGEST WINDS', v: '345 km/h', s: 'Patricia, 2015 (1-minute)', bg: '#FFD166', fg: '#0D2B45' },
  { k: 'PEAK RAINFALL', v: '1,539 mm', s: 'Harvey, 2017 (Texas)', bg: '#C23E15', fg: '#FFFFFF' },
];

export default function Histories() {
  const [f, setF] = useState('All');
  const shown = STORMS.filter((s) => f === 'All' || s.tags.includes(f));

  return (
    <Page>
      <section className="cy-hist">
        <Header />
        <div className="body">
          <span className="cy-eyebrow">RECORDS · LOSSES · LESSONS</span>
          <h1>Six cyclones that<br /><span className="em">changed how we prepare</span></h1>
          <p>Records of strength, size and loss of life, and what each storm teaches about risk.</p>
        </div>
      </section>

      <Band bg="#E3F0F7" pad="24px clamp(20px,4vw,56px) 56px">
        <div className="cy-kpis">
          {KPIS.map((x) => (
            <div key={x.k} className="cy-kpi" style={{ background: x.bg, color: x.fg }}>
              <span className="k">{x.k}</span>
              <b>{x.v}</b>
              <span style={{ fontSize: 14 }}>{x.s}</span>
            </div>
          ))}
        </div>
      </Band>

      <Band bg="#FFF1D6" pad="80px clamp(20px,4vw,56px) 96px">
        <div style={{ textAlign: 'center', margin: '0 auto 28px', maxWidth: 720 }}>
          <h2 className="cy-h2">Browse the <span className="cy-hl">record books</span></h2>
        </div>
        <div role="group" aria-label="Filter by impact" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 32 }}>
          {FILTERS.map((n) => (
            <button key={n} className="cy-filter" aria-pressed={n === f} onClick={() => setF(n)}>{n}</button>
          ))}
        </div>
        <div className="cy-cards">
          {shown.map((s) => (
            <article className="cy-card" key={s.name} style={{ boxShadow: `6px 6px 0 ${s.accent}` }}>
              {s.image ? (
                <img src={s.image} alt={`${s.name}, ${s.year}`} style={{ width: '100%', height: 150, objectFit: 'cover', borderBottom: '3px solid #0D2B45', display: 'block' }} />
              ) : (
                <div className="img">
                  <b>IMAGE SLOT · track or satellite</b>
                  <span>Best-track map or satellite image (NOAA / NASA). Credit goes here.</span>
                </div>
              )}
              <div className="txt">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 26, lineHeight: 1.05 }}>{s.name}</b>
                  <span style={{ fontWeight: 800, fontSize: 15, background: s.accent, color: s.accentFg, padding: '2px 10px', borderRadius: 8 }}>{s.year}</span>
                </div>
                <span style={{ fontSize: 13, color: '#3F5A70' }}>{s.basin}</span>
                <b style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: 24, color: '#B3120F', lineHeight: 1.1 }}>{s.key}</b>
                <span style={{ fontSize: 15, lineHeight: 1.6, color: '#2B3E50', flex: 1 }}>{s.note}</span>
                {s.credit && <span style={{ fontSize: 12, color: '#3F5A70' }}>Image: {s.credit}</span>}
                <span style={{ fontSize: 12, letterSpacing: '0.06em', fontWeight: 700, color: '#3F5A70' }}>{s.tags.join(' · ').toUpperCase()}</span>
              </div>
            </article>
          ))}
        </div>
        <p style={{ marginTop: 32, textAlign: 'center', fontSize: 13, lineHeight: 1.6, color: '#4A3B1E' }}>
          Figures from NOAA NHC and NWS reports, JTWC and national agencies. Wind speeds are 1-minute sustained unless noted; agencies differ in how they average wind.
        </p>
      </Band>

      <HistoryData />
      <Band bg="#0D2B45" color="#fff" pad="88px clamp(20px,4vw,56px) 96px">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 22 }}>
          <span className="cy-eyebrow">KEY INSIGHT</span>
          <h2 className="cy-h2" style={{ maxWidth: 860, fontSize: 'clamp(30px,3.6vw,48px)', lineHeight: 1.1 }}>
            Danger is where three things meet: <span style={{ color: '#FFD166' }}>storm energy</span>, people in the way, and how ready they are.
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
            <span style={{ background: '#127F96', padding: '12px 20px', borderRadius: 999 }}>Physical energy</span>
            <span aria-hidden="true">×</span>
            <span style={{ background: '#FFD166', color: '#0D2B45', padding: '12px 20px', borderRadius: 999 }}>Exposure</span>
            <span aria-hidden="true">×</span>
            <span style={{ background: '#C23E15', padding: '12px 20px', borderRadius: 999 }}>Vulnerability</span>
            <span aria-hidden="true">=</span>
            <span style={{ background: '#B3120F', padding: '12px 20px', borderRadius: 999 }}>EMERGENCY</span>
          </div>
          <p style={{ fontSize: 17, lineHeight: 1.7, color: '#C9DBE8', maxWidth: 820 }}>
            Patricia (2015) had the highest sustained winds ever recorded, yet it weakened before landfall on a sparsely populated coast and caused relatively limited damage. Bhola (1970), far weaker in wind terms, struck the low-lying, crowded Ganges delta and killed hundreds of thousands. That is why CYCLOPS combines intensity, lead time and vulnerability.
          </p>
        </div>
      </Band>
    </Page>
  );
}
