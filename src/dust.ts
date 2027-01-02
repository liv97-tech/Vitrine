/*
 * Gold dust that gathers into a ring of light: the same picture as the startup video (mockups/boot-source/scene.js), drawn
 * live. Everything is a function of time, in a picture of 1920 by 1080.
 */
export const W = 1920, H = 1080, COMES = 3.6; // when the Steam logo comes, in seconds: two after your name
const SIGN = 944; // how far down it is
const TAU = Math.PI * 2;
interface Grain { x: number; y: number; z: number; s: number; a: number; sp: number; ring: boolean; ra: number; gold: boolean }
let grains: Grain[] | null = null;
function all(): Grain[] {
  if (grains) return grains;
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  grains = Array.from({ length: 420 }, (_, i) => {
    const x = r() * W * 1.1 - W * 0.05;
    return { x, y: H * (0.62 + 0.13 * Math.sin((x / W) * 5.2 + 0.6)) + (r() + r() + r() - 1.5) * H * 0.24, z: r() ** 3.2, s: r(), a: r() * TAU, sp: 0.4 + r(), ring: i < 230, ra: r() * TAU, gold: r() < (i < 230 ? 0.42 : 0.68) };
  });
  return grains;
}
let loose: Grain[] | null = null;
/** Around the Steam logo: these only float about, and stay near. */
function near(): Grain[] {
  if (loose) return loose;
  let seed = 23;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  loose = Array.from({ length: 170 }, (_, i) => {
    // Closer together towards the logo, but none on it or its rings.
    const at = r() * TAU, far = 125 + 400 * r() ** 1.5;
    return { x: W / 2 + Math.cos(at) * far * 1.25, y: SIGN + Math.sin(at) * far * 0.36, z: r() ** 3, s: r(), a: r() * TAU, sp: 0.5 + r(), ring: i < 95, ra: r() * TAU, gold: r() < (i < 95 ? 0.42 : 0.68) };
  });
  return loose;
}
export const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** The line of light every ring here is made of: width, blur and strength of its three layers. */
const LAYERS = [[26, 26, 0.35], [9, 9, 0.6], [3.4, 0, 1]];
const WHITE = '255,246,238';
/** e^-x times the Bessel function I0: how a blurred ring spreads inwards and outwards. */
const bessel = (x: number) => {
  if (x < 3.75) { const y = (x / 3.75) ** 2; return Math.exp(-x) * (1 + y * (3.5156229 + y * (3.0899424 + y * (1.2067492 + y * (0.2659732 + y * (0.0360768 + y * 0.0045813)))))); }
  const y = 3.75 / x; return (0.39894228 + y * (0.01328592 + y * (0.00225319 + y * (-0.00157565 + y * (0.00916281 + y * (-0.02057706 + y * (0.02635537 + y * (-0.01647633 + y * 0.00392377)))))))) / Math.sqrt(x);
};
/** How strong a ring of radius `r` and width `wide`, blurred by `b`, is at `at` from its middle. */
function spread(at: number, r: number, wide: number, b: number) {
  let sum = 0;
  const n = 8, step = wide / n;
  for (let i = 0; i < n; i++) { const q = Math.max(0, r - wide / 2 + (i + 0.5) * step); sum += q * Math.exp(-((at - q) ** 2) / (2 * b * b)) * bessel((at * q) / (b * b)) * step; }
  return Math.min(1, sum / (b * b));
}
/** A blurred ring as a gradient. The same picture as the canvas' own blur, which costs far more than all the rest together. */
function halo(c: CanvasRenderingContext2D, x: number, y: number, r: number, layer: number, strong: number) {
  const [wide, b, a] = LAYERS[layer], reach = wide / 2 + 3 * b, from = Math.max(0, r - reach), to = r + reach, g = c.createRadialGradient(x, y, from, x, y, to), n = 28;
  for (let i = 0; i <= n; i++) g.addColorStop(i / n, `rgba(${WHITE},${(i === n || (!i && from) ? 0 : spread(from + ((to - from) * i) / n, r, wide, b) * a * strong).toFixed(4)})`);
  c.fillStyle = g; c.fillRect(x - to, y - to, to * 2, to * 2);
}
function core(c: CanvasRenderingContext2D, x: number, y: number, r: number, from: number, to: number, strong: number) {
  c.strokeStyle = `rgba(${WHITE},${strong})`; c.lineWidth = LAYERS[2][0]; c.beginPath(); c.arc(x, y, r, from, to); c.stroke();
}

