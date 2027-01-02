import { Navigation } from '@decky/ui';
import { batteryHtml, batteryName, batteryNow } from './battery';
import { colorCss } from './colors';
import { Row, dropCss, powerRows } from './DropMenu';
import { IconName, shapes } from './icons';
import { run, titles } from './menuWindow';
import { away, barCss, playing } from './OneBar';
import { batteryRows, batteryTop, padRows, watchWifi, wifiKnown, wifiRows } from './barMenus';
import { Item, Status, connections, press, readStatus, settingsPage } from './TopBar';
import { Over, OverEntry, OverModel, overBar, overCss } from './overBar';
import { dropFrame, grabFrame } from './frame';
import { endLive, goLive, seen } from './live';
import { resting } from './guard';
import { keepMoment } from './moments';
import { report } from './report';
import { getSettings, onSettings } from './settings';
import { Game, artFor, closeGame, gameById, front, frontGame, onAnyMenu, openController, openPage, overGame, play, runningIds } from './steam';
import { panelCss } from './styles';
import { barClearCss } from './barClear';
import { kind, pauseHints } from './signs';
import { shownTabs } from './tabs';
import { cover, menuDocument } from './windows';

/** The one bar over a running game, in the window of Steam's own menu. What it looks like and does there is in overBar. */

