import { useSyncExternalStore } from 'react';
import { heroFor, logoFor } from './hero';
import { report } from './report';
import { getSettings } from './settings';
import { Game, currentPath, gameById, goHome, modalOpen, remember, runningIds } from './steam';

/*
 * A game's artwork, drawn over Steam while the game starts and again when it closes, so the pages Steam steps
 * through in between are never seen. It lets go early whenever Steam may have something to say or ask.
 */

export interface Curtain { game: Game; hero: string | null; logo: string | null; instant: boolean; leaving: boolean; loading: boolean; key: number }

const HOME = '/library/home';
const RUNNING = '/apprunning';
const FADE_IN = 160;
const FADE_OUT = 250;

let now: Curtain | null = null;
let count = 0;
const listeners = new Set<() => void>();
const set = (c: Curtain | null) => { now = c; listeners.forEach((l) => l()); };
export const useCurtain = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now);

function raise(game: Game, instant: boolean): number {
  const key = ++count;
  set({ game, hero: null, logo: null, instant, leaving: false, loading: false, key });
  heroFor(game).then((h) => { if (now?.key === key && h && !h.soft) set({ ...now, hero: h.url }); });
  if (!instant && getSettings().intro) logoFor(game).then((logo) => { if (now?.key === key && logo) set({ ...now, logo }); });
  return key;
}
const up = (key: number) => now?.key === key && !now.leaving;
export function drop(key = now?.key) {
  if (key === undefined || !up(key)) return;
  set({ ...now!, leaving: true });
  setTimeout(() => { if (now?.key === key) set(null); }, getSettings().animations ? FADE_OUT + 50 : 0);
}

const letGo = (why: string) => { if (now && !now.leaving) report('Loading screen', `let go: ${why}`); drop(); };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- starting ----

let started: number | null = null; // the game last seen starting, for clients that leave its number out when it ends

let gameWindow: number | null = null; // the game whose own window was last seen in front
let page: Document | null = null;
export const setPage = (doc: Document | null) => { page = doc; };

/** What Steam's loading screen shows in the middle, under the artwork: its spinner. Null if there is nothing small there. */
function steamsSpinner(): Element | null {
  const win = page?.defaultView;
  if (!page || !win) return null;
  const middle = page.elementsFromPoint(win.innerWidth / 2, win.innerHeight / 2);
  return middle.find((el) => { const w = el.getBoundingClientRect().width; return w > 8 && w < win.innerWidth * 0.4; }) ?? null;
}

async function opening(game: Game) {
  started = game.appid;
  if (!getSettings().curtain || (now?.game.appid === game.appid && !now.leaving)) return;
  const dialogBefore = modalOpen();
  gameWindow = null;
  const key = raise(game, false);
  const asks = () => !dialogBefore && modalOpen();
  const onLoadingScreen = () => currentPath().startsWith(RUNNING);
  // Steam also steps onto the game's page while the game is on its way, before or instead of its loading screen.
  const onItsPage = () => currentPath().startsWith(`/library/app/${game.appid}`) && runningIds().includes(game.appid);

  // Until Steam gets to its loading screen. If it doesn't, it may be busy with something you should see.
  let t = 0;
  for (; t < 8000 && up(key) && !asks() && !onLoadingScreen() && !onItsPage(); t += 100) {
    await wait(100);
    if (t === 900 && up(key)) set({ ...now!, loading: true });
  }
  if (!up(key)) { comeBack(game); return; }
  if (asks() || !(onLoadingScreen() || onItsPage())) { report('Loading screen', asks() ? 'a dialog came up' : 'not reached'); drop(key); comeBack(game); return; }
  set({ ...now!, loading: true });
  await hold(game, key, asks);
}

/** Keeps the cover for as long as there is only Steam's loading screen, or the game's page, underneath. */
async function hold(game: Game, key: number, asks: () => boolean) {
  const onLoadingScreen = () => currentPath().startsWith(RUNNING);
  const onItsPage = () => currentPath().startsWith(`/library/app/${game.appid}`) && runningIds().includes(game.appid);

  // On it: the artwork and spinner replace Steam's, for as long as Steam shows its own.
  let had = false;
  let why = 'two minutes passed';
  let beside = 0; // how long only the game's page has been underneath
  let t = 0;
  for (; t < 120000 && up(key); t += 100) {
    await wait(100);
    if (asks()) { why = 'a dialog came up'; break; }
    if (gameWindow === game.appid) { why = "the game's window opened"; await wait(1200); break; }
    if (!onLoadingScreen()) {
      if (!onItsPage()) { why = 'you left it'; break; }
      // On a desktop Steam doesn't say whose window came to the front, only that its own no longer is.
      if (page && !page.hasFocus()) { why = 'another window came to the front'; await wait(2200); break; }
      if ((beside += 100) >= 25000) { why = "the game's window didn't open"; break; }
      continue;
    }
    if (t < 600 || t % 500) continue;
    if (steamsSpinner()) had = true;
    else if (had) { why = "Steam's spinner went away"; break; }
  }
  if (up(key)) report('Loading screen', `left after ${Math.round(t / 1000)} s: ${why}`);
  const cut = !up(key) || why === 'a dialog came up';
  drop(key);
  if (cut) comeBack(game);
}

