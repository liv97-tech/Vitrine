import { getGamepadNavigationTrees, Navigation, Router } from '@decky/ui';
import type { IconName } from './icons';
import { openDownloads, openLibrary, openMedia } from './pages';
import { report } from './report';
import { modalOpen, runningIds, underBar } from './steam';

/** The pages in the middle of the bar on Home. LB and RB move along them, A opens one. */
export interface Tab { icon: IconName; label: string; open: () => void }
export const TABS: Tab[] = [
  { icon: 'home', label: 'Home', open: () => Navigation.Navigate('/library/home') },
  { icon: 'library', label: 'Library', open: openLibrary },
  { icon: 'store', label: 'Store', open: () => Navigation.NavigateToSteamWeb('https://store.steampowered.com/') },
  { icon: 'friends', label: 'Friends & Chat', open: () => Navigation.NavigateToChat() },
  { icon: 'photo', label: 'Media', open: openMedia },
  { icon: 'download', label: 'Downloads', open: openDownloads },
];

/** The pages you want in the row. Home always stays, and so does the page you are on. */
export const shownTabs = (hidden: string[], here = 'Home', always = false): Tab[] => {
  const some = TABS.filter((t) => t.label === 'Home' || t.label === here || !hidden?.includes(t.label));
  return always || some.length > 1 ? some : [];
};

/** Steam's own record of an element that can be selected. */
function nodeOf(el: Element): any {
  const find = (node: any, depth = 0): any => {
    if (!node || depth > 40) return null;
    if (node.m_element === el) return node;
    for (const child of node.m_rgChildren ?? []) { const hit = find(child, depth + 1); if (hit) return hit; }
    return null;
  };
  for (const tree of getGamepadNavigationTrees() ?? []) {
    const node = find((tree as any)?.m_Root ?? (tree as any)?.Root);
    if (node) return node;
  }
  return null;
}

/**
 * Moves Steam's selection to an element. False if Steam doesn't know it or refuses.
 * Whether it already "has" the selection right after is no measure: some versions of Steam only say so a moment later.
 */
export function select(el: Element | null | undefined): boolean {
  if (!el) return false;
  try {
    const node = nodeOf(el);
    if (!node) { report('Selection', 'element not known to Steam'); return false; }
    const took = node.BTakeFocus(3);
    const has = node.BHasFocus?.();
    report('Selection', `took ${took}, has ${has}`);
    return took !== false || has === true || el.matches('.gpfocus, .gpfocuswithin') || el.ownerDocument.activeElement === el;
  } catch (e) { console.error('[Scarlett Shell] selection:', e); report('Selection', String(e)); return false; }
}
/** In a menu, up from the first row goes to the last one and back. Not while the button is held, or it would run round and round. */
export const around = (e: any): boolean => {
  const to = e?.detail?.button, row = (e?.currentTarget ?? e?.target) as Element | null;
  if ((to !== 9 && to !== 10) || e.detail.is_repeat) return false;
  const rows = Array.from(row?.closest('.scs-panel')?.querySelectorAll('.scs-prow') ?? []), at = rows.findIndex((x) => x.contains(row));
  return rows.length > 1 && at === (to === 9 ? 0 : rows.length - 1) && select(rows[to === 9 ? rows.length - 1 : 0]);
};
/**
 * After a menu or dialog Steam selects the first thing marked as current: in the Library the list at the left, with the game hub open the
 * game above it. This puts the selection back on the cover, or on the three dots. Called while the menu is still there: it waits until the
 * page has the focus again, or is gone.
 */
let awaited: ReturnType<typeof setInterval> | undefined;
export const returning = () => awaited !== undefined;
export function comeBack(doc: Document | undefined) {
  const page = doc?.querySelector('.scs-home'), end = Date.now() + 120000, stop = () => { clearInterval(awaited); awaited = undefined; };
  stop();
  if (!page) return;
  awaited = setInterval(() => {
    if (!page.isConnected || Date.now() > end) return stop();
    const at = doc!.querySelector('.scs-layer') ? null : page.querySelector('.scs-focus');
    if (!at) return;
    stop();
    if (at.matches('.scs-side')) select(page.querySelector('[data-scs-main]'));
    else if (at.matches('.scs-tile')) select(page.querySelector('.scs-hub:not(.scs-hub-going) .scs-hub-more'));
  }, 30);
}
export const toGames = (home: Element | null | undefined) => select(home?.querySelector('.scs-tile.scs-sel, [data-scs-main]') ?? home?.querySelector('.scs-side.scs-now, .scs-btn'));

/** Up from the games: the first button of the bar. */
export const toBar = (home: Element | null | undefined) => select(home?.querySelector('.scs-onebar .scs-here') ?? home?.querySelector('.scs-topbar .scs-tb-go'));

