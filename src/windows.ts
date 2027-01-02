import { watchAmbient } from './ambient';
import { watchRest } from './restful';
import { getFocusNavController, getGamepadNavigationTrees } from '@decky/ui';
import { classesOf, learn } from './classes';
import { colorCss } from './colors';
import { cornerCss } from './corners';
import { dialogCss, watchDialogs } from './dialogs';
import { currentPath, nextFront, onAnyMenu, overlayOf } from './steam';
import { panelCss, quickRoots, watchPanels } from './flatten';
import { gameMenuCss, watchGameMenus } from './gameMenus';
import { iconCss } from './rowIcons';
import { getSettings, onSettings } from './settings';
import { selectionCss, watchSelection } from './selection';
import { steamMenuCss, watchSteamMenu } from './steamMenu';
import { gamePageCss, watchGamePage } from './gamePage';
import { watchToasts } from './toasts';
import { achievementsCss, watchAchievements } from './achievements';
import { watchRare } from './rareCss';
import { lookCss } from './look';
import { mediaCss, watchMedia } from './mediaPage';
import { watchSearch } from './searchPage';
import { Part, isOff, onParts, resting, restsIn, turnOff, wakeUp } from './guard';
import { roundsCss, watchRounds } from './rounds';
import { settingsPageCss, watchSettingsPage } from './settingsPage';
import { quickCardCss } from './quickCardCss';
import { watchTiles } from './quickTiles';
import { quickIconsCss } from './quickIcons';
import { arrowCss, watchArrow, watchHead } from './quickHead';
import { watchName } from './ownName';
import { switchCss, watchSwitches } from './switches';
import { keyboardCss, watchKeyboard } from './keyboard';
import { footerCss, shoulderCss, watchFooter } from './footerBar';
import { report } from './report';
import { mainDoc } from './quickPanes';
import { pageFadeCss } from './pageFade';
import { headerCss, pageCss } from './styles';
import { volumeCss } from './volume';

/*
 * Steam draws the Steam button menu and Quick Access in windows of their own, each with its own page.
 * Every one needs the styles and the icon watchers, including windows that Steam closes and opens again.
 */

// Everything but the windows of desktop mode, notifications and the keyboard.
const SKIP = /^(notificationtoasts|desktop|friends|chat|virtualkeyboard|contextmenu|sharedjscontext|steamlibrary)/i;

/** `all`: also the windows that only get the typeface. */
export function documents(all = false): Set<Document> {
  const found = new Set<Document>();
  const add = (doc: unknown) => { if ((doc as Document)?.body && (doc as Document).defaultView) found.add(doc as Document); };
  try {
    const popups = (window as any).g_PopupManager;
    const list = popups?.GetPopups?.() ?? popups?.m_mapPopups?.values?.() ?? [];
    for (const p of list) {
      if (!all && (SKIP.test(p?.m_strName ?? '') || SKIP.test(p?.m_strTitle ?? ''))) continue;
      const doc = (p?.m_popup ?? p?.window)?.document;
      add(doc);
      if (doc?.body && /^QuickAccess/i.test(p?.m_strName || p?.m_strTitle || '')) quickRoots.set(doc.body, doc);
    }
  } catch { /* the other way below may still work */ }
  try {
    const contexts = getFocusNavController()?.m_rgAllContexts ?? [];
    const trees = [...(getGamepadNavigationTrees() ?? []), ...contexts.flatMap((x: any) => x?.m_rgGamepadNavigationTrees ?? [])];
    for (const t of trees) {
      const el = t?.m_Root?.m_element ?? t?.Root?.Element;
      add(el?.ownerDocument);
      if (el && /^QuickAccess/i.test(t?.m_ID ?? '')) quickRoots.set(el, el.ownerDocument);
    }
    for (const el of quickRoots.keys()) if (!el.isConnected) quickRoots.delete(el);
  } catch { /* nothing more to try */ }
  return found;
}

