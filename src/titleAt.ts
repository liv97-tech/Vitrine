/*
 * Where the name of the game stands on its cover, so that a tile which shows only part of the cover can keep it in view. The game's own logo
 * is looked for on the cover, by its outlines, in many sizes. Plain numbers in, plain numbers out: nothing of Steam in here.
 */
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export interface Found { top: number; bottom: number; sure: number } // parts of the cover's height; how alike, 0 to 1

/** How strongly neighbours differ, the same for dark and bright places. */
function outlines(p: Pixels): Float32Array {
  const { width: w, height: h, data: d } = p, g = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) { const a = d[i * 4 + 3] / 255; g[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) * a; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, sx = g[i + 1] - g[i - 1], sy = g[i + w] - g[i - w];
    out[i] = Math.sqrt(Math.min(160, Math.hypot(sx, sy)));
  }
  return out;
}
/** Sums over any rectangle at once. */
function sums(v: Float32Array, w: number, h: number, f: (x: number) => number): Float64Array {
  const s = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += f(v[y * w + x]); s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row; } }
  return s;
}

/** `logo(width)` draws the logo that wide. */
export function titleAt(cover: Pixels, logo: (width: number) => Pixels | null): Found | null {
  const { width: w, height: h } = cover, e = outlines(cover), one = sums(e, w, h, (x) => x), two = sums(e, w, h, (x) => x * x);
  const area = (s: Float64Array, x: number, y: number, a: number, b: number) => s[(y + b) * (w + 1) + x + a] - s[y * (w + 1) + x + a] - s[(y + b) * (w + 1) + x] + s[y * (w + 1) + x];
  let best: Found | null = null;
  for (let wide = Math.round(w * 0.4); wide <= w - 2; wide = Math.ceil(wide * 1.06)) {
    const l = logo(wide);
    if (!l || l.height > h * 0.62 || l.height < 5) continue;
    const t = outlines(l), n = t.length; let mean = 0;
    for (const x of t) mean += x / n;
    // Only the strong points of the logo are compared, which is quicker.
    let power = 0; const at: number[] = [], much: number[] = [];
    for (let i = 0; i < n; i++) { const v = t[i] - mean; power += v * v; }
    for (let i = 0; i < n; i++) if (t[i] > 0) { at.push(i); much.push(t[i]); }
    const try1 = (x: number, y: number) => {
      const s = area(one, x, y, wide, l.height), spread = area(two, x, y, wide, l.height) - (s * s) / n;
      if (spread <= 0 || power <= 0) return;
      let c = 0;
      for (let k = 0; k < at.length; k++) { const i = at[k]; c += much[k] * e[(y + ((i / wide) | 0)) * w + x + (i % wide)]; }
      const sure = (c - mean * s) / Math.sqrt(spread * power);
      if (!best || sure > best.sure) best = { top: y / h, bottom: (y + l.height) / h, sure };
    };
    for (let y = 0; y + l.height <= h; y++) for (let x = y % 2; x + wide <= w; x += 2) try1(x, y);
  }
  return best;
}

/** Where the picture itself begins: sky, smoke or a plain colour above somebody's head may be cut away, the head may not. */
export function beginsAt(cover: Pixels): number {
  const { width: w, height: h } = cover, e = outlines(cover), rows: number[] = [], l = Math.round(w * 0.2), r = Math.round(w * 0.8);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = l; x < r; x++) s += e[y * w + x] > 4.5 ? 1 : 0; rows.push(s / (r - l)); }
  const calm = [...rows].sort((a, b) => a - b)[Math.round(h * 0.6)] * 0.45;
  for (let y = 1; y < h - 6; y++) if (rows.slice(y, y + 6).every((x) => x > calm)) return y / h;
  return 0;
}

/** The rows of a logo that hold nearly all of it, in parts of its height: a thin tip or a fading glow doesn't have to be seen. */
export function bulkOf(logo: Pixels): [number, number] {
  const { width: w, height: h, data } = logo, rows: number[] = [];
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += data[(y * w + x) * 4 + 3] > 110 ? 1 : 0; rows.push(s); }
  const all = rows.reduce((a, b) => a + b, 0), edge = (list: number[]) => { let s = 0; for (let y = 0; y < h; y++) { s += list[y]; if (s > all * 0.025) return y; } return 0; };
  return [edge(rows) / h, 1 - edge([...rows].reverse()) / h];
}

/**
 * A name near the top gets a little air and no more: what is above it isn't missed.
 * How far down a cover is moved in a tile that has room for `part` of its height, from 0 (its top) to 1 (its bottom). The name always stays
 * in view; as far as that allows, so does the top of the picture.
 */
export function placeOf(name: { top: number; bottom: number }, begins: number, part: number): number {
  const room = 1 - part, head = Math.max(0, Math.min(begins - 0.02, name.top - 0.05)), wanted = name.top < 0.25 ? Math.max(0, Math.min(name.top - 0.055, 0.3 * room)) : Math.min(head, 0.15 * room);
  if (room < 0.01) return 0;
  const air = wanted + part >= name.bottom + 0.05 ? 0.05 : 0.025; // tight only where the head needs the room
  return Math.max(0, Math.min(1, Math.max(name.bottom + air - part, wanted) / room));
}