/** After it had to make way for something of Steam's: back over the loading screen, which would otherwise be black. */
async function comeBack(game: Game) {
  let bare = 0;
  for (let t = 0; t < 90000 && getSettings().curtain; t += 200) {
    await wait(200);
    if (now && !now.leaving) return; // another start, or the end of this game
    if (gameWindow === game.appid) return;
    const loading = currentPath().startsWith(RUNNING);
    if (!loading && t > 10000 && !runningIds().includes(game.appid)) return;
    bare = loading && !modalOpen() && steamsSpinner() ? bare + 200 : 0;
    if (bare < 800) continue;
    const key = raise(game, false);
    set({ ...now!, loading: true });
    report('Loading screen', 'covered again');
    hold(game, key, modalOpen);
    return;
  }
}

/** Starts a game once its artwork covers the screen, so Steam changes pages behind it. */
let begun = { id: 0, at: 0 };
export function launch(game: Game, run: () => void) {
  if (begun.id === game.appid && Date.now() - begun.at < 2000) return; // pressed twice
  begun = { id: game.appid, at: Date.now() };
  if (!getSettings().curtain) { run(); return; }
  opening(game);
  setTimeout(run, getSettings().animations ? FADE_IN + 25 : 0);
}

// ---- closing ----

async function closing(appid: number) {
  const s = getSettings();
  const path = currentPath();
  // Only when Steam is showing the game, or its page. If you were doing something else, that stays.
  const there = path.startsWith(RUNNING) || path === `/library/app/${appid}` || path.startsWith(`/library/app/${appid}/`);
  if (!s.returnHome || !there || runningIds().some((id) => id !== appid)) return;
  const game = gameById(appid);
  remember(appid);
  const key = s.curtain && game ? raise(game, true) : null;
  let home = 0;
  let asked = -1000;
  // Steam puts the game's page back a moment after the game ends, so Home has to hold for a while before this is done.
  for (let t = 0; t < 6000 && home < 700; t += 50) {
    await wait(50);
    if (runningIds().some((id) => id !== appid) || (t > 3000 && runningIds().includes(appid))) break; // something started again
    const p = currentPath();
    if (p.startsWith(HOME)) { home += 50; continue; }
    home = 0;
    const onGame = p.startsWith(`/library/app/${appid}`) || (p.startsWith(RUNNING) && t >= 600);
    if (!onGame) { if (!p.startsWith(RUNNING)) break; continue; } // you went somewhere yourself
    if (t - asked >= 400) { asked = t; goHome(); }
  }
  if (key !== null) drop(key);
}

// ---- Steam's announcements ----

/** Steps of a launch that show something, or ask something. */
// All of them also come by on ordinary starts, for a moment and with nothing to see: they count once they last.
const PASSING = 'RunningInstallScript';
const ASKS = /^(Show(?!NoControllerConfig)\w+|ProcessingShaderCache|Downloading\w+)$/;
const OVER = /^(Failed|Cancelled)$/;

export function watchGames(): () => void {
  const client = (window as any).SteamClient;
  const stops: (() => void)[] = [];
  let passing = 0;
  stops.push(() => clearTimeout(passing));
  const on = (register: () => any) => {
    try {
      const handle = register();
      stops.push(() => (handle?.unregister ?? handle?.Unregister)?.call(handle));
    } catch (e) { console.warn('[Scarlett Shell] one of Steam\'s game events is missing:', e); }
  };
  on(() => client.GameSessions.RegisterForAppLifetimeNotifications((n: any) => {
    const appid = (Number(n?.unAppID) >>> 0) || started;
    if (!appid) return;
    if (n.bRunning) started = appid; else closing(appid);
  }));
  on(() => client.System.UI.RegisterForFocusChangeEvents((e: any) => {
    const appid = Number(e?.focusedApp?.appid) >>> 0;
    if (appid && appid === now?.game.appid) gameWindow = appid;
  }));
  on(() => client.Apps.RegisterForGameActionStart((_: number, id: string, action: string) => {
    const game = action === 'LaunchApp' ? gameById(id) : null;
    if (game && !runningIds().includes(game.appid)) opening(game);
  }));
  const lasts = (step: string) => {
    clearTimeout(passing);
    const key = now?.key;
    passing = window.setTimeout(() => { if (key !== undefined && now?.key === key) letGo(`Steam's step ${step}, for long`); }, step === PASSING ? 8000 : 1500);
  };
  const names = (args: unknown[]) => args.filter((a): a is string => typeof a === 'string' && /^[A-Z][A-Za-z]+$/.test(a));
  on(() => client.Apps.RegisterForGameActionTaskChange((...args: unknown[]) => {
    const steps = names(args);
    if (steps.length) clearTimeout(passing); // on to the next one
    const over = steps.find((a) => OVER.test(a)), step = steps.find((a) => a === PASSING || ASKS.test(a));
    if (over) letGo(`Steam's step ${over}`); else if (step) lasts(step);
  }));
  // Steam also "asks" for steps with nothing to see. A real question comes with a dialog, and that is noticed at once.
  on(() => client.Apps.RegisterForGameActionUserRequest((...args: unknown[]) => lasts(names(args).slice(-1)[0] ?? 'question')));
  on(() => client.Apps.RegisterForGameActionShowError(() => letGo('an error of Steam')));
  on(() => client.Apps.RegisterForGameActionShowUI(() => letGo('Steam shows something')));
  return () => { stops.forEach((s) => { try { s(); } catch { /* already gone */ } }); set(null); };
}