/** Steam's own top line and the strip behind its button hints are out of the way while the bar lies over a game. */
const COVERED = 'data-scs-covered';
export function cover(main: Document, on: boolean | 'live') {
  for (const d of documents().add(main)) try {
    // A game's overlay on the desktop already shows the game itself. Steam's 70% black there would come on top of the bar's own shade.
    const clear = on === 'live' || (!!on && !!overlayOf(d) && currentPath(d).startsWith('/apprunning'));
    d.documentElement.toggleAttribute(COVERED, !!on);
    if (on) d.documentElement.setAttribute(COVERED, clear ? 'live' : '');
  } catch { /* a window that is going away */ }
}
const coveredCss = () => {
  const c = classesOf('bars');
  const header = `:is(#header, ${c?.('Header') ?? '#header'})`, footer = `:is(#Footer, ${c?.('Footer') ?? '#Footer'})`, at = `[${COVERED}]:not(#scs):not(#scs)`;
  return `
${at} ${header}, ${at} ${footer} { opacity: 0 !important; pointer-events: none !important; } /* the pause menu has hints of its own */
/* The game itself is to be seen: nothing of Steam's lies over it. */
[${COVERED}="live"]:not(#scs):not(#scs):not(#scs), [${COVERED}="live"]:not(#scs):not(#scs):not(#scs) body { background: transparent !important; }
[${COVERED}="live"]:not([data-scs-gaveup]):not(#scs):not(#scs):not(#scs) body > :not(.scs-over) { opacity: 0 !important; }
${at} ${footer}, ${at} ${footer}::before, ${at} ${footer}::after { background: transparent !important; backdrop-filter: none !important; box-shadow: none !important; border-color: transparent !important; }`;
};

/** The window of Steam's own menu, where it can be reached from here and isn't part of the main one. */
export function menuDocument(main: Document): Document | null {
  // Two of them while a game has an overlay of its own: the one that belongs to the window in use.
  try {
    for (const t of nextFront()?.GetFocusNavContext?.()?.m_rgGamepadNavigationTrees ?? []) {
      const doc = /^Main(Nav)?Menu/i.test(t?.m_ID ?? '') ? (t?.m_Root?.m_element ?? t?.Root?.Element)?.ownerDocument as Document | undefined : undefined;
      if (doc && doc !== main && !overlayOf(doc) && doc.defaultView && doc.body?.isConnected) return doc;
    }
  } catch { /* by its name, then */ }
  const found = [...documents()].filter((d) => d !== main && !!d.defaultView && d.body?.isConnected);
  const named = found.find((d) => /^MainMenu/i.test(d.title));
  if (named) return named;
  try {
    const contexts = getFocusNavController()?.m_rgAllContexts ?? [];
    for (const t of [...(getGamepadNavigationTrees() ?? []), ...contexts.flatMap((x: any) => x?.m_rgGamepadNavigationTrees ?? [])]) {
      const doc = /^Main(Nav)?Menu/i.test(t?.m_ID ?? '') ? (t?.m_Root?.m_element ?? t?.Root?.Element)?.ownerDocument : null;
      if (doc && doc !== main && doc.defaultView) return doc;
    }
  } catch { /* not this way */ }
  return null;
}

const look = (p: Part, make: () => string): string => { if (isOff(p)) return ''; try { return make(); } catch (e) { turnOff(p, String((e as any)?.message ?? e)); return ''; } };
const css = () => {
  const s = getSettings();
  const page = s.animations && classesOf('page');
  return [s.look ? lookCss() : '', colorCss(), look('rounds', roundsCss), s.gamePage && look('gamepage', gamePageCss), headerCss(s.barHome, s.barElsewhere, `:is(#header, ${classesOf('bars')?.('Header') ?? '#header'})`), iconCss(), coveredCss(), s.glassFooter && look('footer', footerCss), s.glassFooter && look('footer', shoulderCss), s.glassKeys && look('dialogs', keyboardCss), look('selection', selectionCss), look('quick', arrowCss), look('quick', quickIconsCss), look('media', mediaCss), look('gamepage', achievementsCss), look('dialogs', dialogCss), look('dialogs', switchCss), look('settings', () => settingsPageCss(`:is(#header, ${classesOf('bars')?.('Header') ?? '#header'})`, classesOf('bars')?.('Footer'))), cornerCss(), page && (pageFadeCss(mainDoc()) || pageCss(page('GamepadPage'))), s.menus && look('menus', gameMenuCss), s.volumePopup && volumeCss(), s.steamMenu && look('steamMenu', steamMenuCss), s.steamMenu && look('quick', panelCss), s.steamMenu && s.floatQuick && look('quick', quickCardCss)].filter(Boolean).join('\n');
};

