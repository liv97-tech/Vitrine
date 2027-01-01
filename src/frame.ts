import { callable } from '@decky/api';
import { report } from './report';
import { getSettings } from './settings';

/** The game as it was when the menu opened, for the blurred background behind it. The helper that asks SteamOS for it is main.py. */
const ask = callable<[], { url: string; way: string }>('frame');
const forget = callable<[], void>('forget');

let asked = 0, last: Promise<string> = Promise.resolve('');
/** Asks once per opening, however often it is called. */
export function grabFrame(wanted = getSettings().pauseFrame): Promise<string> {
  if (!wanted) return Promise.resolve('');
  if (Date.now() - asked < 1200) return last;
  const from = (asked = Date.now());
  return (last = (async () => {
    try {
      const r = await ask();
      report('Picture of the game', `${r?.way ?? 'no answer'}, ${Date.now() - from} ms`);
      return r?.url ?? '';
    } catch (e) { report('Picture of the game', String(e)); return ''; }
  })());
}
export const dropFrame = () => { asked = 0; forget().catch(() => { /* gone with the menu anyway */ }); };
