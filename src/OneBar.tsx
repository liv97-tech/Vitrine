import { CURVE, FADE, MOVE } from './motion';
import { hubOf, leaveHub } from './hubData';
import { quickClosed, quickPage } from './smartQuick';
import { Focusable, Navigation, Router } from '@decky/ui';
import { ReactNode, useEffect, useRef } from 'react';
import { openBattery, padRows, watchWifi, wifiKnown, wifiRows } from './barMenus';
import { TopBar as OldBar, Ring, Mirrored, Status, connections, openPower, openSettings, press, readStatus, topBarCss as oldCss } from './TopBar';
import { openDrop } from './DropMenu';
import { BatterySign, batteryName, batteryNow, useBattery } from './battery';
import { Small } from './Picture';
import { pauseAll, resumeAll, useProgress } from './downloads';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { barClearCss } from './barClear';
import { report } from './report';
import { getSettings, useSettings } from './settings';
import { grabFrame } from './frame';
import { Game, artFor, closeGame, currentPath, gameById, modalOpen, onSideMenu, openController, openPage, overGame, play, runningIds, underBar, usePoll } from './steam';
import { welcomeAnswers } from './Welcome';
import { select, shownTabs, toGames, watchBumpers } from './tabs';

/*
 * One bar for everything: the pages, Wi-Fi, controllers, your profile, Settings and Power in one row for LB and RB. On Home it slides
 * out of view when it hasn't been used for a while; the Home button, LB, RB or going up bring it back. The clock and the picture of
 * the Quick Access button stay.
 */

/** Marks a bar that is out of view. Only set by hand, so that drawing the bar again never changes it. */
const AWAY = 'data-away';
const barOf = (doc: Document = pageDoc()) => doc.querySelector<HTMLElement>('.scs-onebar');
let page: Document | null = null;
const pageDoc = () => page ?? document;
const inBar = (bar: Element) => !!bar.querySelector('.scs-focus');

let timer: ReturnType<typeof setTimeout> | undefined;
/** Shows the bar, and starts the wait anew. */
export function wake(bar = barOf()) {
  if (!bar) return;
  bar.removeAttribute(AWAY);
  clearTimeout(timer);
  const wait = getSettings().barHide;
  if (wait && bar.classList.contains('scs-hides')) timer = setTimeout(() => rest(bar), wait * 1000);
}
function rest(bar: HTMLElement) {
  if (!bar.isConnected) return;
  // A menu that hangs from the bar keeps it there.
  if (modalOpen() || bar.ownerDocument.querySelector('.scs-drop')) return wake(bar);
  if (inBar(bar) && !toGames(bar.closest('.scs-home'))) return wake(bar);
  hide(bar);
}
/** Out of the way while the same bar lies over everything. */
export function away(on: boolean) {
  const bar = barOf();
  if (!bar) return;
  if (on) bar.setAttribute(AWAY, ''); else wake(bar);
}
function hide(bar: HTMLElement) {
  clearTimeout(timer);
  if (getSettings().barHide && bar.classList.contains('scs-hides')) bar.setAttribute(AWAY, '');
}
/** Shows the bar with its first entry, Home, selected. */
function enter(bar: HTMLElement) {
  wake(bar);
  const first = () => { if (bar.isConnected && !inBar(bar)) select(bar.querySelector('.scs-tab')); };
  first();
  // Steam may still be handing the selection back from a menu or another page.
  [90, 260].forEach((ms) => setTimeout(first, ms));
}

// ---- the Home button ----

const MAIN = 1;
let wanted = 0;
let handled = 0;
const menuStore = (): any => (Router.WindowStore?.GamepadUIMainWindowInstance as any)?.MenuStore;

