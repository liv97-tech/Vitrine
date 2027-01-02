import { dropFrame, grabFrame } from './frame';
import { keepMoment } from './moments';
import { report } from './report';
import { toneOf } from './tone';
import { getSettings } from './settings';
import { frontGame, onSideMenu, overGame } from './steam';

/*
 * Frosted glass over a running game. One window can't blur what lies in another, so Quick Access gets the game as it was when it
 * opened: blurred once, kept as a tiny picture, and laid behind the panel exactly where the game is. Nothing is worked out again after that.
 */
interface Frost { css: string; ratio: number; tone: number }
let now: Frost | null = null, turn = 0;
export const frostNow = () => now;
let told: () => void = () => {};
/** Whoever draws the panel hears at once when the picture comes or goes. */
export const onFrost = (f: () => void) => { told = f; };
const put = (f: Frost | null) => { if (now === f) return; now = f; try { told(); } catch { /* the window is gone */ } };

const WIDE = 480;
async function blurred(url: string): Promise<Frost> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const ratio = img.naturalWidth / img.naturalHeight || 16 / 9, c = document.createElement('canvas');
  c.width = WIDE; c.height = Math.round(WIDE / ratio);
  const g = c.getContext('2d')!, edge = 24;
  g.filter = 'blur(9px) saturate(1.45) brightness(.72)';
  // First a little larger, as edges blur into nothing; then in its true place over that.
  g.drawImage(img, -edge, -edge, c.width + 2 * edge, c.height + 2 * edge);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { css: `url("${c.toDataURL('image/jpeg', 0.86)}")`, ratio, tone: toneOf(c) };
}

export function watchFrost(): () => void {
  const off = onSideMenu((side) => {
    const mine = ++turn;
    if (side !== 2) { put(null); return; }
    const { quickFrost, floatQuick } = getSettings(), id = frontGame(), frosted = quickFrost && floatQuick, moments = getSettings().moments && overGame();
    if (!id || !(frosted || moments)) return;
    const from = Date.now();
    grabFrame(true).then(async (url) => {
      if (!url) return;
      const [frost] = await Promise.all([frosted ? blurred(url) : null, moments && keepMoment(id, url)]);
      dropFrame();
      if (!frost) return;
      if (mine !== turn) return;
      put(frost);
      report('Frosted glass', `ready after ${Date.now() - from} ms`);
    }).catch((e) => report('Frosted glass', String(e)));
  });
  return () => { off(); turn++; put(null); };
}