/** The ring around your picture: its glow is made once, and shown as far round as the ring has come. */
const HALF = 260;
interface Ring { r: number; k: number; whole: HTMLCanvasElement[]; part: HTMLCanvasElement }
let ringOf: Ring | null = null;
const sheet = (doc: Document, w: number, h: number) => { const s = doc.createElement('canvas'); s.width = Math.ceil(w); s.height = Math.ceil(h); return s; };
function around(c: CanvasRenderingContext2D, x: number, y: number, r: number, drawn: number, k: number) {
  const doc = c.canvas.ownerDocument;
  if (!ringOf || ringOf.r !== r || ringOf.k !== k) ringOf = { r, k, part: sheet(doc, HALF * 2 * k, HALF * 2 * k), whole: [0, 1].map((i) => { const s = sheet(doc, HALF * 2 * k, HALF * 2 * k), g = s.getContext('2d')!; g.scale(k, k); halo(g, HALF, HALF, r, i, 1); return s; }) };
  const { part, whole } = ringOf, from = -Math.PI / 2, to = from + drawn * TAU;
  whole.forEach((s, i) => {
    let shown = s;
    if (drawn < 1) {
      const g = part.getContext('2d')!, soft = LAYERS[i][1] / r, mid = part.width / 2, cone = g.createConicGradient(from, mid, mid);
      // Its ends are as soft as its edges.
      const side = (d: number) => 1 / (1 + Math.exp((-1.7 * d) / soft));
      for (let n = 0; n <= 64; n++) { const at = (n / 64) * TAU; let a = 0; for (const turn of [-TAU, 0, TAU]) a += side(at + turn) - side(at + turn - drawn * TAU); cone.addColorStop(n / 64, `rgba(0,0,0,${Math.min(1, Math.max(0, a)).toFixed(4)})`); }
      g.globalCompositeOperation = 'copy'; g.drawImage(s, 0, 0);
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = cone; g.fillRect(0, 0, part.width, part.height);
      shown = part;
    }
    c.drawImage(shown, x - HALF, y - HALF, HALF * 2, HALF * 2);
  });
  core(c, x, y, r, from, to, 1);
}

/** Every kind of grain in a few sizes, made once: colour and softness down, size across. */
const COLORS = ['255,244,234', '255,184,96', '255,214,164'], SIZES = [2, 4, 8, 16, 32], CELL = 68;
let grainsOf: HTMLCanvasElement | null = null;
function kinds(doc: Document): HTMLCanvasElement {
  if (grainsOf) return grainsOf;
  const s = sheet(doc, CELL * SIZES.length, CELL * COLORS.length * 2), g = s.getContext('2d')!;
  COLORS.forEach((color, i) => [false, true].forEach((soft, j) => SIZES.forEach((size, n) => {
    const x = (n + 0.5) * CELL, y = (i * 2 + j + 0.5) * CELL, f = g.createRadialGradient(x, y, 0, x, y, size);
    f.addColorStop(0, `rgba(${color},1)`); f.addColorStop(soft ? 0.8 : 0.35, `rgba(${color},${soft ? 0.8 : 0.5})`); f.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = f; g.fillRect(x - size, y - size, size * 2, size * 2);
  })));
  return (grainsOf = s);
}

/**
 * Rings that grow out of the Steam logo, stop, and fade; then a rest. The same line as around your picture, and the same gap: 22 between
 * the picture and its ring, between the logo and the first, and from ring to ring. `t` in seconds, in a square of `CALL`.
 */
export const CALL = 360, GAP = 22, LOGO = 42, EVERY = 3;
/** Between two rings: nothing of them is to be seen. */
export const quiet = (t: number) => t > 0 && t % EVERY > 2.4;
export function call(c: CanvasRenderingContext2D, t: number) {
  const size = c.canvas.width / CALL;
  c.setTransform(size, 0, 0, size, 0, 0);
  c.clearRect(0, 0, CALL, CALL);
  if (t < 0) return;
  const at = t % EVERY;
  c.save(); c.globalCompositeOperation = 'screen';
  [1, 0.5].forEach((strong, i) => {
    // The outer one leaves first, so that they never cross.
    const k = Math.min(1, Math.max(0, (at - (1 - i) * 0.2) / 0.95)), out = 1 - (1 - k) ** 3, seen = Math.min(1, k * 6) * (1 - ease((at - 1.5 - i * 0.12) / 0.7));
    if (seen <= 0.004) return;
    const r = LOGO - 4 + (GAP * (i + 1) + 4) * out;
    halo(c, CALL / 2, CALL / 2, r, 0, strong * seen); halo(c, CALL / 2, CALL / 2, r, 1, strong * seen); core(c, CALL / 2, CALL / 2, r, 0, TAU, strong * seen);
  });
  c.restore();
}

