import { useEffect } from 'react';
import { powerNow } from './power';
import { Game, artFor, runningIds } from './steam';

/*
 * The covers of the rows to come are fetched before you get there: rushing down a library for the first time showed up to 18 empty ones at
 * once. A few at a time and only once you rest for a moment, so that what is on the screen comes first. Steam keeps them from then on.
 */
const WAIT = 700, LANES = 4;
export const AHEAD = 90;
const asked = new Set<string>();

/** Which are still to be fetched: from `from` on, in the order you would meet them. */
export const toFetch = <T>(games: T[], from: number, known: (g: T) => boolean): T[] => games.slice(from, from + AHEAD).filter((g) => !known(g));

export function useAhead(games: Game[], from: number) {
  useEffect(() => {
    let done = false;
    const under = new Set<HTMLImageElement>();
    const begin = () => {
      if (done || powerNow().rest || runningIds().length) return;
      const list = toFetch(games, from, (g) => asked.has(String(g.appid)));
      const next = () => {
        const g = done ? undefined : list.shift();
        if (!g) return;
        const sources = artFor(g).tall, img = new Image();
        let i = 0;
        under.add(img);
        const over = () => { under.delete(img); if (done) return; asked.add(String(g.appid)); next(); };
        img.onload = over;
        img.onerror = () => { if (done) return; i += 1; if (sources[i]) img.src = sources[i]; else over(); };
        if (sources[0]) img.src = sources[0]; else over();
      };
      for (let n = 0; n < LANES; n += 1) next();
    };
    const timer = setTimeout(begin, WAIT);
    return () => { done = true; clearTimeout(timer); under.forEach((img) => { img.onload = img.onerror = null; }); under.clear(); };
  }, [games, from]);
}
