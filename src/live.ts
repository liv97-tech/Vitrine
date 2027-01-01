import { callable } from '@decky/api';
import { report } from './report';
import { getSettings } from './settings';
import { currentPath } from './steam';

/*
 * The running game itself behind the pause menu, blurred by gamescope, SteamOS's own compositor. It is there at once and goes on moving,
 * where a picture of it takes a second or two. Steam's own window lies in between and has to let it through, so the first time the whole
 * screen is looked at once: if the game can't be seen, the picture is used from then on, until Steam changes.
 */
const blur = callable<[boolean], boolean>('blur');
const whole = callable<[], string>('whole');
const KEY = 'scarlett-shell-live';
const steam = () => String((window as any).CLSTAMP ?? '?');
const told = (): boolean | undefined => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v.steam === steam() ? v.seen : undefined; } catch { return undefined; } };
const tell = (seen: boolean) => { try { localStorage.setItem(KEY, JSON.stringify({ steam: steam(), seen })); } catch { /* looked at again next time */ } report('Game behind the menu', seen ? 'live' : 'hidden by Steam, a picture instead'); };
const lookAgain = () => { try { localStorage.removeItem(KEY); } catch { /* never mind */ } };

let turn = 0, on = false, again: ReturnType<typeof setInterval> | undefined;
/** True once the game is blurred. Only when the game is what lies behind the menu, not a page of Steam's. */
export async function goLive(): Promise<boolean> {
  const s = getSettings(), mine = ++turn;
  if (!s.pauseLive) lookAgain(); // switched off and on again: another try
  if (!s.pauseFrame || !s.pauseLive || told() === false || !currentPath().startsWith('/apprunning')) return false;
  try {
    on = true;
    const done = await blur(true);
    if (mine !== turn) return false;
    if (!done) { on = false; report('Game behind the menu', 'SteamOS did not take the blur'); return false; }
    // Steam may set the same thing back while its menu opens.
    setTimeout(() => { if (on && mine === turn) blur(true).catch(() => { /* once was enough, then */ }); }, 400);
    clearInterval(again);
    again = setInterval(() => { blur(true).catch(() => { /* it ends by itself, then */ }); }, 5000);
    if (told()) report('Game behind the menu', 'live');
    return true;
  } catch (e) { on = false; report('Game behind the menu', String(e)); return false; }
}
export function endLive() {
  turn++;
  clearInterval(again);
  if (!on) return;
  on = false;
  blur(false).catch(() => { /* it ends by itself after a few seconds */ });
}

/** How much there is to see at the lower left, where no menu is: 0 for one plain colour. */
async function busy(url: string): Promise<number> {
  const img = new Image();
  img.crossOrigin = 'anonymous'; img.src = url;
  await img.decode();
  const c = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight;
  c.width = 32; c.height = 12;
  const g = c.getContext('2d')!;
  g.drawImage(img, w * 0.03, h * 0.74, w * 0.5, h * 0.14, 0, 0, 32, 12);
  const d = g.getImageData(0, 0, 32, 12).data, v: number[] = [];
  for (let i = 0; i < d.length; i += 4) v.push(d[i], d[i + 1], d[i + 2]);
  let most = 0;
  for (let k = 0; k < 3; k++) { const x = v.filter((_, i) => i % 3 === k), mean = x.reduce((a, b) => a + b, 0) / x.length; most = Math.max(most, Math.sqrt(x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length)); }
  return most;
}
/** Whether the game is really to be seen. `picture` is the game alone. Undecided (true) where the game itself shows next to nothing there. */
export async function seen(picture: string): Promise<boolean> {
  if (told() !== undefined) return told()!;
  const mine = turn;
  try {
    const game = await busy(picture);
    if (game < 18 || mine !== turn) return true;
    const url = await whole();
    if (!url || mine !== turn) return true;
    const all = await busy(url);
    report('Seen behind the menu', `${Math.round(all)} of ${Math.round(game)}`);
    if (mine !== turn) return true;
    tell(all > game * 0.12);
    return all > game * 0.12;
  } catch (e) { report('Seen behind the menu', String(e)); return true; }
}