/** `ring` is when the ring starts, `closed` when it is whole, in seconds; `r` its size. */
export function dust(c: CanvasRenderingContext2D, t: number, ring: number, closed: number, r: number) {
  const cx = W / 2, cy = H / 2, light = 0.5 + 0.5 * ease(t / 1.2), gather = ease(t / (closed * 0.95)) * 0.9 + ease(t / 10) * 0.1, drawn = ease((t - ring) / (closed - ring));
  const glow = (x: number, y: number, from: number, size: number, stops: [number, string][]) => {
    const g = c.createRadialGradient(x, y, from, x, y, size);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    c.fillStyle = g;
  };
  const scale = c.canvas.width / W, sheetOf = kinds(c.canvas.ownerDocument);
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, W, H); // what lies behind it is `frostBack.ts`
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(W / 2, H * 1.05, 0, W * 0.62, [[0, `rgba(120,92,112,${0.34 * light})`], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, W, H);
  if (drawn > 0) { glow(cx, cy, r * 0.5, r * 3.4, [[0, `rgba(236,230,240,${0.15 * drawn})`], [1, 'rgba(0,0,0,0)']]); c.fillRect(cx - r * 3.4, cy - r * 3.4, r * 6.8, r * 6.8); }
  const grain = (p: Grain, x: number, y: number, much: number, z = p.z) => {
    const size = 1.5 + z * 12, soft = z > 0.35, a = much * (soft ? 0.42 : 1) * (0.55 + 0.45 * Math.sin(t * 1.7 * p.sp + p.a * 3)) * (0.35 + 0.65 * light);
    if (a < 0.004) return;
    let n = 0;
    while (n < SIZES.length - 1 && SIZES[n] < size * scale) n++;
    const kind = (p.gold ? (p.ring ? 2 : 1) : 0) * 2 + (soft ? 1 : 0), q = SIZES[n];
    c.globalAlpha = a;
    c.drawImage(sheetOf, (n + 0.5) * CELL - q, (kind + 0.5) * CELL - q, q * 2, q * 2, x - size, y - size, size * 2, size * 2);
  };
  const here = ease((t - COMES + 0.4) / 2);
  if (here > 0) for (const p of near()) {
    let x = p.x + Math.sin(t * 0.3 * p.sp + p.a) * 30, y = p.y + Math.cos(t * 0.26 * p.sp + p.a * 2) * 20;
    if (p.ring) {
      // Into the first ring around the logo, as around your picture; every pulse pushes them out a little.
      const k = ease(ease((t - COMES - 0.1) / 1.7) * 1.5 - p.s * 0.5), at = p.ra + t * 0.8 + (1 - k) * 2.4, beat = t - COMES - 1.1, push = beat > 0 ? Math.sin(Math.PI * Math.min(1, Math.max(0, ((beat % EVERY) - 0.3) / 1.5))) * 9 : 0;
      const far = (LOGO + GAP + (p.s - 0.5) * 18 + 2.5 * Math.sin(t * 0.9 * p.sp + p.a) + push) * (1 + (1 - k) * 0.9);
      x += (cx + Math.cos(at) * far - x) * k; y += (SIGN + Math.sin(at) * far - y) * k;
    }
    grain(p, x, y, here, p.ring ? p.z * 0.6 : p.z);
  }
  for (const p of all()) {
    // What drifts out on the right comes back on the left; up and down it only sways, so the band stays where it is however long this shows.
    let x = p.x + Math.sin(t * 0.35 * p.sp + p.a) * 34 + t * 9 * p.sp, y = p.y + Math.cos(t * 0.3 * p.sp + p.a) * 22 - 60 * Math.sin(t * 0.083 * p.sp);
    if (x > W + 60) x = ((x + 60) % (W + 120)) - 60;
    if (p.ring) {
      const k = ease(gather * 1.5 - p.s * 0.5), at = p.ra + t * 0.8 + (1 - k) * 2.6, far = (r + (p.s - 0.5) * 26 + 4 * Math.sin(t * 0.9 * p.sp + p.a)) * (1 + (1 - k) * 0.9);
      x += (cx + Math.cos(at) * far - x) * k; y += (cy + Math.sin(at) * far - y) * k;
    }
    grain(p, x, y, 1);
  }
  c.globalAlpha = 1;
  if (drawn > 0) {
    const to = -Math.PI / 2 + drawn * TAU;
    around(c, cx, cy, r, drawn, scale);
    // The bright point that draws the ring, and the flash when it closes.
    if (drawn < 1) { const x = cx + Math.cos(to) * r, y = cy + Math.sin(to) * r; glow(x, y, 0, 46, [[0, 'rgba(255,250,240,1)'], [0.15, 'rgba(255,220,170,.6)'], [1, 'rgba(255,190,120,0)']]); c.fillRect(x - 46, y - 46, 92, 92); }
    const since = t - closed;
    if (since > 0 && since < 2.2) {
      const f = Math.exp(-since * 2.6) * Math.min(1, since * 14);
      glow(cx, cy, 0, r * 5, [[0, `rgba(255,236,215,${0.5 * f})`], [0.3, `rgba(255,200,150,${0.2 * f})`], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, W, H);
      c.strokeStyle = `rgba(255,236,215,${0.35 * f})`; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r + since * 330, 0, TAU); c.stroke();
    }
  }
  c.restore();
}
