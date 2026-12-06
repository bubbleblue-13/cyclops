import type { SVGProps } from 'react';

/** Hurricane glyph used in the layer menu (the other icons come from lucide-react). */
export function HurricaneIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M12 3.2c-5.2 0-8.4 4.4-6.4 8.6M12 20.8c5.2 0 8.4-4.4 6.4-8.6" />
      <path d="M12 7.2c-2.6 0-3.8 2.3-3 4M12 16.8c2.6 0 3.8-2.3 3-4" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Calm, still illustration for the empty state: flat sea, low sun, no wind. */
export function CalmSea() {
  return (
    <svg viewBox="0 0 240 110" width="200" height="92" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14202c" />
          <stop offset="1" stopColor="#1f3446" />
        </linearGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9AA7B4" stopOpacity=".9" />
          <stop offset="1" stopColor="#9AA7B4" stopOpacity=".15" />
        </linearGradient>
      </defs>
      <rect width="240" height="62" fill="url(#sky)" rx="10" />
      <circle cx="120" cy="52" r="20" fill="url(#sun)" />
      <rect y="62" width="240" height="48" fill="#0f2231" />
      <rect x="0" y="62" width="240" height="1.2" fill="#2F4254" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${30 + i * 8} ${72 + i * 9} h${180 - i * 16}`} stroke="#2F4254" strokeWidth="1.2" strokeLinecap="round" opacity={0.9 - i * 0.18} />
      ))}
      <rect x="112" y="70" width="16" height="2" rx="1" fill="#9AA7B4" opacity=".35" />
    </svg>
  );
}
