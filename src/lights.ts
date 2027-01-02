import { smallOf } from './tone';
import { callable } from '@decky/api';
import { useSyncExternalStore } from 'react';
import { heroFor } from './hero';
import { report } from './report';
import { Settings, getSettings, onSettings } from './settings';
import { gameById, recentGames, remembered, runningIds } from './steam';

/*
 * A light strip in the PC's case, driven by the helper (main.py) through the board's own light controller. What it shows is decided here:
 * the colours of the game you are on, one colour, or one of a few that move.
 */
export type LightMode = 'game' | 'colour' | 'breathe' | 'cycle' | 'rainbow' | 'comet' | 'stars' | 'wave';
export const MODES: Record<LightMode, [string, string]> = {
  game: ['Follow the game', 'The colours of its artwork'], colour: ['One colour', 'Always the same'], breathe: ['Breathe', 'Slowly brighter and softer'], cycle: ['Colour cycle', 'Drifts through all colours'],
  rainbow: ['Rainbow', 'All colours, moving along'], comet: ['Comet', 'A light with a fading tail'], stars: ['Starry night', 'Lights twinkle here and there'], wave: ['Wave', 'Soft waves of your colour'],
};
/** Those that are made of the colour you choose. */
export const COLOURED: LightMode[] = ['colour', 'breathe', 'comet', 'stars', 'wave'];
export const COLOURS: [string, string][] = [['#FFE2BD', 'Warm white'], ['#FF2A2A', 'Red'], ['#FF7A1A', 'Orange'], ['#FFC21A', 'Yellow'], ['#2AE06A', 'Green'], ['#1AC8FF', 'Light blue'], ['#3A5BFF', 'Blue'], ['#9A3AFF', 'Purple'], ['#FF3AA8', 'Pink']];
const RAINBOW = ['#FF3A3A', '#FFC21A', '#2AE06A', '#1AC8FF', '#9A3AFF', '#FF3AA8'];

const thereNow = callable<[], boolean>('lights_there');
const send = callable<[any], boolean>('lights_set');
const rest = callable<[], void>('lights_sleep');

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0) as Rgb;
const hex = (c: Rgb) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;

/**
 * The main colours of a picture, as light: one to three that are clearly different, in the order they stand in it from left to right. Lively
 * parts count, grey ones don't, and every colour is made bright and full, since pale ones look white on a lamp. Without any: warm white.
 */
export function coloursOf(d: Uint8ClampedArray, w: number, h: number): { colours: Rgb[]; main: Rgb } {
  const BINS = 36, much = new Float64Array(BINS), at = new Float64Array(BINS); let all = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, [r, g, b] = [d[i], d[i + 1], d[i + 2]], most = Math.max(r, g, b), span = most - Math.min(r, g, b);
    if (most < 30 || span < 20) continue;
    const hue = (most === r ? ((g - b) / span + 6) % 6 : most === g ? (b - r) / span + 2 : (r - g) / span + 4) / 6, k = (span / most) ** 1.5 * (most / 255), n = Math.min(BINS - 1, Math.floor(hue * BINS));
    much[n] += k; at[n] += k * x; all += k;
  }
  if (all / (w * h) < 0.02) return { colours: [rgb(COLOURS[0][0])], main: rgb(COLOURS[0][0]) };
  const near = (v: Float64Array, n: number) => [-1, 0, 1].reduce((s, o) => s + v[(n + o + BINS) % BINS], 0), left = new Set(Array.from({ length: BINS }, (_, n) => n)), picked: { hue: number; x: number; k: number }[] = [];
  while (left.size && picked.length < 3) {
    const n = [...left].reduce((a, b) => (near(much, b) > near(much, a) ? b : a)), k = near(much, n);
    if (picked.length && k < picked[0].k * 0.14) break;
    const lean = (much[(n + 1) % BINS] - much[(n + BINS - 1) % BINS]) / k; // towards the heavier neighbour
    picked.push({ hue: (n + 0.5 + lean) / BINS, x: near(at, n) / k, k });
    for (let o = -4; o <= 4; o++) left.delete((n + o + BINS) % BINS);
  }
  const light = ({ hue }: { hue: number }) => [5, 3, 1].map((o) => { const t = (o + hue * 6 + 6) % 6; return 255 * (1 - 0.9 * Math.max(0, Math.min(1, t, 4 - t))); }) as Rgb, main = light(picked[0]);
  return { colours: picked.sort((a, b) => a.x - b.x).map(light), main };
}

