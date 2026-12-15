import type { ReactNode } from 'react';
import type { Sym } from '../game/types';

/**
 * Vektor-Icons im 4-Ton-Stil. Farben kommen aus CSS-Variablen:
 * --i0 (dunkel) … --i3 (hell). Auf hellen LCD-Kacheln normal, auf dunklem Grund invertiert (.inv).
 */
const D = 'var(--i0)';
const M = 'var(--i1)';
const L = 'var(--i2)';
const H = 'var(--i3)';
const st = { stroke: D, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const SYM: Record<Sym, ReactNode> = {
  cherry: (
    <>
      <path d="M11 20 C12 13 15 8 21 5 M21 20 C20 14 20 9 21 5" fill="none" {...st} />
      <path d="M21 5 c3 -1 6 0 7 2 c-3 1 -5 1 -7 -2z" fill={L} {...st} strokeWidth={1.5} />
      <circle cx="10" cy="22" r="6" fill={M} {...st} />
      <circle cx="21.5" cy="22.5" r="6" fill={M} {...st} />
      <circle cx="8" cy="20" r="1.6" fill={H} />
      <circle cx="19.5" cy="20.5" r="1.6" fill={H} />
    </>
  ),
  lemon: (
    <>
      <path d="M4 17 C4 10 10 6 16 6 C22 6 28 10 28 17 C28 23 22 27 16 27 C10 27 4 23 4 17z" fill={L} {...st} />
      <path d="M2.5 16.5 L5 17 M27 17 L29.5 16.5" {...st} />
      <path d="M10 12 C12 10 15 9.5 17 10" fill="none" stroke={H} strokeWidth={2} strokeLinecap="round" />
      <circle cx="20" cy="20" r="1" fill={M} />
      <circle cx="13" cy="21" r="1" fill={M} />
    </>
  ),
  bell: (
    <>
      <path d="M16 4 C10 4 8 9 8 15 L8 20 L5 24 L27 24 L24 20 L24 15 C24 9 22 4 16 4z" fill={L} {...st} />
      <path d="M12 9 C11 11 11 14 11 17" fill="none" stroke={H} strokeWidth={2} strokeLinecap="round" />
      <circle cx="16" cy="27" r="2.6" fill={M} {...st} strokeWidth={1.5} />
      <path d="M8 24 L24 24" {...st} />
    </>
  ),
  bar: (
    <>
      <rect x="3" y="9" width="26" height="14" rx="3" fill={M} {...st} />
      <rect x="5" y="11" width="22" height="2" rx="1" fill={L} opacity={0.6} />
      <text x="16" y="20.5" textAnchor="middle" fontFamily="Rubik Variable, sans-serif" fontWeight={900} fontSize="9.5" fill={H} letterSpacing="0.5">BAR</text>
    </>
  ),
  seven: (
    <>
      <path d="M7 6 L26 6 L26 10 C21 15 18 20 17 27 L11 27 C12 20 15 14 19 10.5 L7 10.5z" fill={M} {...st} />
      <path d="M9 8 L23 8" stroke={H} strokeWidth={1.6} strokeLinecap="round" />
    </>
  ),
  clover: (
    <>
      <path d="M16 17 C17 22 19 25 22 28" fill="none" {...st} />
      <circle cx="11.5" cy="11.5" r="5" fill={M} {...st} />
      <circle cx="20.5" cy="11.5" r="5" fill={M} {...st} />
      <circle cx="11.5" cy="19.5" r="5" fill={M} {...st} />
      <circle cx="20.5" cy="19.5" r="5" fill={M} {...st} />
      <circle cx="16" cy="15.5" r="2" fill={L} />
      <circle cx="10" cy="10" r="1.3" fill={H} />
    </>
  ),
  coin: (
    <>
      <circle cx="16" cy="16" r="12" fill={L} {...st} />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke={M} strokeWidth={1.6} />
      <path d="M16 10 L16 22 M13 13 L19 13 M13 19 L19 19" stroke={D} strokeWidth={2} strokeLinecap="round" />
      <path d="M8 12 C9 9.5 11 8 13 7.5" fill="none" stroke={H} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  gem: (
    <>
      <path d="M9 6 L23 6 L29 13 L16 28 L3 13z" fill={L} {...st} />
      <path d="M3 13 L29 13 M9 6 L12 13 L16 28 L20 13 L23 6 M12 13 L16 6 L20 13" fill="none" stroke={D} strokeWidth={1.3} strokeLinejoin="round" />
      <path d="M12 13 L16 28 L3 13z" fill={M} opacity={0.55} />
      <path d="M8 9 L10 7" stroke={H} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  star: (
    <>
      <path d="M16 3 L19.6 11.6 L29 12.4 L21.9 18.6 L24 27.8 L16 23 L8 27.8 L10.1 18.6 L3 12.4 L12.4 11.6z" fill={L} {...st} />
      <path d="M16 8 L18 13 M11.5 14 L14 14" stroke={H} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  wild: (
    <>
      <path d="M3 24 A13 13 0 0 1 29 24" fill="none" stroke={D} strokeWidth={4} />
      <path d="M7 24 A9 9 0 0 1 25 24" fill="none" stroke={M} strokeWidth={4} />
      <path d="M11 24 A5 5 0 0 1 21 24" fill="none" stroke={L} strokeWidth={4} />
      <path d="M24 5 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1z" fill={D} />
      <path d="M7 6 l0.7 1.6 1.6 0.7 -1.6 0.7 -0.7 1.6 -0.7 -1.6 -1.6 -0.7 1.6 -0.7z" fill={M} />
    </>
  ),
  heart: (
    <>
      <path d="M16 27 C8 21 4 16 4 11.5 C4 7.5 7 5 10.5 5 C13 5 15 6.5 16 8.5 C17 6.5 19 5 21.5 5 C25 5 28 7.5 28 11.5 C28 16 24 21 16 27z" fill={M} {...st} />
      <path d="M8.5 10 C9 8.6 10 8 11.5 8" fill="none" stroke={H} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  bomb: (
    <>
      <circle cx="14" cy="19" r="9.5" fill={D} />
      <rect x="17" y="7.5" width="6" height="5" rx="1" transform="rotate(40 20 10)" fill={M} {...st} strokeWidth={1.5} />
      <path d="M22 7 C23 4 25 3 27 4" fill="none" stroke={D} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M28 2.5 l0.8 1.8 1.8 0.8 -1.8 0.8 -0.8 1.8 -0.8 -1.8 -1.8 -0.8 1.8 -0.8z" fill={M} />
      <path d="M9 15 C10 13 12 12 13.5 12" fill="none" stroke={L} strokeWidth={2.2} strokeLinecap="round" />
    </>
  ),
  skull: (
    <>
      <path d="M16 4 C9 4 5 9 5 15 C5 19 7 21 9 22 L9 27 L23 27 L23 22 C25 21 27 19 27 15 C27 9 23 4 16 4z" fill={H} {...st} />
      <circle cx="11.5" cy="15" r="3.3" fill={D} />
      <circle cx="20.5" cy="15" r="3.3" fill={D} />
      <path d="M16 18.5 L14.5 21.5 L17.5 21.5z" fill={D} />
      <path d="M13 24 L13 27 M16 24 L16 27 M19 24 L19 27" stroke={D} strokeWidth={1.5} />
    </>
  ),
  blank: (
    <>
      <rect x="9" y="14.5" width="14" height="3" rx="1.5" fill={M} opacity={0.45} />
    </>
  ),
};

const EXTRA: Record<string, ReactNode> = {
  hourglass: (
    <>
      <path d="M8 4 L24 4 M8 28 L24 28" {...st} strokeWidth={2.5} />
      <path d="M10 4 C10 11 15 13 15 16 C15 19 10 21 10 28 L22 28 C22 21 17 19 17 16 C17 13 22 11 22 4z" fill={H} {...st} />
      <path d="M12 25.5 C13 22 15 21 16 20 C17 21 19 22 20 25.5z M13 8 L19 8 L16 12z" fill={M} />
    </>
  ),
  loupe: (
    <>
      <path d="M19 19 L27 27" stroke={D} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx="13" cy="13" r="8.5" fill={H} {...st} strokeWidth={2.5} />
      <path d="M9 11 C9.5 9 11 8 13 8" fill="none" stroke={L} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  reel: (
    <>
      <rect x="5" y="3" width="22" height="26" rx="4" fill={L} {...st} />
      <rect x="8" y="11" width="16" height="10" rx="2" fill={H} {...st} strokeWidth={1.5} />
      <path d="M8 7 L24 7 M8 25 L24 25" stroke={M} strokeWidth={2} />
      <text x="16" y="19.5" textAnchor="middle" fontFamily="Rubik Variable, sans-serif" fontWeight={900} fontSize="9" fill={D}>7</text>
    </>
  ),
  piggy: (
    <>
      <path d="M6 16 C6 10 11 7 17 7 C23 7 27 11 27 16 C27 20 25 22 23 23 L23 27 L19 27 L19 24 L14 24 L14 27 L10 27 L10 23 C7.5 21.5 6 19 6 16z" fill={L} {...st} />
      <rect x="13" y="9.5" width="6" height="2" rx="1" fill={D} />
      <circle cx="10.5" cy="15" r="1.3" fill={D} />
      <path d="M27 15 L30 14" {...st} />
    </>
  ),
  tag: (
    <>
      <path d="M4 15 L15 4 L27 4 L27 16 L16 27z" fill={L} {...st} />
      <circle cx="21.5" cy="9.5" r="2.2" fill={H} {...st} strokeWidth={1.5} />
      <text x="14.5" y="20" textAnchor="middle" fontFamily="Rubik Variable, sans-serif" fontWeight={900} fontSize="8" fill={D} transform="rotate(-45 14.5 17)">%</text>
    </>
  ),
  box: (
    <>
      <path d="M4 12 L16 7 L28 12 L28 25 L16 30 L4 25z" fill={L} {...st} />
      <path d="M4 12 L16 17 L28 12 M16 17 L16 30" fill="none" {...st} />
      <circle cx="16" cy="6" r="3.2" fill="none" stroke={D} strokeWidth={2.2} />
    </>
  ),
  magnet: (
    <>
      <path d="M6 5 L12 5 L12 16 C12 18.5 14 20 16 20 C18 20 20 18.5 20 16 L20 5 L26 5 L26 16 C26 22 21.5 27 16 27 C10.5 27 6 22 6 16z" fill={M} {...st} />
      <rect x="6" y="5" width="6" height="5" fill={H} {...st} strokeWidth={1.5} />
      <rect x="20" y="5" width="6" height="5" fill={H} {...st} strokeWidth={1.5} />
    </>
  ),
  crown: (
    <>
      <path d="M4 10 L10 16 L16 6 L22 16 L28 10 L26 25 L6 25z" fill={L} {...st} />
      <rect x="6" y="22" width="20" height="3" fill={M} />
      <circle cx="16" cy="18" r="2" fill={H} {...st} strokeWidth={1.2} />
    </>
  ),
  hole: (
    <>
      <ellipse cx="16" cy="16" rx="13" ry="13" fill={M} />
      <ellipse cx="16" cy="16" rx="9" ry="9" fill={L} opacity={0.5} />
      <path d="M16 3 C25 6 28 12 25 18 M16 29 C7 26 4 20 7 14" fill="none" stroke={H} strokeWidth={2} strokeLinecap="round" />
      <circle cx="16" cy="16" r="5.5" fill={D} />
    </>
  ),
  bag: (
    <>
      <path d="M8 12 L24 12 L27 28 L5 28z" fill={L} {...st} />
      <path d="M11 12 C11 6 21 6 21 12" fill="none" {...st} />
      <path d="M10 19 L22 19" stroke={M} strokeWidth={2} />
    </>
  ),
  gear: (
    <>
      <path d="M14 3 L18 3 L19 7 L22 8.5 L25.5 6.5 L28 9.5 L25.5 13 L26.5 16 L29 17.5 L28 21.5 L24.5 21.5 L22.5 24.5 L23.5 28 L19.5 29.5 L17.5 26.5 L14.5 26.5 L12.5 29.5 L8.5 28 L9.5 24.5 L7.5 21.5 L4 21.5 L3 17.5 L5.5 16 L6.5 13 L4 9.5 L6.5 6.5 L10 8.5 L13 7z" fill={L} {...st} strokeWidth={1.6} />
      <circle cx="16" cy="16.5" r="4.5" fill={H} {...st} />
    </>
  ),
  plan: (
    <>
      <path d="M7 4 L22 4 L26 8 L26 28 L7 28z" fill={H} {...st} />
      <path d="M22 4 L22 8 L26 8" fill={L} {...st} strokeWidth={1.5} />
      <path d="M11 12 L22 12 M11 16 L22 16 M11 20 L18 20" stroke={M} strokeWidth={2} strokeLinecap="round" />
      <path d="M17 24 l2 -2 l2 2 l-2 2z" fill={D} />
    </>
  ),
  shard: (
    <>
      <path d="M16 2 L24 12 L16 30 L8 12z" fill={L} {...st} />
      <path d="M8 12 L16 15 L24 12 M16 15 L16 30" fill="none" stroke={D} strokeWidth={1.3} />
      <path d="M12 9 L15 5.5" stroke={H} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
};

/** Ring-Grafik: Band + Fassung; Seltenheit = Anzahl Steine / Zacken. */
function ringArt(rarity: number) {
  return (
    <>
      <ellipse cx="16" cy="20" rx="10.5" ry="8.5" fill="none" stroke={D} strokeWidth={6} />
      <ellipse cx="16" cy="20" rx="10.5" ry="8.5" fill="none" stroke={rarity >= 2 ? H : L} strokeWidth={3.2} />
      <path d="M8 16 C10 13.5 13 12.5 16 12.5" fill="none" stroke={H} strokeWidth={1.4} strokeLinecap="round" opacity={0.9} />
      {rarity === 3 && <path d="M9 9 L12 4 L16 8 L20 4 L23 9z" fill={H} {...st} strokeWidth={1.5} />}
      <path d="M12 12 L16 6 L20 12 L16 15z" fill={rarity >= 1 ? M : L} {...st} strokeWidth={1.6} />
      {rarity >= 2 && (
        <>
          <circle cx="7" cy="15" r="2.2" fill={M} {...st} strokeWidth={1.2} />
          <circle cx="25" cy="15" r="2.2" fill={M} {...st} strokeWidth={1.2} />
        </>
      )}
    </>
  );
}

export function Glyph({ name, size = 32, className = "" }: { name: Sym | string; size?: number | string; className?: string }) {
  const body = (SYM as Record<string, ReactNode>)[name] ?? EXTRA[name] ?? SYM.blank;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      {body}
    </svg>
  );
}

export function RingGlyph({ rarity, size = 32, className = '' }: { rarity: number; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      {ringArt(rarity)}
    </svg>
  );
}
