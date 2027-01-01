/*
 * How bright a picture is where Quick Access lies over it, from 0 to 255. The glass follows: clear over something dark, darker over
 * something bright, so that white words stay readable without hiding more of the picture than they need to.
 */
const W = 48, H = 27;
export const CALM = 60; // a page of our own, which is dark already

/** The right side of what is drawn there; the brighter parts count for more, as words get lost on those. */
export function toneOf(source: CanvasImageSource): number {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(source, 0, 0, W, H);
  const from = Math.round(W * 0.74), d = g.getImageData(from, 0, W - from, Math.round(H * 0.75)).data, all: number[] = [];
  for (let i = 0; i < d.length; i += 4) all.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
  all.sort((a, b) => a - b);
  const top = all.slice(Math.floor(all.length * 0.6));
  return (all.reduce((a, b) => a + b, 0) / all.length + top.reduce((a, b) => a + b, 0) / top.length) / 2;
}

const known = new Map<string, number>();
export const knownTone = (url: string) => known.get(url);
export async function toneAt(url: string): Promise<number> {
  const had = known.get(url);
  if (had !== undefined) return had;
  const img = new Image();
  if (/^https?:/.test(url) && new URL(url).origin !== window.location.origin) img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const tone = toneOf(img);
  if (known.size > 60) known.clear();
  known.set(url, tone);
  return tone;
}

const between = (low: number, n: number, high: number) => Math.round(Math.max(low, Math.min(high, n)) * 100) / 100;
/** How dark the page gets as a whole, and how much the panels' glass gets on top of what the bar's has: nothing, unless it is bright there. */
export const shades = (tone: number) => ({ page: between(0.14, 0.14 + tone / 2000, 0.26), behind: between(0, (tone - 130) / 420, 0.26) });
/** The same over a game, whose picture is part of the panel; `base` is what the owner chose. */
export const frostShade = (tone: number, base: number) => between(0.25, base + (tone - 70) / 365, 0.82);
