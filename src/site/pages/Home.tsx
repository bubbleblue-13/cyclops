import { Link } from '../Router';
import { Band, Header, Page, WarnIcon } from '../Layout';
import ActiveStormBanner from '../ActiveStormBanner';

/* Put these three images in  public/img/  (names must match):
   tracker-screenshot.jpeg · layer-temperature.jpg · layer-pressure.jpg */
const PINS = [
  { n: 1, x: 69.1, y: 22, t: 'Position and intensity', d: 'Where the storm is now, with wind and pressure.' },
  { n: 2, x: 57.8, y: 41.4, t: 'Forecast track', d: 'Dashed line: where the agency expects it to go.' },
  { n: 3, x: 43.2, y: 62.4, t: 'Cone of uncertainty', d: 'The centre can end up anywhere in this area.' },
  { n: 4, x: 12.5, y: 23.5, t: 'Category', d: 'Using the scale of the agency for that ocean.' },
  { n: 5, x: 95.2, y: 17, t: 'Layers', d: 'Wind, radar, waves, temperature and pressure.' },
];

const ANATOMY = [
  { t: 'The eye', d: 'Calm and often clear, but surrounded by the storm.' },
  { t: 'The eyewall', d: 'The strongest winds and heaviest rain are found here.' },
  { t: 'Rainbands', d: 'Spiral arms of storms that can flood places far from the centre.' },
  { t: 'Storm surge', d: 'Wind piles ocean water onto the coast. It is often the deadliest part.' },
];

const LEVELS = [
  { name: 'WATCH', fill: '#FFD166', mark: '#0D2B45', fg: '#0D2B45', desc: 'A cyclone has formed. Land is more than 48 hours away.', act: 'Stay informed.' },
  { name: 'WARNING', fill: '#FF8A1F', mark: '#0D2B45', fg: '#0D2B45', desc: 'Category 1–3, within 24–48 hours of landfall.', act: 'Get ready to act.' },
  { name: 'EMERGENCY', fill: '#B3120F', mark: '#FFFFFF', fg: '#FFFFFF', desc: 'Category 4 or higher, within 12–24 hours of landfall.', act: 'Act now. Protect life.' },
];

const EXPLORE = [
  { to: '/tracker', t: 'TC Tracker', d: 'Live map of active storms and their forecast tracks.', bg: '#127F96', fg: '#FFFFFF' },
  { to: '/warning', t: 'TC Warning System', d: 'How Watch, Warning and Emergency are decided.', bg: '#FFD166', fg: '#0D2B45' },
  { to: '/preparation', t: 'Preparation', d: 'Actions by level and a 72-hour survival checklist.', bg: '#C23E15', fg: '#FFFFFF' },
  { to: '/histories', t: 'Most Dangerous TC Histories', d: 'The deadliest and strongest storms on record.', bg: '#E3F0F7', fg: '#0D2B45' },
];

