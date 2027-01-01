import { useEffect, useState } from 'react';
import { logoFor } from './hero';
import { report } from './report';
import { Game, artFor } from './steam';
import { Pixels, beginsAt, bulkOf, placeOf, titleAt } from './titleAt';

/*
 * Square tiles show two thirds of a cover. Which two thirds depends on where its title and the top of the picture stand. That is looked up once for every cover, one
 * after the other so that nothing stutters, and remembered.
 */
const KEY = 'scarlett-shell-covers-4', W = 100, H = 150, SURE = 0.4, MOST = 300;
type Place = [top: number, bottom: number, begins: number] | 0; // 0: looked for, not found
let known: Record<string, Place> | null = null;
const all = (): Record<string, Place> => { try { known ??= JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { known = {}; } return known!; };
const keep = (key: string, place: Place) => {
  const now = all(); delete now[key]; now[key] = place;
  const keys = Object.keys(now); keys.slice(0, Math.max(0, keys.length - MOST)).forEach((k) => delete now[k]);
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* looked up again next time */ }
};

const open = async (url: string) => { const i = new Image(); if (/^https?:/.test(url) && new URL(url).origin !== window.location.origin) i.crossOrigin = 'anonymous'; i.src = url; await i.decode(); return i; };
const draw = (i: HTMLImageElement, from: [number, number, number, number], w: number, h: number): Pixels => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high';
  g.drawImage(i, ...from, 0, 0, w, h); return g.getImageData(0, 0, w, h);
};
/** The part of a logo's picture that isn't empty. */
function filled(i: HTMLImageElement): [number, number, number, number] | null {
  const k = i.naturalWidth / 200, p = draw(i, [0, 0, i.naturalWidth, i.naturalHeight], 200, Math.max(1, Math.round(i.naturalHeight / k)));
  let l = 200, r = -1, t = p.height, b = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < 200; x++) if (p.data[(y * 200 + x) * 4 + 3] > 60) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  return r < l ? null : [l * k, t * k, (r - l + 1) * k, (b - t + 1) * k];
}

async function first(urls: string[]): Promise<HTMLImageElement | null> { for (const u of urls) try { return await open(u); } catch { /* the next one */ } return null; }

async function look(g: Game): Promise<Place> {
  const [cover, url] = [await first(artFor(g).tall), await logoFor(g)], logo = url ? await open(url) : null;
  const box = logo && filled(logo);
  if (!cover || !box || cover.naturalHeight < cover.naturalWidth * 1.3) return 0;
  const small = draw(cover, [0, 0, cover.naturalWidth, cover.naturalHeight], W, H);
  const found = titleAt(small, (w) => { const h = Math.round((w * box[3]) / box[2]); return h < 1 ? null : draw(logo!, box, w, h); });
  if (!found || found.sure < SURE) return 0;
  const [a, b] = bulkOf(draw(logo!, box, 200, Math.max(8, Math.round((200 * box[3]) / box[2])))), high = found.bottom - found.top;
  return [+(found.top + (found.top < 0.25 ? 0 : a * high)).toFixed(3), +(found.top + b * high).toFixed(3), +beginsAt(small).toFixed(3)];
}

const keyOf = (g: Game) => artFor(g).tall[0] ?? '';
/** For a tile of this shape: how far down each game's cover is moved, in percent. Nothing while the shape shows the whole cover, or its title wasn't found. */
export function usePlaces(games: Game[], [w, h]: readonly [number, number]): (g: Game) => string | undefined {
  const [, again] = useState(0), part = h / w / 1.5, on = part < 0.95;
  useEffect(() => {
    if (!on) return undefined;
    let off = false;
    const t = setTimeout(async () => {
      for (const g of games) {
        const key = keyOf(g);
        if (off) return;
        if (!key || key in all()) continue;
        try { keep(key, await look(g)); } catch (e) { report('Covers', String(e)); continue; }
        if (!off) again((n) => n + 1);
        await new Promise((f) => setTimeout(f, 120));
      }
    }, 300);
    return () => { off = true; clearTimeout(t); };
  }, [games, on]);
  return (g) => { const place = on ? all()[keyOf(g)] : 0; return place ? `${Math.round(placeOf({ top: place[0], bottom: place[1] }, place[2], part) * 100)}%` : undefined; };
}