/** The Home button was pressed. True if the bar answers, false if Steam's menu should open. */
function answer(): boolean {
  const { oneBar, topBar, homeButton, home } = getSettings();
  if (!oneBar || !topBar || !homeButton || !home) return false;
  // Steam may ask more than once for the same press.
  if (Date.now() - handled < 300) return true;
  // While a game runs only Steam's own menu can lie over it.
  if (runningIds().length) { grabFrame(getSettings().pauseFrame || (getSettings().moments && overGame())); report('Home button', "Steam's menu, a game is running"); return false; }
  if (modalOpen()) { report('Home button', "Steam's menu, a window is open"); return false; }
  handled = Date.now();
  if (underBar() && hubOf()) { const there = barOf(); wanted = there ? 0 : handled; if (leaveHub()) { if (there) enter(there); return true; } wanted = 0; } // the page below a game goes, and the bar comes with the first entry selected
  const bar = underBar() ? barOf() : null;
  if (bar) {
    if (inBar(bar) && !bar.hasAttribute(AWAY)) { toGames(bar.closest('.scs-home')); hide(bar); }
    else enter(bar);
  } else {
    wanted = Date.now();
    const at = currentPath();
    (Router.WindowStore?.GamepadUIMainWindowInstance as any)?.Navigate?.('/library/home', true, false);
    // Not on a page that has the bar after all: then Steam's menu, rather than a button that does nothing.
    setTimeout(() => { if (wanted && !barOf()) { wanted = 0; report('Home button', `no bar after ${at}`); past(() => menuStore()?.OpenMainMenu?.()); } }, 1500);
  }
  report('Home button', 'opens the bar');
  return true;
}
let through = false;
/** Opens Steam's own menu, also where the bar would answer. */
export function past(open: () => void) { through = true; try { open(); } finally { setTimeout(() => { through = false; }, 400); } }

/** Lets the bar answer the Home button. The answer puts everything back. */
export function hookHomeButton(): () => void {
  let store: any;
  let undo: (() => void)[] = [];
  const attach = () => {
    const now = menuStore();
    if (!now || now === store) return;
    undo.forEach((f) => f());
    undo = [];
    store = now;
    for (const name of ['OpenMainMenu', 'OpenSideMenu', 'ToggleSideMenu']) {
      const was = now[name];
      if (typeof was !== 'function') continue;
      const own = Object.getOwnPropertyDescriptor(now, name);
      const mine = function (this: any, ...args: any[]) {
        const opens = name === 'OpenMainMenu' || (Number(args[0]) === MAIN && !(name === 'ToggleSideMenu' && Number(now.GetOpenSideMenu?.()) === MAIN));
        try { if (!through && !Number(now.GetOpenSideMenu?.()) && welcomeAnswers()) return undefined; } catch (e) { report('Welcome back', String(e)); }
        try { if (name === 'ToggleSideMenu') quickPage(now, args); } catch (e) { report('Quick Access button', String(e)); }
        try { if (opens && !through && answer()) return undefined; } catch (e) { report('Home button', String(e)); }
        return was.apply(this ?? now, args);
      };
      try {
        Object.defineProperty(now, name, { value: mine, configurable: true, writable: true, enumerable: own?.enumerable ?? false });
        undo.push(() => { if (own) Object.defineProperty(now, name, own); else delete now[name]; });
      } catch { /* what follows still hears it */ }
    }
    report('Home button', undo.length ? 'connected' : 'heard once the menu opens');
  };
  attach();
  const again = setInterval(attach, 3000);
  // A Steam that opens its menu in some other way: closed again at once.
  let last = 0;
  const off = onSideMenu((open) => { if (last === 2 && open !== 2) quickClosed(); last = open; if (open && !through && welcomeAnswers()) { menuStore()?.CloseSideMenus?.(); return; } if (open === MAIN && !through && answer()) menuStore()?.CloseSideMenus?.(); });
  return () => { clearInterval(again); clearTimeout(timer); off(); undo.forEach((f) => f()); };
}

// ---- the running game ----

