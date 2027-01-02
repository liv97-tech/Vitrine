import { CSSProperties, useEffect } from 'react';
import { heroFor } from './hero';
import { Row, sideOf, Spot, spotOf } from './heroPlace';
import { report } from './report';
import { getSettings } from './settings';
import { Game, runningIds } from './steam';
import { shapeAbove } from './tiles';
import { smallOf } from './tone';

/* With the games above, heads are often behind them. Where a picture goes is worked out once (about 25 ms, ahead of time) and remembered. */
const KEY = 'scarlett-shell-heroes', W = 186, H = 60, MOST = 300;
type Kept = [zoom: number, side: number];
let known: Record<string, Kept> | null = null;
const all = (): Record<string, Kept> => { try { known ??= JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { known = {}; } return known!; };
const under = new Map<string, Promise<Spot | null>>();

const win = (): Window => { try { return (window as any).SteamUIStore.WindowStore.GamepadUIMainWindowInstance.BrowserWindow ?? window; } catch { return window; } };
/** The screen in Home's units. */
function rowNow(): Row {
  const { innerWidth: a, screen } = win(), b = Math.max(win().innerHeight, Math.round(a * ((screen?.height / screen?.width) || 0.5625) * 0.9)); // not the height the keyboard leaves
  const em = Math.min(a / 1280, b / 720) * 10 || 10, s = shapeAbove(getSettings().tileSize);
  return { wide: a / em || 128, high: b / em || 72, rest: s.rest[1] / 10, open: s.open[1] / 10 };
}
const on = () => { const s = getSettings(); return s.heroCrop && s.homeLayout === 'top'; };
const keyOf = (url: string, r: Row) => `${url} ${(r.wide / r.high).toFixed(1)} ${r.rest}`;

/** What is known already; nothing where the picture stays as it is. */
export function knownSpot(url: string | undefined): Spot | null {
  const had = url && on() ? all()[keyOf(url, rowNow())] : undefined;
  return had ? { zoom: had[0], side: had[1] } : null;
}

async function pixelsOf(url: string): Promise<ImageData | null> {
  // Its real shape first: the small copy is made in that shape.
  const img = new Image(); img.src = url; await img.decode();
  const w = Math.round((H * img.naturalWidth) / img.naturalHeight);
  if (!w || w > W * 2) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(await smallOf(url, w, H), 0, 0, w, H);
  return g.getImageData(0, 0, w, H);
}

/** Which part of the picture a game's page shows. */
const SIDES = 'scarlett-shell-sides';
let sides: Record<string, number> | null = null;
const asked = new Map<string, Promise<number | null>>();
export function sideFor(url: string): number | Promise<number | null> {
  try { sides ??= JSON.parse(localStorage.getItem(SIDES) ?? '{}'); } catch { sides = {}; }
  const r = rowNow(), shape = r.wide / r.high, key = `${url} ${shape.toFixed(1)}`, had = sides![key];
  if (typeof had === 'number') return had;
  let p = asked.get(key);
  if (!p) {
    p = pixelsOf(url).then((x) => {
      if (!x) return null;
      const side = sideOf(x, shape), keys = Object.keys(sides!);
      sides![key] = side; keys.slice(0, Math.max(0, keys.length + 1 - MOST)).forEach((k) => delete sides![k]);
      try { localStorage.setItem(SIDES, JSON.stringify(sides)); } catch { /* looked at again next time */ }
      return side;
    }).catch((e) => { report("A game's page, picture", String(e)); return null; });
    asked.set(key, p);
  }
  return p;
}

export function spotFor(url: string): Promise<Spot | null> {
  if (!on()) return Promise.resolve(null);
  const row = rowNow(), key = keyOf(url, row);
  if (all()[key]) return Promise.resolve(knownSpot(url));
  let p = under.get(key);
  if (!p) {
    p = (async () => {
      try {
        const pixels = await pixelsOf(url);
        if (!pixels) return null;
        const spot = spotOf(pixels, row), now = all();
        now[key] = [spot.zoom, spot.side];
        const keys = Object.keys(now); keys.slice(0, Math.max(0, keys.length - MOST)).forEach((k) => delete now[k]);
        try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* looked at again next time */ }
        return spot;
      } catch (e) { report('Large picture', String(e)); return null; } finally { under.delete(key); }
    })();
    under.set(key, p);
  }
  return p;
}
/** The same, but the picture never waits long for it; then it stands as it always did, until next time. */
export const spotSoon = (url: string) => Promise.race([spotFor(url), new Promise<null>((done) => setTimeout(() => done(null), 350))]);

/** One after the other, so that they are known before you get there. */
export function useSpots(games: Game[], wanted: boolean) {
  useEffect(() => {
    if (!wanted) return undefined;
    let off = false;
    const t = setTimeout(async () => {
      for (const g of games) {
        if (off || runningIds().length) return;
        const hero = await heroFor(g).catch(() => null);
        if (off) return;
        if (!hero || hero.soft || knownSpot(hero.url)) continue;
        await spotFor(hero.url);
        await new Promise((f) => setTimeout(f, 200));
      }
    }, 900);
    return () => { off = true; clearTimeout(t); };
  }, [games, wanted]);
}

/** Closer: the box is larger than the screen and starts at its top. */
export const spotStyle = (s: Spot | null | undefined): CSSProperties | undefined => (!s || (s.zoom === 1 && s.side === 0.5) ? undefined : {
  inset: 'auto', top: 0, left: `${-(s.zoom - 1) * s.side * 100}%`, width: `${s.zoom * 100}%`, height: `${s.zoom * 100}%`, maxWidth: 'none', maxHeight: 'none', objectPosition: `${s.side * 100}% 0`,
});
