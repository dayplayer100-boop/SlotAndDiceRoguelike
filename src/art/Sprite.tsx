import { memo } from 'react';
import { PALETTE, SPRITES, TINTS } from './sprites';

interface Props {
  name: string;
  size?: number; // rendered width in CSS px
  tint?: string | null;
  className?: string;
  title?: string;
}

const cache = new Map<string, { w: number; h: number; rects: string }>();

function build(name: string, tint: string | null) {
  const key = `${name}|${tint ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  // 'name@tint' selects a recoloured variant (enemy/hero palettes)
  const [base, nameTint] = name.split('@');
  const rows = SPRITES[base] ?? SPRITES.blank;
  // 'ring:<band light><band dark>:<gem>' recolours the generic ring sprite
  const map: Record<string, string> = tint?.startsWith('ring:')
    ? { M: tint[5], N: tint[6], X: tint[8], Z: 'W' }
    : { ...(nameTint ? TINTS[nameTint] ?? {} : {}), ...(tint ? TINTS[tint] ?? {} : {}) };
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  let rects = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      if (ch !== '.' && ch !== ' ') {
        const color = PALETTE[map[ch] ?? ch] ?? '#ff00ff';
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${color}"/>`;
      }
      x += run;
    }
  });
  const out = { w, h, rects };
  cache.set(key, out);
  return out;
}

/** Crisp pixel sprite rendered as an SVG of merged rects. */
export const Sprite = memo(function Sprite({ name, size = 32, tint = null, className = '', title }: Props) {
  const { w, h, rects } = build(name, tint);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      shapeRendering="crispEdges"
      className={`pixelated inline-block ${className}`}
      role="img"
      aria-label={title ?? name}
      dangerouslySetInnerHTML={{ __html: (title ? `<title>${title}</title>` : '') + rects }}
    />
  );
});
