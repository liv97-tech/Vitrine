import { toaster } from '@decky/api';
import { report } from './report';
import { currentPath, playingNow } from './steam';

/*
 * Two things in one place, as both sit between Steam and everything that watches it:
 *  - Safe mode. Each part of the look runs on its own. One that keeps failing, say after an update of Steam, is switched off by itself and
 *    Steam's own look returns there; the rest carries on. After the next update of Steam it is tried again.
 *  - Rest. While a game is in front there is nothing of Steam's to be seen, so nothing is watched or measured until a menu opens.
 */
export const PARTS = {
  home: 'Home', library: 'Library', downloads: 'Downloads page', menus: "A game's menu", steamMenu: 'Steam menu', quick: 'Quick Access', dialogs: 'Windows and questions',
  selection: 'What is selected', footer: 'Button hints', rounds: 'Round corners', settings: "Steam's Settings", media: 'Media', gamepage: "A game's page",
} as const;
export type Part = keyof typeof PARTS;

const KEY = 'scarlett-shell-off', STARTS = 'scarlett-shell-starts';
const read = <T,>(key: string, or: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') ?? or; } catch { return or; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* then only for now */ } };
const steam = () => String((window as any).CLSTAMP ?? '?');

interface Off { why: string; steam: string }
let off: Partial<Record<Part, Off>> = {};
const kept = read<Partial<Record<Part, Off>>>(KEY, {});
for (const p of Object.keys(kept) as Part[]) if (PARTS[p] && kept[p]!.steam === steam()) off[p] = kept[p]; // another Steam: everything gets a new chance
const heard = new Set<() => void>();
export const onParts = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
const tell = () => { write(KEY, off); report('Safe mode', Object.keys(off).length ? (Object.keys(off) as Part[]).map((p) => `${PARTS[p]}: ${off[p]!.why}`).join(' · ') : 'everything on'); heard.forEach((f) => { try { f(); } catch (e) { console.error('[Scarlett Shell]', e); } }); };

export const isOff = (p: Part) => !!off[p];
export const partsOff = () => Object.keys(off) as Part[];
export function turnOff(p: Part, why: string) {
  if (off[p]) return;
  off = { ...off, [p]: { why: why.slice(0, 120), steam: steam() } };
  console.error(`[Scarlett Shell] ${PARTS[p]} switched off: ${why}`);
  try { toaster.toast({ title: `${PARTS[p]}: Steam's own look for now`, body: 'Something there no longer fits this Steam. The rest carries on.' }); } catch { /* it is in the settings as well */ }
  setTimeout(tell, 0);
}
export function turnOnAll() { off = {}; fails.clear(); write(STARTS, []); tell(); }

const fails = new Map<Part, number[]>();
const TIMES = 3, WITHIN = 60000;
export function failed(p: Part, e: unknown) {
  const now = Date.now(), list = [...(fails.get(p) ?? []).filter((t) => now - t < WITHIN), now];
  fails.set(p, list);
  console.error(`[Scarlett Shell] ${PARTS[p]}:`, e);
  if (list.length >= TIMES) turnOff(p, String((e as any)?.message ?? e));
}
/** Runs something of a part, or doesn't, if that part is off. */
export const safely = <A extends any[]>(p: Part, f: (...a: A) => void) => (...a: A) => { if (off[p]) return; try { f(...a); } catch (e) { failed(p, e); } };

// ---- started again and again ----

/** Steam that keeps restarting right after this plugin starts: better without it. Judged once, when the plugin loads. */
export const crashing: boolean = (() => {
  const now = Date.now(), list = read<number[]>(STARTS, []).filter((t) => now - t < 240000);
  write(STARTS, [...list, now]);
  return list.length >= 3;
})();
export const settle = () => { const t = setTimeout(() => write(STARTS, []), 45000); return () => { clearTimeout(t); write(STARTS, []); }; };

// ---- rest ----

let looked = 0, asleep = false;
export function resting(): boolean {
  const now = Date.now();
  if (now - looked > 200) { looked = now; asleep = playingNow(); }
  return asleep;
}
/** Only Steam's main window rests. Quick Access and the menus have windows of their own, which change just when they open. */
let page: any = null;
export const restsIn = (win: any) => { page = win; };
/** A menu is opening: awake at once, with everything that was put off. */
export const wakeUp = () => { looked = 0; if (waiting.size && !resting()) flush(); };

/** Says whether a page may look different since the last time: another page, more or fewer boxes, another size, or simply not looked at for `most` times. */
export function changes(doc: Document, most: number): () => boolean {
  const boxes = doc.getElementsByTagName('div'); // Steam's engine keeps this count itself
  let seen = '', skipped = 0;
  return () => {
    const now = `${currentPath(doc)} ${boxes.length} ${doc.defaultView?.innerWidth} ${doc.defaultView?.innerHeight}`;
    if (now === seen && ++skipped < most) return false;
    seen = now; skipped = 0;
    return true;
  };
}

type Timers = { setTimeout: (f: () => void, ms?: number) => any; setInterval: (f: () => void, ms?: number) => any };
export const later = (win: Timers, p: Part, f: () => void, ms?: number): number => win.setTimeout(safely(p, f), ms);
export const every = (win: Timers, p: Part, f: () => void, ms?: number): number => win.setInterval(() => { if (!resting()) safely(p, f)(); }, ms);

const waiting = new Set<() => void>();
let nap: any;
function flush() { clearInterval(nap); nap = undefined; const all = [...waiting]; waiting.clear(); all.forEach((x) => x()); }
/** What changed during a game is looked at once it is over, or a menu opens. */
function wait(f: () => void) {
  waiting.add(f);
  nap ??= setInterval(() => { if (!resting()) flush(); }, 250);
}
export function observe(win: any, p: Part, f: (changes: MutationRecord[], o?: any) => void): MutationObserver {
  const run = safely(p, f);
  let missed: MutationRecord[] = [];
  const catchUp = () => { const list = missed; missed = []; run(list); };
  return new win.MutationObserver((changes: MutationRecord[]) => {
    if (win === page && resting()) { missed = missed.concat(changes).slice(-300); wait(catchUp); return; }
    if (missed.length) { waiting.delete(catchUp); changes = missed.concat(changes); missed = []; }
    run(changes);
  });
}