interface Of { colours: string[]; main: string }
const found = new Map<number, Of>();
async function coloursFor(appid: number): Promise<Of> {
  const had = found.get(appid);
  if (had) return had;
  const game = gameById(appid), hero = game && await heroFor(game);
  if (!hero) return { colours: [COLOURS[0][0]], main: COLOURS[0][0] };
  const img = await smallOf(hero.url, 64, 24);
  const c = document.createElement('canvas'); c.width = 64; c.height = 24;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, 64, 24);
  const of = coloursOf(g.getImageData(0, 0, 64, 24).data, 64, 24), out = { colours: of.colours.map(hex), main: hex(of.main) };
  found.set(appid, out);
  return out;
}

/** What Quick Access shows of it. */
let state = { there: false, colours: [COLOURS[0][0]], main: COLOURS[0][0] };
const heard = new Set<() => void>();
const tell = (change: Partial<typeof state>) => { state = { ...state, ...change }; heard.forEach((f) => f()); };
export const useLights = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => state);
/** As a background: what the strip looks like right now. */
export const glowOf = (s: Settings, game: string[]): string => {
  const c = s.lightsMode === 'game' ? game : s.lightsMode === 'rainbow' || s.lightsMode === 'cycle' ? RAINBOW : [s.lightsColour];
  return `linear-gradient(90deg, ${(c.length > 1 ? c : [c[0], c[0]]).join(', ')})`;
};

let dim = false, apply = () => {};
/** Softer while the clock screen is shown, so that it doesn't light up the room. */
export const softLights = (on: boolean) => { if (dim !== on) { dim = on; apply(); } };

const LOOK = 600;
export function hookLights(): () => void {
  let game = 0, was = '', count = getSettings().lightsCount, ended = false, busy = false, next: any = null, missed = 0, resend: any = 0, later: any = 0, looks = 0, sought = 0;
  const push = async () => {
    if (busy) return;
    busy = true;
    try { while (next && !ended) { const now = next; next = null; if (!(await send(now))) throw new Error('not taken'); missed = 0; } } catch (e) {
      report('Lights', String(e));
      // The strip doesn't show it: the same colours count as new again.
      was = '';
      if (!ended && ++missed < 5) { clearTimeout(resend); resend = setTimeout(() => apply(), 3000); }
    } finally { busy = false; }
  };
  apply = () => {
    const s = getSettings();
    if (ended || !state.there || !s.lights) return;
    const measure = s.lightsCount !== count; count = s.lightsCount;
    // Only as many steps along the strip as it can show: without its length it has one colour.
    const colours = s.lightsMode === 'game' ? (s.lightsCount ? state.colours : [state.main]) : [s.lightsColour];
    const want = { on: s.lightsOn, mode: s.lightsMode === 'game' ? 'colour' : s.lightsMode, level: Math.round(s.lightsLevel * (dim ? 0.25 : 1)), count: s.lightsCount, colours: colours.map(rgb) };
    const text = JSON.stringify(want);
    if (text === was && !measure) return;
    was = text; next = { ...want, measure }; push();
  };
  const look = () => {
    const s = getSettings();
    if (!state.there || !s.lights || !s.lightsOn || s.lightsMode !== 'game') return;
    const id = runningIds()[0] ?? remembered() ?? recentGames(1)[0]?.appid;
    if (!id || id === game) return;
    if (id !== sought) { sought = id; looks = 0; }
    game = id;
    // Right after the start there may be no artwork yet: asked again a few times.
    const retry = () => { if (!ended && game === id && ++looks < 6) { clearTimeout(later); later = setTimeout(() => { if (game === id) { game = 0; look(); } }, 4000); } };
    coloursFor(id).then((of) => { if (game !== id || ended) return; tell(of); apply(); if (!found.has(id)) retry(); }, (e) => { report('Lights', String(e)); retry(); });
  };
  let tries = 0, again: any = 0;
  const ask = () => thereNow().then((there) => {
    if (ended) return;
    report('Lights', there ? 'found' : 'no controller for them');
    tell({ there }); look(); apply();
  }, (e) => { if (!ended && ++tries < 5) again = setTimeout(ask, 3000); else report('Lights', String(e)); });
  ask();
  const timer = setInterval(look, LOOK), stop = onSettings(() => { look(); apply(); });
  let sleeps: any;
  try { sleeps = (window as any).SteamClient?.User?.RegisterForPrepareForSystemSuspendProgress?.(() => { if (state.there && getSettings().lights) rest().catch(() => {}); }); } catch { /* then they stay on */ }
  return () => { ended = true; apply = () => {}; clearInterval(timer); clearTimeout(again); clearTimeout(resend); clearTimeout(later); stop(); try { sleeps?.unregister?.(); } catch { /* gone already */ } };
}