const since = new Map<number, number>();
let known: Set<number> | null = null;
/** Remembers when a game started. One that was already running when the plugin came has no known start. */
export function watchStarts(): () => void {
  const look = () => {
    const now = runningIds();
    if (known) now.forEach((id) => { if (!known!.has(id)) since.set(id, Date.now()); });
    [...since.keys()].forEach((id) => { if (!now.includes(id)) since.delete(id); });
    known = new Set(now);
  };
  look();
  const t = setInterval(look, 5000);
  return () => { clearInterval(t); known = null; since.clear(); };
}
export function playing(g: Game): string {
  const from = since.get(g.appid);
  if (!from) return 'Running';
  const m = Math.floor((Date.now() - from) / 60000);
  return m < 1 ? 'Just started' : `Playing for ${m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`}`;
}
const openPause = (el: HTMLElement, g: Game) => openDrop(el, [
  { icon: 'play', label: 'Resume', run: () => play(g) },
  { icon: 'page', label: 'Game page', run: () => openPage(g) },
  { icon: 'gamepad', label: 'Controller settings', run: () => openController(g) },
  { icon: 'close', label: 'Close game', risky: true, run: () => closeGame(g) },
], { centre: true, head: { art: artFor(g).wide, plain: [], title: g.name, note: playing(g) } });

const openWifi = (el: HTMLElement) => (wifiKnown() ? openDrop(el, wifiRows(), { centre: true, wide: 32, live: wifiRows, watch: watchWifi }) : openSettings(el, connections));

/** The download that is running. `held` is asked for anew each time, as it changes while the menu is open. */
const openLoading = (el: HTMLElement, state: () => { held: boolean } | null, appid: number, more: () => void) => {
  const game = gameById(appid);
  // Finished while the card is open: there is nothing left to pause. The row keeps its place, so the selection does too.
  const rows = () => [
    !state() && game ? { key: 'hold', icon: 'page' as const, label: 'Game page', run: () => openPage(game) } : state()?.held ? { key: 'hold', icon: 'play' as const, label: 'Resume', stay: true, run: () => resumeAll(appid) } : { key: 'hold', icon: 'pause' as const, label: 'Pause', stay: true, run: pauseAll },
    { icon: 'download' as const, label: 'All downloads', run: more },
  ];
  openDrop(el, rows(), { centre: true, wide: 36, live: rows, loading: true });
};

/** As the button with three dots does it, so the page that fits opens here too. */
const openQuick = () => { try { const m = menuStore(); if (typeof m?.ToggleSideMenu === 'function') m.ToggleSideMenu(2); else Navigation.OpenQuickAccessMenu(); } catch (e) { report('Quick Access button', String(e)); } };

// ---- the bar ----

/** Entries that can be left out, besides the pages. */
export const extras = () => ['Wi-Fi', 'Controller', ...(batteryNow() ? ['Battery'] : []), 'My profile', 'Settings', 'Power'];

function Entry({ label, here, kind, open, children }: { label: string; here?: boolean; kind?: string; open: (el: HTMLElement) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Focusable ref={ref} noFocusRing className={`scs-tab scs-tb-go${here ? ' scs-here' : ''}${kind ? ` scs-e-${kind}` : ''}`} focusClassName="scs-focus" aria-label={label}
      onGamepadFocus={() => wake(ref.current?.closest<HTMLElement>('.scs-onebar') ?? undefined)}
      onActivate={() => { wake(); try { open(ref.current!); } catch (e) { console.error(`[Scarlett Shell] ${label}:`, e); } }} onOKActionDescription={here ? 'Back' : label}>
      {children}
      <span className="scs-e-name">{label}</span>
    </Focusable>
  );
}

const LEFT = 11, RIGHT = 12, UP = 9, DOWN = 10;

function OneBar({ here }: { here: string }) {
  const { tabsHidden, animations, barHide, barClear, corner } = useSettings();
  const battery = useBattery();
  const ref = useRef<HTMLDivElement>(null);
  const status = usePoll<Status>(() => readStatus(ref.current?.ownerDocument), 1000);
  const online = usePoll(() => navigator.onLine !== false, 2000);
  const live = usePoll(() => runningIds()[0] ?? 0, 1500);
  const progress = useProgress();
  const loading = progress?.appid ? gameById(progress.appid) : null; // its picture goes into the ring
  const latest = useRef(progress);
  latest.current = progress;
  const homeOf = () => ref.current?.closest<HTMLElement>('.scs-home');
  const hides = here === 'Home';

  useEffect(() => {
    const bar = ref.current!, home = homeOf(), doc = bar.ownerDocument;
    page = doc;
    if (hides && Date.now() - wanted < 4000) setTimeout(() => enter(bar), 60);
    wanted = 0;
    wake(bar);
    // A mouse finds it where it went.
    const mouse = (e: MouseEvent) => { if (e.clientY < doc.defaultView!.innerHeight * 0.1 && (e.movementX || e.movementY)) wake(bar); };
    doc.addEventListener('mousemove', mouse);
    const off = home ? watchBumpers(home) : undefined;
    return () => { off?.(); doc.removeEventListener('mousemove', mouse); clearTimeout(timer); };
  }, []);
  useEffect(() => { if (ref.current) wake(ref.current); }, [barHide]);

  const shown = (label: string) => !tabsHidden.includes(label);
  const pads = status.before.filter((x) => x.kind === 'pad');
  const face = status.after.find((x) => x.kind === 'face');
  const game = live ? gameById(live) : null;
  const click = (at: number) => press(ref.current!.ownerDocument, at);
  const [home, ...pages] = shownTabs(tabsHidden, here, true);

  const move = (way: number): boolean => {
    const all = Array.from(ref.current?.querySelectorAll('.scs-tab, .scs-one-qam') ?? []);
    const at = all.findIndex((x) => x.classList.contains('scs-focus'));
    return at >= 0 && select(all[(at + way + all.length) % all.length]);
  };
  // Steam takes any answer but `false` to mean that the direction has been dealt with.
  const direction = (e: any): boolean => {
    wake(ref.current!);
    const b = e?.detail?.button;
    if (b === LEFT || b === RIGHT) return move(b === LEFT ? -1 : 1);
    return b === UP || (b === DOWN && toGames(homeOf()));
  };
  const tab = (t: typeof home) => (
    <Entry key={t.label} label={t.label} here={t.label === here} open={(el) => (t.label === here ? toGames(homeOf()) : t.label === 'Downloads' && progress?.steam ? openLoading(el, () => (latest.current?.appid === progress.appid ? latest.current : null), progress.appid, t.open) : t.open())}>
      {t.label === 'Downloads' && progress && <Ring part={progress.part} held={progress.held} />}
      <Icon name={t.icon} />
      {t.label === 'Downloads' && loading && <Small key={loading.appid} className="scs-one-load" sources={artFor(loading).tall} />}
    </Entry>
  );
  const plain = (label: string, icon: IconName, open: (el: HTMLElement) => void) => shown(label) && <Entry label={label} open={open}><Icon name={icon} /></Entry>;
  return (
    <Focusable ref={ref} className={`scs-topbar scs-onebar${hides ? ' scs-hides' : ''}${animations ? '' : ' scs-quiet'}`} flow-children="row" onGamepadDirection={direction as any}
      onCancelButton={(() => toGames(homeOf())) as any} onCancelActionDescription={here === 'Downloads' ? 'Back' : 'Back to games'}>
      <style>{barClearCss(barClear)}</style>
      {/* Steam's browser keeps the old shape of blurred glass when only its corners change, so these two are made anew. */}
      <div key={`time ${corner}`} className="scs-one-time">{status.time}</div>
      <div className="scs-dock">
        {tab(home)}
        {game && <Entry key="game" label={game.name} open={(el) => openPause(el, game)}><Icon name="play" /></Entry>}
        {pages.map(tab)}
        <span className="scs-one-line" />
        {plain('Wi-Fi', online ? 'wifi' : 'nowifi', openWifi)}
        {shown('Controller') && pads.map((x, i) => <Entry key={`pad ${i}`} label="Controller" kind="own" open={(el) => { const rows = padRows(); if (rows.length) openDrop(el, rows, { centre: true, wide: 28 }); else click(x.at); }}><Mirrored item={{ ...x, opens: false }} press={() => {}} /></Entry>)}
        {battery && shown('Battery') && <Entry label={batteryName(battery)} open={openBattery}><BatterySign b={battery} /></Entry>}
        {plain('Settings', 'settings', openSettings)}
        {face && shown('My profile') && <Entry label="My profile" kind="own" open={() => click(face.at)}><img className="scs-one-face" src={face.src} alt="" draggable={false} /></Entry>}
        {plain('Power', 'power', (el) => openPower(el, true))}
      </div>
      <Focusable key={`dots ${corner}`} noFocusRing className="scs-one-qam" focusClassName="scs-focus" aria-label="Quick Access" onGamepadFocus={() => wake(ref.current ?? undefined)}
        onActivate={() => { wake(); openQuick(); }} onOKActionDescription="Quick Access"><i /><i /><i /></Focusable>
    </Focusable>
  );
}

/** The bar's looks for another window. */
export const barCss = () => topBarCss + barClearCss(getSettings().barClear);

/** The bar that the settings ask for. */
export function TopBar({ here = 'Home' }: { here?: string }) {
  const { oneBar, topBar } = useSettings();
  return oneBar && topBar ? <OneBar here={here} /> : <OldBar here={here} />;
}

export const topBarCss = `${oldCss}
.scs-topbar.scs-onebar { background: none; padding: 0; height: 0; display: block; animation: none; z-index: 6; }
.scs-one-time { position: absolute; left: 2.125em; top: .75em; height: 3.375em; box-sizing: border-box; padding: 0 1.35em; display: flex; align-items: center; border-radius: min(1.6875em, var(--scs-pill-r, 99px)); font-size: 1.6em; line-height: 1.5; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums;
  background: var(--scs-sheen,) var(--scs-pill); backdrop-filter: var(--scs-pill-blur); box-shadow: var(--scs-pill-rim), 0 .5em 1.875em rgba(0,0,0,var(--scs-pill-shade)); }