const MAIN = 1;
const NAME = '__scarlettShellBar';
const svg = (name: IconName) => `<svg viewBox="0 0 24 24" fill="currentColor">${shapes[name]}</svg>`;
const absolute = (src: string) => { try { return new URL(src, window.location.href).href; } catch { return src; } };
const quoted = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const padHtml = (x: Item) => (x.pieces.length ? `<div class="scs-tb-item scs-tb-pad"><div class="scs-tb-copy" style="width:${x.w}px;height:${x.h}px">${x.pieces.map((p) => (p.html
  ? `<span style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;transform:${p.turn}">${p.html}</span>`
  : `<span style="left:${p.x}px;top:${p.y}px;height:${p.h}px;line-height:${p.h}px;font-size:${p.size}px">${quoted(p.text ?? '')}</span>`)).join('')}</div></div>` : svg('gamepad'));

interface Built { model: OverModel; act: Map<string, () => void>; /** Choices after which the menu stays. */ stay: Set<string> }
function build(g: Game, status: Status, doc: Document): Built {
  const { tabsHidden, animations } = getSettings(), battery = batteryNow();
  const act = new Map<string, () => void>(), stay = new Set<string>();
  const entries: OverEntry[] = [];
  const add = (key: string, label: string, html: string, go?: () => void, more: Partial<OverEntry> = {}) => { entries.push({ key, label, html, ...more }); if (go) act.set(key, go); };
  const menu = (key: string, label: string, html: string, rows: Row[], more: Partial<OverEntry>) => {
    add(key, label, html, undefined, { ...more, rows: rows.map((r) => ({ key: r.key ?? r.label, icon: svg(r.icon), label: r.label, note: r.note, risky: r.risky })) });
    rows.forEach((r) => { const at = `${key}/${r.key ?? r.label}`; act.set(at, r.run); if (r.stay) stay.add(at); });
  };
  const shown = (label: string) => !tabsHidden.includes(label);
  const [home, ...pages] = shownTabs(tabsHidden, 'Home', true);
  add('Home', home.label, svg(home.icon), home.open);
  add('game', g.name, svg('play'), undefined, {
    head: { art: artFor(g).wide.map(absolute), title: g.name, note: playing(g) },
    rows: [{ key: 'resume', icon: svg('play'), label: 'Resume' }, { key: 'page', icon: svg('page'), label: 'Game page' }, { key: 'pad', icon: svg('gamepad'), label: 'Controller settings' }, { key: 'close', icon: svg('close'), label: 'Close game', risky: true }],
  });
  act.set('game/resume', () => play(g)); act.set('game/page', () => openPage(g)); act.set('game/pad', () => openController(g)); act.set('game/close', () => closeGame(g));
  pages.forEach((t) => add(t.label, t.label, svg(t.icon), t.open));
  const line = entries.length;
  if (shown('Wi-Fi')) {
    const sign = svg(navigator.onLine === false ? 'nowifi' : 'wifi');
    if (wifiKnown()) menu('wifi', 'Wi-Fi', sign, wifiRows(), { live: true, wide: 32 }); else add('wifi', 'Wi-Fi', sign, connections);
  }
  if (shown('Controller')) status.before.filter((x) => x.kind === 'pad').forEach((x, i) => {
    const rows = padRows();
    if (rows.length) menu(`pad${i}`, 'Controller', padHtml(x), rows, { own: true, wide: 28 }); else add(`pad${i}`, 'Controller', padHtml(x), () => press(doc, x.at), { own: true });
  });
  const face = status.after.find((x) => x.kind === 'face');
  if (battery && shown('Battery')) menu('battery', batteryName(battery), `<span class="scs-bat-box">${batteryHtml(battery)}</span>`, batteryRows(), { live: true, wide: 28, top: batteryTop() });
  if (shown('Settings')) add('settings', 'Settings', svg('settings'), settingsPage);
  if (face?.src && shown('My profile')) add('me', 'My profile', `<img class="scs-one-face" src="${quoted(absolute(face.src))}" alt="">`, () => press(doc, face.at), { own: true });
  if (shown('Power')) {
    const rows = powerRows(doc.documentElement);
    add('power', 'Power', svg('power'), undefined, { rows: rows.map((r) => ({ key: r.label, icon: svg(r.icon), label: r.label, risky: r.risky })) });
    rows.forEach((r) => act.set(`power/${r.label}`, r.run));
  }
  add('quick', 'Quick Access', '', () => { const m = front()?.MenuStore; if (typeof m?.ToggleSideMenu === 'function') m.ToggleSideMenu(2); else Navigation.OpenQuickAccessMenu(); }, { corner: true });
  stay.add('quick'); // or Quick Access would be closed along with the menu
  return { model: { time: status.time, entries, start: 'game', line, back: svg('back'), still: !animations, hints: pauseHints() }, act, stay };
}

/** The bar in Steam's window: held directly, or worked from afar. */
interface Link { how: string; css: string; alive: () => Promise<boolean>; call: (what: 'show' | 'update', m: OverModel) => void; hide: () => void; take: () => Promise<string[]>; about: () => Promise<string>; stop: () => void }

function near(doc: Document, css: string): Link {
  const over: Over = overBar(doc, css);
  return {
    how: `held (${doc.title || 'no title'})`, css, alive: async () => !!doc.defaultView && doc.body?.isConnected, call: (what, m) => over[what](m), hide: over.hide,
    take: async () => over.take(), about: async () => over.about(), stop: () => { try { over.stop(); } catch { /* the window is gone */ } },
  };
}
async function far(css: string): Promise<Link | null> {
  const gone = `if (window.${NAME}) { window.${NAME}.stop(); delete window.${NAME}; }`;
  const code = `(() => { ${gone} const put = ${overBar.toString()}; window.${NAME} = put(document, ${JSON.stringify(css)}); return true; })()`;
  for (const title of titles()) {
    if (!(await run(title, code)).success) continue;
    const ask = async (what: string) => { const r = await run(title, `window.${NAME} ? ${what} : ''`); return r.success ? String(r.result ?? '') : ''; };
    return {
      how: `from afar (${title})`, css, alive: async () => (await ask(`'yes'`)) === 'yes', call: (what, m) => { run(title, `window.${NAME} && window.${NAME}.${what}(${JSON.stringify(m)})`); },
      hide: () => { run(title, `window.${NAME} && window.${NAME}.hide()`); }, take: async () => { try { return JSON.parse(await ask(`JSON.stringify(window.${NAME}.take())`) || '[]'); } catch { return []; } },
      about: () => ask(`window.${NAME}.about()`), stop: () => { run(title, `(() => { ${gone} return true; })()`); },
    };
  }
  return null;
}

/** Keeps the bar ready for as long as a game runs. */
export function keepGameBar(main: Document): () => void {
  let link: Link | null = null, at: Document | null = null, stopped = false, busy = false, open = false, live = false, turn = 0, built: Built | null = null, frame = '', status: Status = { time: '', before: [], after: [] };
  const store = () => front()?.MenuStore;
  const wanted = () => { const s = getSettings(); return !stopped && s.oneBar && s.topBar && s.gameBar && s.steamMenu && runningIds().length > 0; };
  let sheet = '', gave = 0;
  const css = () => `${colorCss()}${panelCss}${barCss()}${dropCss}${overCss}${barClearCss(getSettings().barClear, '.scs-over-hints')}`;
  const fresh = () => {
    const g = gameById(frontGame());
    if (!g) return null;
    const now = readStatus(main);
    // While a game covers Steam its own bar may be put away. What it last showed is still the best there is.
    status = { time: now.time, before: now.before.length ? now.before : status.before, after: now.after.length ? now.after : status.after };
    built = build(g, status, main);
    built.model.frame = frame; built.model.live = live;
    return built;
  };
  const drop = () => { const was = link; link = null; try { was?.stop(); } catch { /* its window went with the game */ } cover(main, false); };
  const note = async () => { if (link) report('In-game bar', `${link.how}, ${await link.about()}`); };

  const check = async (anew = false) => {
    if (busy) return;
    busy = true;
    try {
      if (!wanted()) { if (link) { await note(); drop(); } if (!runningIds().length) { gave = 0; lame = false; } return; }
      // During play it only has to be there. What it shows is put together as the menu opens.
      if (!anew && link && resting() && !link.how.startsWith('from afar') && at === menuDocument(main) && (await link.alive())) return;
      if (link && (link.css !== (sheet = css()) || !(await link.alive()))) drop();
      const doc = menuDocument(main);
      // Once Steam's window can be held directly there is no need to work from afar.
      if (link && doc && (link.how.startsWith('from afar') || at !== doc)) drop();
      if (!link) {
        at = doc;
        link = doc ? near(doc, sheet || css()) : await far(sheet || css());
        if (!link) { report('In-game bar', "Steam's menu window not found"); return; }
        if (stopped) { drop(); return; }
        if (open) show();
      }
      if (fresh()) link.call('update', built!.model);
      await note();
    } catch (e) { report('In-game bar', String(e)); drop(); } finally { busy = false; }
  };
  let kindNow = '', lame = false;
  let endWifi: (() => void) | undefined, often: ReturnType<typeof setInterval> | undefined;
  const again = () => { if (link && fresh()) link.call('update', built!.model); };
  /** A menu whose rows change by themselves was opened or closed. */
  const liveMenu = (key: string, on: boolean) => {
    clearInterval(often); endWifi?.(); endWifi = undefined;
    if (on) { if (key === 'wifi') endWifi = watchWifi(); often = setInterval(again, 700); }
  };
  /** Steam's own menu is used instead. The game behind it is as Steam has it, and the next time the menu opens the bar gets another chance, twice. */
  const gaveUp = () => {
    gave++; lame = true; turn++;
    endLive(); live = false; frame = '';
    liveMenu('', false); away(false); cover(main, false);
    note();
  };
  const act = (what: string) => {
    const menu = /^(\w+)\/([+-])$/.exec(what);
    if (menu) return liveMenu(menu[1], menu[2] === '+');
    if (what === 'gaveup') { gaveUp(); return; }
    report('In-game choice', what);
    const run = built?.act.get(what);
    try { run?.(); } catch (e) { report('In-game choice', `${what}: ${e}`); }
    if (built?.stay.has(what)) return again();
    setTimeout(() => { try { (store() ?? Navigation).CloseSideMenus(); } catch { /* it closed by itself */ } }, 0);
  };
  let pulse: ReturnType<typeof setInterval> | undefined, asking = false;
  const listen = () => {
    clearInterval(pulse);
    pulse = setInterval(async () => {
      const k = kind(); if (k !== kindNow) { kindNow = k; again(); } // the keyboard was taken up, or put down
      if (asking || !link) return;
      asking = true;
      try { for (const what of await link.take()) act(what); } finally { asking = false; }
    }, link?.how.startsWith('held') ? 30 : 90);
  };
  /** The game itself, live, or a picture of it, which comes a moment after the bar and fades in behind it. Home gets its picture either way. */
  const picture = async () => {
    frame = ''; live = false;
    const mine = ++turn, { pauseFrame, moments } = getSettings(), id = frontGame(), stoppedAt = moments && overGame(), here = () => mine === turn && open && !stopped;
    const alive = goLive().then((ok) => { if (!ok || !here()) return false; live = true; cover(main, 'live'); again(); return true; });
    const url = await grabFrame(pauseFrame || stoppedAt);
    if (!url) return;
    if (stoppedAt) await keepMoment(id, url); // opened over a page of Steam's, the picture would show that
    if (!pauseFrame || !here() || (await alive && await seen(url)) || !here()) return;
    if (live) { live = false; endLive(); cover(main, true); }
    frame = (await grabFrame(true)) || url;
    if (here()) again();
  };
  const show = () => { if (link && !lame && fresh()) { away(true); cover(main, live ? 'live' : true); link.call('show', built!.model); listen(); } };
  const off = onAnyMenu((side) => {
    open = side === MAIN && wanted();
    if (open && lame && gave < 3) { lame = false; drop(); }
    if (open && lame) return; // Steam's menu, for as long as this game runs
    if (open) { picture().catch((e) => report('Picture of the game', String(e))); if (link && (!at || at === menuDocument(main))) show(); else check(); return; }
    turn++; endLive(); live = false; liveMenu('', false);
    if (side !== MAIN) { if (frame || getSettings().moments) { frame = ''; dropFrame(); } link?.hide(); clearInterval(pulse); away(false); cover(main, false); if (link) note(); }
  });
  // During play only now and then, to be ready when the button is pressed.
  let beat = 0;
  const timer = setInterval(() => { if (link && resting() && ++beat % 5) return; check(); }, 1500);
  const offSettings = onSettings(() => { check(true); });
  check();
  return () => { stopped = true; liveMenu('', false); endLive(); off(); offSettings(); clearInterval(timer); clearInterval(pulse); drop(); };
}
