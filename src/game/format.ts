const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** Compact number formatting: 999, 12.5K, 3.4M, 1.2B … 1.0e36+ beyond the named units. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '-∞';
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a < 1000) return sign + String(Math.floor(a));
  const tier = Math.floor(Math.log10(a) / 3);
  if (tier >= UNITS.length) return sign + a.toExponential(1).replace('+', '');
  const scaled = a / 10 ** (tier * 3);
  const s = scaled >= 100 ? Math.floor(scaled).toString() : (Math.floor(scaled * 10) / 10).toFixed(1).replace(/\.0$/, '');
  return `${sign}${s}${UNITS[tier]}`;
}

/** Multiplier formatting: ×1.5, ×12, ×3.4K */
export function fmtMult(n: number): string {
  if (n < 10) return `×${(Math.round(n * 100) / 100).toString()}`;
  return `×${fmt(n)}`;
}

/** Clamp to a finite, non-NaN number so huge builds never break the math. */
export function safe(n: number): number {
  if (Number.isNaN(n)) return 0;
  if (n > 1e300) return 1e300;
  if (n < -1e300) return -1e300;
  return n;
}