.scs-one-time:empty { display: none; }
/* Quick Access: the three dots of its button, on a glass pill in the corner the panel comes from. As tall as the bar. Right of the last icon, and for a mouse. */
.scs-one-qam { position: absolute; right: 3.4em; top: 1.2em; width: 7.4em; height: 5.4em; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: .65em; border-radius: min(2.7em, var(--scs-pill-r, 99px));
  background: var(--scs-sheen,) var(--scs-pill); backdrop-filter: var(--scs-pill-blur); box-shadow: var(--scs-pill-rim), 0 .8em 3em rgba(0,0,0,var(--scs-pill-shade)); transition: opacity .14s ease-out; }
.scs-one-qam:hover { background: var(--scs-sheen,) linear-gradient(rgba(255,255,255,.12), rgba(255,255,255,.12)), var(--scs-pill); } .scs-one-qam.scs-focus { background: var(--scs-select); box-shadow: var(--scs-select-rim); }
.scs-one-qam { cursor: pointer; } .scs-one-qam i { width: .62em; height: .62em; border-radius: 50%; background: #fff; }
.scs-dock { position: absolute; left: 50%; top: 1.2em; translate: -50% 0; display: flex; align-items: center; gap: .2em; padding: .6em .6em; border-radius: min(3.2em, var(--scs-pill-r, 99px)); white-space: nowrap;
  background: var(--scs-sheen,) var(--scs-pill); backdrop-filter: var(--scs-pill-blur); box-shadow: var(--scs-pill-rim), 0 .8em 3em rgba(0,0,0,var(--scs-pill-shade)); transition: transform ${MOVE} ${CURVE}, opacity .14s ease-out; will-change: transform; }
.scs-onebar[${AWAY}] .scs-dock { transform: translateY(-9em); opacity: 0; pointer-events: none; transition: transform ${FADE} ease-in, opacity ${FADE} ease-in; }
.scs-quiet .scs-dock { transition: none !important; }
.scs-one-line { width: 1em; }
.scs-dock .scs-tab { width: 5em; height: 4.2em; border-radius: min(2.1em, var(--scs-pill-r, 99px)); flex: none; } .scs-dock .scs-tab > svg { width: var(--scs-mark, 2.4em); height: var(--scs-mark, 2.4em); opacity: var(--scs-lit, .85); filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); } .scs-dock .scs-tab.scs-focus > svg { filter: none; } .scs-dock .scs-tab.scs-focus { transform: none; } .scs-dock .scs-tab.scs-focus > svg { opacity: 1; }
/* Always a circle inside the ring, which stays round in an entry that is wider than high. */
.scs-one-load { position: absolute; left: 50%; top: 50%; translate: -50% -50%; height: 70%; width: auto; aspect-ratio: 1; border-radius: 50%; object-fit: cover; object-position: center 18%; opacity: 0; transition: opacity .14s ease-out; } .scs-one-load.scs-ready { opacity: 1; }
.scs-dock .scs-tab > .scs-loop { width: 100%; height: 100%; opacity: 1; } .scs-dock .scs-tab:has(.scs-loop) { --scs-mark: 1.9em; }
/* Selected while something downloads: the ring itself is the selection. The usual wide pill around a round ring gave two outlines that don't match. */
body .scs-dock .scs-tab.scs-tab:has(.scs-loop):is(.scs-focus, [data-open]) { background: none; box-shadow: none; }
.scs-dock .scs-tab > .scs-loop, .scs-dock .scs-tab > .scs-one-load { transition: scale .14s ease-out, opacity .14s ease-out; }
.scs-dock .scs-tab:is(.scs-focus, [data-open]) > :is(.scs-loop, .scs-one-load) { scale: 1.17; }
.scs-dock .scs-tab:is(.scs-focus, [data-open]) > .scs-loop { filter: drop-shadow(0 0 .5em rgba(255,255,255,.45)) !important; }
.scs-dock .scs-tab:is(.scs-focus, [data-open]) > .scs-loop circle { stroke: rgba(255,255,255,.38); fill: rgba(255,255,255,.16); } .scs-dock .scs-tab:is(.scs-focus, [data-open]) > .scs-loop .scs-loop-part { stroke: #fff; fill: none; }
.scs-dock .scs-tab::after { bottom: -.35em; width: .5em; height: .5em; margin-left: -.25em; background: var(--scs-accent); } .scs-dock .scs-tab.scs-focus::after { opacity: 0; } .scs-dock:not(:has(.scs-focus)) .scs-here::after { opacity: 1; }
body:has(.scs-drop) .scs-dock .scs-tab[data-open] { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); } body:has(.scs-drop) .scs-dock .scs-tab[data-open] { --scs-lit: 1; } body:has(.scs-drop) .scs-dock .scs-here::after { opacity: 0; }
/* Steam's own controller icon and your picture keep their colours, so they get a ring instead of a filled circle. */
.scs-dock .scs-e-own { width: auto; min-width: 5em; border-radius: min(2.1em, var(--scs-pill-r, 99px)); } .scs-dock .scs-e-own.scs-focus { background: var(--scs-select); color: #fff; box-shadow: var(--scs-select-rim); }
.scs-e-own .scs-tb-item { min-width: 0; height: auto; padding: 0 .9em; } .scs-one-face { width: 2.8em; height: 2.8em; border-radius: 50%; object-fit: cover; display: block; }
.scs-e-name { position: absolute; left: 50%; top: calc(100% + .75em); transform: translate(-50%, -.4em); font-size: 1.4em; line-height: 1.3; font-weight: 600; color: #fff; text-shadow: 0 1px 5px rgba(0,0,0,.9); opacity: 0; transition: opacity .1s, transform .14s ease-out; pointer-events: none; max-width: 16em; overflow: hidden; text-overflow: ellipsis; }
.scs-focus > .scs-e-name { opacity: 1; transform: translate(-50%, 0); }
body:has(.scs-drop) .scs-e-name { opacity: 0 !important; }
.scs-lib:has(.scs-onebar) { padding-top: 9.8em; }
`;