/**
 * Left and right in the bar: along the buttons at its sides. The pages in the middle belong to LB and RB alone.
 * False leaves the direction to Steam.
 */
export function along(bar: HTMLElement | null, way: number, target?: Element | null): boolean {
  const now = bar?.querySelector('.scs-focus') ?? target?.closest?.('.scs-tab, .scs-tb-go');
  if (!bar || !now) return false;
  // Where the selection can't be moved from here, Steam has to walk through the middle itself.
  if (now.classList.contains('scs-tab')) return !!nodeOf(now);
  const all = Array.from(bar.querySelectorAll('.scs-tb-go'));
  const next = all[all.indexOf(now) + way];
  if (!next) return true;
  meant = { el: next, at: Date.now() };
  return select(next);
}
/** Where left or right was meant to lead, for when Steam goes its own way as well. */
let meant: { el: Element | null; at: number } = { el: null, at: 0 };

/** Steam may still find its own way onto a page in the middle: then the selection goes on to where it was meant to go. */
export function strayed(home: Element | null | undefined) {
  if (Date.now() - last.at <= 400) return;
  const el = Date.now() - meant.at < 400 && meant.el?.isConnected ? meant.el : null;
  setTimeout(() => { if (el) select(el); else toBar(home); }, 0);
}

const LB = 5, RB = 6;
let last = { at: 0, by: '' };

/** One press of LB (-1) or RB (1). The same press can be reported in more than one way; only the first report counts. */
function step(home: HTMLElement, way: number, by: string) {
  const now = Date.now();
  if (by !== last.by && now - last.at < 200) return;
  last = { at: now, by };
  report('LB and RB', by);
  const tabs = Array.from(home.querySelectorAll<HTMLElement>('.scs-tab'));
  if (!tabs.length) return;
  const focused = tabs.findIndex((t) => t.classList.contains('scs-focus'));
  const from = Math.max(0, focused >= 0 ? focused : tabs.findIndex((t) => t.classList.contains('scs-here')));
  if (home.querySelector('.scs-onebar')) {
    // Round and round: from Home, LB leads to Power at the other end.
    const next = tabs[(from + way + tabs.length) % tabs.length];
    if (!select(next)) next.click();
    return;
  }
  const to = Math.max(0, Math.min(tabs.length - 1, from + way));
  if (tabs[to].classList.contains('scs-here')) { if (focused >= 0) toGames(home); return; }
  // If the selection can't be moved there, the press opens the page at once.
  if (to !== from && !select(tabs[to])) TABS.find((t) => t.label === tabs[to].getAttribute('aria-label'))?.open?.();
}

const wayOf = (button: unknown) => (button === LB ? -1 : button === RB ? 1 : 0);

/** For Home's own button handler. Anything but `false` tells Steam that the button has been dealt with. */
export function onBumper(e: any): boolean {
  const way = wayOf(e?.detail?.button);
  const home = (e?.currentTarget ?? e?.target)?.closest?.('.scs-home') ?? document.querySelector('.scs-home');
  if (!way || !home?.querySelector('.scs-tab')) return false;
  step(home, way, 'event');
  return true;
}

/** Two more ways to hear LB and RB, for a Steam that keeps them from Home's handler. */
export function watchBumpers(home: HTMLElement): () => void {
  const doc = home.ownerDocument;
  const heard = (e: any) => { const way = wayOf(e?.detail?.button); if (way && home.contains(e.target)) step(home, way, 'page'); };
  doc.addEventListener('vgp_onbuttondown', heard, true);

  const free = () => home.isConnected && underBar() && !modalOpen() && !doc.querySelector('.scs-layer, [data-scs-menu]')
    && !(Router.WindowStore?.GamepadUIMainWindowInstance as any)?.MenuStore?.GetOpenSideMenu?.() && (doc.hasFocus() || !runningIds().length);
  const held = new Map<number, number>();
  let listener: any;
  try {
    listener = (window as any).SteamClient?.Input?.RegisterForControllerStateChanges?.((changes: any[]) => {
      for (const c of changes ?? []) {
        const now = Number(c.ulButtons) & 0b1100; // R1 is bit 2, L1 bit 3
        const before = held.get(c.unControllerIndex) ?? now;
        held.set(c.unControllerIndex, now);
        const pressed = now & ~before;
        // A moment later, so that the event above comes first where there is one.
        if (pressed) setTimeout(() => { if (free()) step(home, pressed & 0b1000 ? -1 : 1, 'controller'); }, 40);
      }
    });
  } catch { /* the events have to do */ }
  return () => {
    doc.removeEventListener('vgp_onbuttondown', heard, true);
    try { listener?.unregister?.(); } catch { /* already gone */ }
  };
}
