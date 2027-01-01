import { callable } from '@decky/api';
import { useSyncExternalStore } from 'react';
import { report } from './report';
import { getSettings } from './settings';

/** One small picture of where you stopped in a running game, taken when the pause menu or Quick Access opens. */
interface Moment { at: number; src: string }
const save = callable<[number, string], boolean>('save_moment');
const list = callable<[], { appid: number; at: number }[]>('moments');
const load = callable<[number], string>('moment');
const wipe = callable<[], void>('clear_moments');

let known = new Map<number, Moment>(); // without a picture yet: src ''
const heard = new Set<() => void>();
const change = (f: (m: Map<number, Moment>) => void) => { const next = new Map(known); f(next); known = next; heard.forEach((h) => h()); };

let asked = false;
const loading = new Set<number>();
async function start() {
  if (asked) return;
  asked = true;
  try { const all = await list(); if (Array.isArray(all) && all.length) change((m) => all.forEach((x) => { if (!m.has(x.appid)) m.set(x.appid, { at: x.at, src: '' }); })); report('Where you stopped', `${all?.length ?? 0} pictures`); } catch (e) { report('Where you stopped', String(e)); }
}
/** Fetches a game's picture if there is one and it isn't here yet. */
export async function want(appid: number) {
  await start();
  const m = known.get(appid);
  if (!m || m.src || loading.has(appid)) return;
  loading.add(appid);
  try { const data = await load(appid); if (data) change((x) => x.set(appid, { at: m.at, src: `data:image/jpeg;base64,${data}` })); } catch { /* the game's own artwork, then */ } finally { loading.delete(appid); }
}
export const useMoments = () => useSyncExternalStore((h) => { heard.add(h); return () => { heard.delete(h); }; }, () => known);
/** A closed game keeps no picture: its tile is an ordinary one again, and the next start would show an old place. */
export async function forget(running: number[]) {
  await start();
  const old = [...known.keys()].filter((id) => !running.includes(id));
  if (!old.length) return;
  change((m) => old.forEach((id) => m.delete(id)));
  if (!running.length) { try { await wipe(); } catch { /* nothing kept */ } report('Where you stopped', 'closed, picture deleted'); }
}

const WIDE = 1280;
/** A loading screen or a fade to black says nothing about where you were. */
function dull(c: HTMLCanvasElement): boolean {
  const small = document.createElement('canvas'); small.width = 32; small.height = 18;
  const g = small.getContext('2d')!;
  g.drawImage(c, 0, 0, 32, 18);
  const d = g.getImageData(0, 0, 32, 18).data, v: number[] = [];
  for (let i = 0; i < d.length; i += 4) v.push(0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2]);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) < 7;
}
export async function keepMoment(appid: number, url: string) {
  if (!getSettings().moments || !appid || !url) return;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous'; img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.min(WIDE, img.naturalWidth || WIDE); c.height = Math.round(c.width * (img.naturalHeight / img.naturalWidth || 9 / 16));
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    if (dull(c)) return;
    const src = c.toDataURL('image/jpeg', 0.82), at = Math.floor(Date.now() / 1000);
    if (await save(appid, src.slice(src.indexOf(',') + 1))) { change((m) => m.set(appid, { at, src })); report('Where you stopped', `picture kept, ${Math.round(src.length * 0.75 / 1024)} KB`); }
  } catch (e) { report('Where you stopped', String(e)); }
}
