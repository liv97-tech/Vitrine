/*
 * How much closer the large picture comes, and how far to the side, so that what it is about isn't behind the games above it. There is never a gap: it is only
 * cut more. Plain numbers in, plain numbers out: nothing of Steam in here.
 */
import type { Pixels } from './titleAt';

/** What the games cover, in Home's own units (the screen is 72 high, or 128 wide). */
export interface Row { wide: number; high: number; rest: number; open: number }
export interface Spot { zoom: number; side: number } // side: 0 shows the left end, 1 the right end
const MOST = 1.4, WORTH = 0.03, ASIDE = 0.6, LEFT = 6.4, TOP = 9.4;

function blur(s: Float32Array, w: number, h: number, r: number): Float32Array {
  const t = new Float32Array(s.length), o = new Float32Array(s.length);
  const line = (from: Float32Array, to: Float32Array, start: number, step: number, n: number) => {
    let sum = 0, count = 0;
    for (let k = 0; k < Math.min(r, n); k++) { sum += from[start + k * step]; count++; }
    for (let k = 0; k < n; k++) {
      if (k + r < n) { sum += from[start + (k + r) * step]; count++; }
      if (k - r - 1 >= 0) { sum -= from[start + (k - r - 1) * step]; count--; }
      to[start + k * step] = sum / count;
    }
  };
  for (let y = 0; y < h; y++) line(s, t, y * w, 1, w);
  for (let x = 0; x < w; x++) line(t, o, x, w, h);
  return o;
}

/** What catches the eye: other colours and light than around it, fine detail, skin. All of it together is 1. */
export function striking(p: Pixels): Float32Array {
  const { data: d, width: w, height: h } = p, n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), skin = new Float32Array(n);
  const lin = (v: number) => { const x = v / 255; return x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92; }, f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  let much = 0;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], R = lin(r), G = lin(g), Q = lin(b);
    const X = f((0.4124 * R + 0.3576 * G + 0.1805 * Q) / 0.9505), Y = f(0.2126 * R + 0.7152 * G + 0.0722 * Q), Z = f((0.0193 * R + 0.1192 * G + 0.9505 * Q) / 1.089);
    L[i] = 116 * Y - 16; A[i] = 500 * (X - Y); B[i] = 200 * (Y - Z);
    const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b;
    if (0.3 * r + 0.59 * g + 0.11 * b > 60 && cb > 85 && cb < 125 && cr > 138 && cr < 168) { skin[i] = 1; much++; }
  }
  const S = new Float32Array(n);
  for (const [near, far] of [[1, 8], [2, 16], [4, 28]]) for (const c of [L, A, B]) { const a = blur(c, w, h, near), b = blur(c, w, h, far); for (let i = 0; i < n; i++) S[i] += Math.abs(a[i] - b[i]); }
  const soft = blur(L, w, h, 1), fine = blur(L.map((v, i) => Math.abs(v - soft[i])), w, h, 3), bare = blur(skin, w, h, 2);
  let ms = 0, mf = 0;
  for (let i = 0; i < n; i++) { ms += S[i] / n; mf += fine[i] / n; }
  const rare = much / n > 0.28 ? 0 : much / n > 0.14 ? 0.5 : 1, raw = new Float32Array(n); // where everything has that colour, it isn't skin
  for (let i = 0; i < n; i++) {
    const x = (i % w) / w - 0.5, y = ((i / w) | 0) / h;
    raw[i] = (Math.min(3, S[i] / (ms || 1)) + 0.7 * Math.min(3, fine[i] / (mf || 1)) + 2.2 * rare * bare[i]) * Math.exp((-x * x) / 0.1152) * (y < 0.75 ? 1 : 1 - (y - 0.75) * 1.6);
  }
  const out = blur(raw, w, h, 2), cut = Float32Array.from(out).sort()[Math.floor(n * 0.62)];
  let all = 0;
  for (let i = 0; i < n; i++) { out[i] = Math.max(0, out[i] - cut); all += out[i]; }
  if (all) for (let i = 0; i < n; i++) out[i] /= all;
  return out;
}

