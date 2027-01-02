import { CSSProperties, RefObject, useEffect, useState } from 'react';
import { getSettings } from './settings';
import { coloursOf } from './lights';
import { Game, artFor } from './steam';
import { smallOf } from './tone';
import { pillAlpha } from './barClear';
import { report } from './report';

/*
 * The Library in the main colour of the chosen cover. Worked out once per game from a picture of a few pixels, and only drawn while it
 * changes: nothing here is blurred and nothing moves by itself, so it costs no power while you look at it.
 */
const W = 24, H = 36, PLAIN = '70 76 92', WAIT = 110, KNOWN = 50, AHEAD = 250;
const known = new Map<number, string>();

/** Calm enough to read white text on. A cover in greys gives a quiet blue grey. */
export const calm = ([r, g, b]: number[]) => [r, g, b].map((v) => Math.round(36 + v * 0.42)).join(' ');
export function tintOf(d: Uint8ClampedArray, w: number, h: number): string {
  let lively = 0;
  for (let i = 0; i < d.length; i += 4) { const most = Math.max(d[i], d[i + 1], d[i + 2]); if (most > 50 && most - Math.min(d[i], d[i + 1], d[i + 2]) > most * 0.3) lively++; }
  return lively < w * h * 0.04 ? PLAIN : calm(coloursOf(d, w, h).main);
}

/** The same colour, darker, for glass with white text on it. */
export const deep = (tint: string) => tint.split(' ').map((v) => Math.round(Number(v) * 0.58)).join(' ');
export async function tintFor(g: Game): Promise<string> {
  const had = known.get(g.appid);
  if (had) return had;
  for (const url of artFor(g).tall) {
    try {
      const small = await smallOf(url, W, H), c = document.createElement('canvas');
      c.width = W; c.height = H;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(small, 0, 0, W, H);
      const tint = tintOf(x.getImageData(0, 0, W, H).data, W, H);
      known.set(g.appid, tint);
      return tint;
    } catch { /* the next picture, then */ }
  }
  return PLAIN;
}

/** For a window about one game: its class and its colour. */
export function useGameGlass(game: Game): { tinted: string; glass: CSSProperties } {
  const on = getSettings().coverTint, [tint, setTint] = useState(() => (on ? known.get(game.appid) : undefined));
  useEffect(() => { let gone = false; if (on && !tint) tintFor(game).then((t) => { if (!gone) setTint(t); }); return () => { gone = true; }; }, []);
  return { tinted: tint ? ' scs-tinted' : '', glass: (tint ? { '--o-tint': deep(tint) } : {}) as CSSProperties };
}

/** `near`: the covers you can get to next. Their colours are worked out while you rest on this one. */
export function useCoverTint(layer: RefObject<HTMLDivElement | null>, game: Game | undefined, on: boolean, near: () => Game[]) {
  useEffect(() => {
    if (!on || !game) return;
    let gone = false;
    const t = setTimeout(async () => { for (const g of near()) { if (gone) return; await tintFor(g); } }, AHEAD);
    return () => { gone = true; clearTimeout(t); };
  }, [game?.appid, on]);
  useEffect(() => {
    const el = layer.current;
    if (!on || !game || !el) return;
    let gone = false;
    // Rushing through the covers it waits until you stay on one.
    const t = setTimeout(async () => {
      const tint = await tintFor(game);
      if (gone) return;
      el.style.backgroundColor = `rgb(${tint})`;
      el.setAttribute('data-on', '');
      report('Library colour', tint);
    }, !el.hasAttribute('data-on') ? 0 : known.has(game.appid) ? KNOWN : WAIT);
    return () => { gone = true; clearTimeout(t); };
  }, [game?.appid, on]);
}

/** The list at the left and the letters are the same glass as the bar. What lies behind them is smooth already, so they need no blur for it. */
export const sideGlassCss = (clear: number, liquid: boolean) => `
.scs-lib-side::before, .scs-lib-rail { background: var(--scs-sheen,) rgb(var(--scs-page, 28 28 28) / ${pillAlpha(clear)}); ${liquid ? 'backdrop-filter: saturate(1.9) brightness(.94);' : ''} }`;

export const coverTintCss = `
.scs-lib { isolation: isolate; }
.scs-lib-tint { position: absolute; z-index: -1; inset: 0; pointer-events: none; opacity: 0; transition: background-color .35s linear, opacity .35s linear;
  background-image: radial-gradient(120% 95% at 62% 0%, rgb(12 12 18 / .2), rgb(12 12 18 / .62) 55%, rgb(12 12 18 / .87)); } .scs-lib-tint[data-on] { opacity: 1; }
.scs-quiet .scs-lib-tint, .scs-lib.scs-still .scs-lib-tint { transition: none; }`;