/** `main` is the window Host sits in; it is always included, even if Steam's lists change. */
export function dressWindows(main: Document): () => void {
  const dressed = new Map<Document, () => void>();
  restsIn(main.defaultView);
  learn(main);
  let sheet = css();

  const dress = (doc: Document) => {
    const style = doc.createElement('style');
    style.id = 'scarlett-shell';
    style.textContent = sheet;
    doc.head.appendChild(style);
    const stops: (() => void)[] = [];
    const put = (p: Part, ...make: (() => () => void)[]) => { if (isOff(p)) return; for (const m of make) { try { stops.push(m()); } catch (e) { turnOff(p, String((e as any)?.message ?? e)); return; } } };
    put('media', () => watchRare(doc));
    put('menus', () => watchGameMenus(doc)); put('steamMenu', () => watchSteamMenu(doc)); put('selection', () => watchSelection(doc)); put('quick', () => watchPanels(doc, doc === main || !!overlayOf(doc)), () => watchTiles(doc), () => watchHead(doc), () => watchArrow(doc));
    put('dialogs', () => watchDialogs(doc), () => watchSwitches(doc), () => watchName(doc)); put('footer', () => watchFooter(doc)); put('rounds', () => watchRounds(doc));
    if (doc === main || overlayOf(doc)) { put('settings', () => watchSettingsPage(doc), () => watchAmbient(doc)); put('dialogs', () => watchKeyboard(doc)); put('home', () => watchRest(doc)); put('media', () => watchMedia(doc)); put('library', () => watchSearch(doc)); put('gamepage', () => watchAchievements(doc)); if (doc === main) put('dialogs', () => watchToasts()); put('gamepage', () => watchGamePage(doc)); }
    dressed.set(doc, () => { stops.forEach((stop) => stop()); style.remove(); });
  };
  const undress = (doc: Document) => {
    try { dressed.get(doc)?.(); } catch { /* the window is already gone */ }
    dressed.delete(doc);
  };
  const check = () => {
    const now = documents().add(main);
    // CSS Loader may load its themes after this plugin, or again later: start over with the names they bring.
    const news = [...now].map((d) => { try { return learn(d); } catch { return false; } });
    if (news.some(Boolean)) {
      sheet = css();
      [...dressed.keys()].forEach(undress);
    }
    for (const doc of [...dressed.keys()]) if (!doc.defaultView || !doc.getElementById('scarlett-shell')) undress(doc);
    report('Windows', [...now].map((d) => d.title || '(main)').join(', '));
    for (const doc of now) {
      if (dressed.has(doc)) continue;
      try { dress(doc); } catch (e) { console.error('[Scarlett Shell] could not style a window:', e); }
    }
  };

  check();
  report('Steam', String((window as any).CLSTAMP ?? '?'));
  report('Menus known by name', (['mainMenu', 'contextMenu'] as const).map((g) => `${g} ${classesOf(g) ? 'yes' : 'no'}`).join(', '));
  const timer = setInterval(() => { if (!resting()) check(); }, 1000);
  // A part was switched off, or on again: everything is dressed anew without it, or with it.
  const offParts = onParts(() => { sheet = css(); [...dressed.keys()].forEach(undress); check(); });
  // A window that Steam makes for a menu is dressed as it opens, not up to a second later.
  const offMenu = onAnyMenu((open) => { wakeUp(); if (open) [0, 30, 80, 160, 300].forEach((ms) => setTimeout(() => { if (!done) check(); }, ms)); });
  let done = false;
  let created: any;
  try { created = (window as any).g_PopupManager?.AddPopupCreatedCallback?.(() => { setTimeout(() => { if (!done) check(); }, 0); }); } catch { /* the timers have to do */ }
  const off = onSettings(() => {
    sheet = css();
    dressed.forEach((_, doc) => { const el = doc.getElementById('scarlett-shell'); if (el) el.textContent = sheet; });
  });
  return () => { done = true; offMenu(); offParts(); try { created?.Unregister?.(); } catch { /* already gone */ } clearInterval(timer); off(); [...dressed.keys()].forEach(undress); };
}