/** The upper end of the main things in the picture: a head, mostly. */
export function headsOf(S: Float32Array, w: number, h: number): Float32Array {
  const most = S.reduce((a, b) => Math.max(a, b), 0), seen = new Uint8Array(w * h), out = new Float32Array(w * h), things: { sum: number; cells: number[] }[] = [];
  if (!most) return out;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || S[s] < most * 0.33) continue;
    const todo = [s], cells: number[] = []; let sum = 0; seen[s] = 1;
    while (todo.length) {
      const i = todo.pop()!, x = i % w; cells.push(i); sum += S[i];
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && S[j] >= most * 0.33) { seen[j] = 1; todo.push(j); }
    }
    things.push({ sum, cells });
  }
  const total = things.reduce((a, b) => a + b.sum, 0); let all = 0;
  for (const t of things) {
    if (t.sum < total * 0.15) continue;
    const rows = new Float32Array(h); for (const i of t.cells) rows[(i / w) | 0] += S[i];
    let top = 0, c = 0; while (top < h && (c += rows[top]) < t.sum * 0.04) top++;
    for (const i of t.cells) { const y = ((i / w) | 0) - top; if (y >= -2 && y < h * 0.3) { const v = S[i] * (1 - (Math.max(0, y) / (h * 0.3)) * 0.5); out[i] = v; all += v; } }
  }
  if (all) for (let i = 0; i < out.length; i++) out[i] /= all;
  return out;
}

/** How well a place on the screen can be seen; x and y in Home's units. */
const clear = (x: number, y: number, r: Row) => {
  if (y < TOP - 0.8) return 0.25;
  if (x > LEFT && x < LEFT + r.open && y < TOP + r.open + 0.3) return 0;
  if (y < TOP + r.rest + 0.7) return 0.12;
  if (x < r.wide * 0.24 && y > r.high * 0.74) return 0.25; // the logo
  return (y > r.high * 0.72 ? 1 - (y / r.high - 0.72) * 2 : 1) * (x < r.wide * 0.2 ? 0.55 + (x / r.wide) * 2.2 : 1);
};

/** On a game's page nothing lies over the picture but the logo and Play at the bottom left: which part of it to show then, 0 to 1. No closer, no gap. */
export function sideOf(p: Pixels, shape: number): number {
  const { width: w, height: h } = p, usual = 0.3;
  if (w / h < shape * 1.05) return 0.5;
  const S = striking(p), H = headsOf(S, w, h), vw = h * shape; let best = usual, most = -1;
  for (let side = 0; side <= 1.001; side += 0.05) {
    const left = (w - vw) * side; let s = 0;
    for (let i = 0; i < w * h; i++) {
      const v = 0.45 * S[i] + 0.55 * H[i], x = ((i % w) + 0.5 - left) / vw, y = ((i / w) | 0) / h;
      if (v && x > 0.02 && x < 0.98) s += v * (x < 0.3 && y > 0.55 ? 0.2 : x < 0.06 || x > 0.94 ? 0.5 : 1);
    }
    s -= 0.1 * Math.abs(side - usual);
    if (s > most) { most = s; best = side; }
  }
  return +best.toFixed(2);
}

/** The picture is always cut at the bottom when it comes closer: its top is where the heads are. */
export function spotOf(p: Pixels, row: Row): Spot {
  const { width: w, height: h } = p, plain: Spot = { zoom: 1, side: 0.5 }, shape = row.wide / row.high;
  if (w / h < shape * 1.05) return plain;
  const S = striking(p), H = headsOf(S, w, h), at: number[] = [], worth: number[] = [];
  for (let i = 0; i < w * h; i++) { const v = 0.45 * S[i] + 0.55 * H[i]; if (v > 0) { at.push(i); worth.push(v); } }
  const score = (zoom: number, side: number) => {
    const vh = h / zoom, vw = vh * shape, left = (w - vw) * side; let s = 0, off = 0;
    for (let k = 0; k < at.length; k++) {
      const x = ((at[k] % w) + 0.5 - left) / vw, y = (((at[k] / w) | 0) + 0.5) / vh;
      if (x < 0 || x >= 1) off += worth[k]; else if (y < 1) s += worth[k] * clear(x * row.wide, y * row.high, row);
    }
    return [s, off];
  };
  const [now, out] = score(1, 0.5); let best = plain, most = now + WORTH; // what is fine already stays as it is
  for (let zoom = 1; zoom <= MOST + 0.001; zoom += 0.05) for (let side = 0; side <= 1.001; side += 0.05) {
    const [seen, off] = score(zoom, side), s = seen - 0.12 * (zoom - 1) - 0.08 * Math.abs(side - 0.5) - ASIDE * Math.max(0, off - out); // nobody of a group is pushed out at the sides
    if (s > most) { most = s; best = { zoom: +zoom.toFixed(2), side: +side.toFixed(2) }; }
  }
  return best;
}
