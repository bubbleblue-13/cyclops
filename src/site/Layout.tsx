import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link, useRoute } from './Router';
import './site.css';

export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/tracker', label: 'TC Tracker' },
  { to: '/warning', label: 'Warning System' },
  { to: '/preparation', label: 'Preparation' },
  { to: '/histories', label: 'Histories' },
];

export function Header() {
  return (
    <header className="cy-head">
      <Link to="/" className="cy-brand">
        {/* Replace this box with <img src="/img/logo.svg" alt="" width={36} height={36} /> when you have a logo */}
        <img src="/logo.jpeg" alt="" width={36} height={36} style={{ display: 'block' }} />
        CYCLOPS
      </Link>
      <nav className="cy-nav" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to}>{n.label}</Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="cy-foot">
      <div>
        CYCLOPS is for awareness only, not for navigation or life-safety decisions. Always follow official guidance from the
        NHC, JTWC and your local authorities.
      </div>
      <div>Data: NOAA NHC · GDACS/JTWC · NOAA GFS · RainViewer · NASA GIBS · © OpenStreetMap contributors</div>
    </footer>
  );
}

/** Scrollable page shell. The tracker locks page scroll globally, so the site scrolls inside its own container. */
export function Page({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { path } = useRoute();
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [path]);
  return (
    <div className="cy-root" ref={ref}>
      {children}
      <Footer />
    </div>
  );
}

/** Section helper: coloured band with a centred max-width wrapper. */
export function Band({ bg, color, children, pad }: { bg?: string; color?: string; children: ReactNode; pad?: string }) {
  const style: CSSProperties = { background: bg, color };
  return (
    <section style={style}>
      <div className="cy-wrap" style={{ padding: pad ?? '88px clamp(20px,4vw,56px) 96px' }}>{children}</div>
    </section>
  );
}

export function SlotBox({ ratio, label, text, dark }: { ratio: string; label: string; text: string; dark?: boolean }) {
  return (
    <div className={'cy-slot' + (dark ? ' dark' : '')} style={{ aspectRatio: ratio }}>
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-8 9" />
      </svg>
      <b>{label}</b>
      <span>{text}</span>
    </div>
  );
}

export function WarnIcon({ fill, mark, size = 88 }: { fill: string; mark: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ filter: 'drop-shadow(4px 4px 0 rgba(0,0,0,.25))' }}>
      <path d="M12 2.6 22 20H2z" fill={fill} stroke={fill} strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 9v5" stroke={mark} strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="16.8" r="1.15" fill={mark} />
    </svg>
  );
}