export default function Home() {
  return (
    <Page>
      {/* HERO */}
      <section className="cy-hero">
        <Header />
        <ActiveStormBanner />
        <div className="cy-herobody">
          <span className="cy-eyebrow">REAL-TIME TROPICAL CYCLONE TRACKER</span>
          <h1 className="cy-h1">
            See where every cyclone is heading.
            <br />
            <span className="cy-chip">Get ready before it lands.</span>
          </h1>
          <p className="cy-lead">Live positions, forecast tracks and one clear alert level for each storm, with plain advice for what to do next.</p>
          <div className="cy-btns">
            <Link to="/tracker" className="cy-btn">Open the live tracker →</Link>
            <Link to="/warning" className="cy-btn ghost">How alerts work</Link>
          </div>
        </div>
      </section>

      {/* SCREENSHOT + CALLOUTS */}
      <section style={{ position: 'relative', zIndex: 2, marginTop: -170 }}>
        <div className="cy-wrap">
          <div className="cy-shot">
            <img src="/img/tracker-screenshot.jpeg" alt="The CYCLOPS tracker showing a cyclone with its forecast track, cone and wind layer" />
            {PINS.map((p) => (
              <span key={p.n} className="cy-pin" style={{ left: p.x + '%', top: p.y + '%' }}>{p.n}</span>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <span className="cy-credit">Map: CYCLOPS tracker · Data: NOAA NHC, GDACS/JTWC, NOAA GFS</span>
          </div>
          <div className="cy-legend">
            {PINS.map((p) => (
              <div key={p.n}>
                <span className="n">{p.n}</span>
                <b>{p.t}</b>
                <span className="d">{p.d}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BENTO */}
      <Band bg="#E3F0F7">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right', gap: 10, marginLeft: 'auto', maxWidth: 700, marginBottom: 32 }}>
          <h2 className="cy-h2">Read the whole atmosphere, <span style={{ color: '#E4572E' }}>not just the storm</span></h2>
          <p className="cy-sub" style={{ color: '#3F5A70' }}>Switch layers to see what is driving a cyclone, from ocean heat to the pressure pattern around it.</p>
        </div>
        <div className="cy-bento">
          <div className="cy-wide">
            <img src="/img/layer-temperature.jpg" alt="Global air temperature layer" />
            <div className="cy-cap"><b>Air temperature</b><div>Warm oceans and moist air feed a storm.</div></div>
            <span className="cy-data">Data: NOAA GFS</span>
          </div>
          <div className="cy-tile" style={{ background: '#127F96', color: '#fff' }}>
            <b>Wind, radar and waves</b>
            <span style={{ color: '#E3F5F8' }}>Moving wind particles, live rain radar and wave height, in the same map.</span>
          </div>
          <div className="cy-tile" style={{ background: '#FFD166', color: '#2A2100' }}>
            <b>Category by agency</b>
            <span>Saffir-Simpson, JMA, IMD or Australian: each ocean uses its own scale, and CYCLOPS follows it.</span>
          </div>
          <div className="cy-wide">
            <img src="/img/layer-pressure.jpg" alt="Global sea-level pressure layer" />
            <div className="cy-cap"><b>Sea-level pressure</b><div>Cyclones show up as deep lows.</div></div>
            <span className="cy-data">Data: NOAA GFS</span>
          </div>
        </div>
      </Band>

      {/* ANATOMY */}
      <Band bg="#0B4F61" color="#fff" pad="96px clamp(20px,4vw,56px)">
        <div className="cy-split">
          {/* Replace SlotBox with <img src="/img/cyclone-anatomy.jpg" alt="..." style={{ width: '100%', borderRadius: 22 }} /> and add the credit line */}
          <figure style={{ margin: 0 }}>
  <img
    src="/img/cyclone-anatomy.jpg"
    alt="Cross-section of a tropical cyclone showing the eye, eyewall and rainbands"
    style={{ display: 'block', width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 22, border: '4px solid #FFD166' }}
  />
  <figcaption style={{ marginTop: 10, fontSize: 13, color: '#CFE6EC' }}>
    Image: NOAA
  </figcaption>
</figure>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingLeft: 'clamp(0px,3vw,40px)' }}>
            <h2 className="cy-h2">Inside a <span style={{ color: '#FFD166' }}>tropical cyclone</span></h2>
            <p className="cy-sub" style={{ color: '#CFE6EC' }}>A cyclone is a heat engine. Warm, moist air spirals in over the sea, climbs a ring of towering clouds around a calm eye, and flows out at the top.</p>
            {ANATOMY.map((a, i) => (
              <div className="cy-step" key={a.t}>
                <span className="n">{i + 1}</span>
                <div><b>{a.t}</b><div>{a.d}</div></div>
              </div>
            ))}
          </div>
        </div>
      </Band>

      {/* LEVELS */}
      <Band bg="#FFF1D6">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10, margin: '0 auto 40px', maxWidth: 720 }}>
          <h2 className="cy-h2">Three levels. <span className="cy-hl">One simple scale.</span></h2>
          <p className="cy-sub" style={{ color: '#4A3B1E' }}>Each alert combines how strong the storm will be, how soon it arrives and how exposed the area is.</p>
        </div>
        <div className="cy-levels">
          {LEVELS.map((l) => (
            <div className="cy-lv" key={l.name}>
              <div className="cy-lvhead">
                <WarnIcon fill={l.fill} mark={l.mark} />
                <h3 style={{ background: l.fill, color: l.fg }}>{l.name}</h3>
              </div>
              <div className="cy-box" style={{ fontSize: 16, lineHeight: 1.6 }}>{l.desc}</div>
              <div className="cy-box" style={{ boxShadow: `6px 6px 0 ${l.fill}` }}><b style={{ fontSize: 17 }}>{l.act}</b></div>
            </div>
          ))}
        </div>
        <div style={{ textAlign: 'center', marginTop: 48 }}>
          <Link to="/warning" style={{ fontWeight: 700, fontSize: 17, minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'underline' }}>See how levels are decided →</Link>
        </div>
      </Band>

      {/* EXPLORE */}
      <Band bg="#0D2B45" color="#fff" pad="88px clamp(20px,4vw,56px) 96px">
        <div className="cy-explore">
          <span className="cy-big">Explore.</span>
          <p className="cy-sub" style={{ color: '#C9DBE8', maxWidth: 380, textAlign: 'right' }}>Four ways into CYCLOPS, from live tracking to lessons from the worst storms on record.</p>
        </div>
        <div className="cy-tiles">
          {EXPLORE.map((e) => (
            <Link key={e.to} to={e.to} className="cy-link" style={{ background: e.bg, color: e.fg }}>
              <b className="t">{e.t}</b>
              <span>{e.d}</span>
              <b>Open →</b>
            </Link>
          ))}
        </div>
      </Band>

      {/* NAMES + VIDEO */}
      <Band bg="#F4F8FB">
        <div className="cy-split" style={{ gap: '36px 56px' }}>
          {/* Replace SlotBox with the YouTube iframe: <iframe src="https://www.youtube.com/embed/VIDEO_ID" title="..." allowFullScreen style={{ width:'100%', aspectRatio:'16/9', border:0, borderRadius:22 }} /> */}
          <iframe
  src="https://www.youtube-nocookie.com/embed/UKL9NIxLIIE"
  title="Formation Of A Tropical Cyclone"
  allow="accelerometer; encrypted-media; picture-in-picture"
  allowFullScreen
  loading="lazy"
  style={{ display: 'block', width: '100%', aspectRatio: '16/9', border: 0, borderRadius: 22 }}
/>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'flex-end', textAlign: 'right' }}>
            <h2 className="cy-h2">One storm, <span style={{ color: '#E4572E' }}>three names</span></h2>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: '#3F5A70', maxWidth: 440 }}>The same kind of storm is named by where it forms, and each region has its own forecasting agency.</p>
            <div className="cy-names">
              <div className="cy-name" style={{ background: '#127F96', color: '#fff' }}><span>North Atlantic · Northeast Pacific</span><b style={{ background: '#FFD166', color: '#0D2B45' }}>Hurricane</b></div>
              <div className="cy-name" style={{ background: '#FFD166', color: '#0D2B45' }}><span>Northwest Pacific</span><b style={{ background: '#0D2B45', color: '#FFD166' }}>Typhoon</b></div>
              <div className="cy-name" style={{ background: '#C23E15', color: '#fff' }}><span>Indian Ocean · South Pacific · Australia</span><b style={{ background: '#fff', color: '#C23E15' }}>Cyclone</b></div>
            </div>
          </div>
        </div>
      </Band>
    </Page>
  );
}