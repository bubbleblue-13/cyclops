import type { Fix, Storm } from '../types';
import { categoryOf } from './colors';

function arm(k: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const th = t * 1.75 * Math.PI + k * Math.PI;
    const r = 3.4 + t * 10.2;
    pts.push(`${(16 + r * Math.cos(th)).toFixed(2)} ${(16 + r * Math.sin(th)).toFixed(2)}`);
  }
  return 'M' + pts.join('L');
}
const A0 = arm(0);
const A1 = arm(1);

/** 28 px spiral glyph + pulsing ring + (for strong storms) a blurred glow. */
export function createMarkerEl(storm: Storm, onSelect: (id: string) => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'storm-marker';
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.innerHTML = `
    <span class="sm-glow"></span>
    <span class="sm-ring"></span>
    <svg class="sm-spiral" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <path class="sm-halo" d="${A0}"/><path class="sm-halo" d="${A1}"/>
      <path class="sm-arm" d="${A0}"/><path class="sm-arm" d="${A1}"/>
      <circle class="sm-core" cx="16" cy="16" r="4.6"/>
      <circle cx="16" cy="16" r="1.7" fill="#0B1620"/>
    </svg>
    <span class="sm-label"></span>`;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onSelect(storm.id);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(storm.id);
    }
  });
  return el;
}

export function updateMarkerEl(el: HTMLElement, storm: Storm, fix: Fix, selected: boolean): void {
  const cat = categoryOf(fix.wind);
  el.style.setProperty('--c', cat.color);
  el.classList.toggle('hi', fix.wind >= 96);
  el.classList.toggle('sel', selected);
  // Northern-hemisphere cyclones spin counter-clockwise, southern clockwise
  el.classList.toggle('rev', fix.lat > 0);
  el.setAttribute('aria-label', `${storm.name}, ${cat.label}, ${Math.round(fix.wind)} knots. Select storm.`);
  (el.querySelector('.sm-label') as HTMLElement).textContent = storm.name;
}
