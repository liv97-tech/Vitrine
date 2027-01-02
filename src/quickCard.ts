import { every, later } from './guard';
import { classesOf } from './classes';
import { charges, stepRows, tileRows, unstep, untile } from './quickTiles';
import { frostNow, onFrost } from './frost';
import { report } from './report';
import { ordered } from './quickNative';
import { getSettings } from './settings';
import { anyMenu, runningIds, underBar } from './steam';
import { frostShade } from './tone';
import { PART, GROUP, LIST, DROP, TOPTAB, ROW, FIT, SPAN, ABOVE, FAINT, HEAD, FROST, LIVE, OPENING, WAIT, LEAVING, STILL, PANED, BAR, px, frostTint, LINE, RIM, SLIM, VOID, BARE, GAP } from './quickMarks';
import { anyPanes, Pane, belowGames, brighten, layPanes, liftPanes, mainDoc, overGame } from './quickPanes';

/*
 * Quick Access as a floating card with its icons in a rail of their own. Steam's boxes stay exactly where they are: they are clipped to
 * a rounded shape and padded, so nothing depends on how Steam lays them out. If anything would end up cut off, the plain look returns.
 */
const waits = new WeakSet<Element>(); // already going to look again
const looked = new WeakMap<Element, string>();
/** Decky's icon. Steam has it last; the owner wants it before Help. */
const isDecky = (tab: Element) => !!tab.querySelector('path[d^="M320,32a32,32"]');
/** How wide Steam makes its panel by itself. */
const wider = new WeakMap<Element, number>(); // how much of the icons' old column, empty now, the card covers as well
const guessed = new WeakSet<Element>(); // its width isn't Steam's own but worked out here, so it has to end exactly at the edge
const natural = new WeakMap<Element, { width: number; for: number }>();
const lastRight = new WeakMap<Element, number>();
const restless = new WeakMap<Element, number>(); // when Steam's panel was last seen somewhere else than before
const watched = new WeakMap<Element, { timer: number; seen: string }>();

/** Steam also moves and widens its panel without changing anything in it. So while it is open, its place is looked at now and then. */
const placeNow = (root: Element) => {
  const card = root.querySelector(`[${PART}="card"]`), win = root.ownerDocument.defaultView;
  if (!card || !win) return '';
  const b = card.getBoundingClientRect();
  return [b.left, b.right, b.top, b.height, win.innerWidth].map(Math.round).join(' ') + (frostNow()?.css.length ?? 0);
};
const cards = new Set<Element>();
const again = () => cards.forEach((root) => { if (root.isConnected) floatQuick(root.ownerDocument, root); else cards.delete(root); });
onFrost(again);
function watch(doc: Document, root: Element) {
  cards.add(root);
  const now = watched.get(root);
  if (now) { now.seen = placeNow(root); return; }
  const mine = { seen: placeNow(root), timer: 0 };
  let idle = 0;
  // Not a timer of the panel's own window: Steam slows those down.
  mine.timer = every(window, 'quick', () => {
    if (stopped || !root.isConnected || !root.querySelector(`[${PART}="card"]`) || (!root.hasAttribute(DROP) && ++idle > 20)) { window.clearInterval(mine.timer); watched.delete(root); return; }
    if (root.hasAttribute(DROP)) idle = 0;
    if (placeNow(root) !== mine.seen) floatQuick(doc, root);
  }, 120);
  watched.set(root, mine);
}
/** Where Steam's panel begins in its window when it stands open. Closed it waits further to the side, where there seems to be no room, and it would be built too narrow and then all over again. Kept, so that the first opening is right too. */
const BEGINS = 'scarlett-shell-begins';
let begins: { at: number; for: string } | null = (() => { try { const k = JSON.parse(localStorage.getItem(BEGINS) ?? 'null'); return typeof k?.at === 'number' && k.at >= 0 && typeof k.for === 'string' ? k : null; } catch { return null; } })();
let knownRoom: number | null = null; // from the panel's left side to the edge of the screen, as last seen
let knownOut: number | null = null; // how far Steam's panel reached out of view when it last stood still
/** The room at its right side when it last stood still while open, so that it opens with it. Kept, so that it is right the first time too. */
const RIGHT = 'scarlett-shell-quick';
let knownRight: { at: number; for: string } | null = (() => { try { const k = JSON.parse(localStorage.getItem(RIGHT) ?? 'null'); return typeof k?.at === 'number' && k.at >= 0 && k.at < 400 && typeof k.for === 'string' ? k : null; } catch { return null; } })();
const refused = new WeakSet<Element>();
const doubted = new WeakMap<Element, number>(); // since when something seemed cut off

/** Steam has put something in Quick Access that isn't a card yet, though it could be. */
export const needsCard = (root: Element) => !refused.has(root) && !!root.firstElementChild && !root.querySelector(`[${PART}="card"]`);

/** Another page has come up in the card, such as on a change of tabs, and still looks like Steam's own. */
const passed = new WeakSet<Element>();
const newRows = (root: Element) => {
  const field = classesOf('dialog')?.('Field');
  if (!field || refused.has(root) || !root.querySelector(`[${PART}="card"]`)) return [];
  return Array.from(root.querySelectorAll(`[${PART}="card"] ${field}`)).filter((x) => !passed.has(x) && !x.closest(`[${GROUP}], [data-scs-tile], [data-scs-gone], .scs-quick`) && x.getClientRects().length > 0);
};
export const needsRows = (root: Element) => newRows(root).length > 0;
/** Those that were left as they are on purpose don't count again. */
export const rowsDone = (root: Element) => newRows(root).forEach((x) => passed.add(x));

/** Kept out of sight for a few frames while Steam is still building it; never for long, whatever happens. */
const patience = new WeakMap<Element, number>();
function hold(root: Element) {
  if ((patience.get(root) ?? 0) >= 3 || root.hasAttribute(WAIT)) return;
  let open = false;
  try { open = anyMenu() === 2; } catch { /* then not */ }
  if (!open) return;
  root.setAttribute(WAIT, '');
  later(window, 'quick', () => {
    if (!root.hasAttribute(WAIT)) return;
    root.removeAttribute(WAIT);
    patience.set(root, (patience.get(root) ?? 0) + 1);
  }, 350);
}

/** From the page's left side to the edge of the screen, in 720ths of its height; measured on a real TV. */
const ROOM = 281;

// After a start of Steam a window can say it stands at 0 while it hangs over the right edge. Steam itself knows better, in real pixels.
const stands = new WeakMap<object, { x: number; y: number; at: number }>();
const topOf = (win: any): number => win.screenY || (win.screenX > 0 ? 0 : stands.get(win)?.y ?? 0);
/** The page below has an empty box exactly where Steam puts this window. It is right at once, also when a chat has just moved it, which the window itself may miss for good. */
let boxEl: Element | undefined;
function boxOf(win: any): DOMRect | undefined {
  const main = mainDoc();
  if (!main?.body || main === win.document) return undefined;
  if (boxEl?.isConnected && boxEl.ownerDocument === main) { const b = boxEl.getBoundingClientRect(); if (Math.abs(b.width - win.innerWidth) < 4 && b.height > 300) return b; }
  const wide = main.defaultView!.innerWidth;
  boxEl = Array.from(main.querySelectorAll('div:empty')).find((x) => {
    const b = x.getBoundingClientRect();
    return Math.abs(b.width - win.innerWidth) < 4 && b.height > 300 && b.width < wide * 0.9 && b.right >= wide - 2 && b.left < wide - 100;
  });
  return boxEl?.getBoundingClientRect();
}
/** Steam moves the whole window aside the moment a chat opens or closes, and only then builds what is in it. Until both fit together neither is seen. */
const win0 = () => mainDoc()?.defaultView?.innerWidth ?? 0;
const follows = new Map<Element, { box: Element; mo: MutationObserver }>();
function follow(doc: Document, root: Element) {
  const box = boxEl, had = follows.get(root);
  if (!box || had?.box === box) return;
  had?.mo.disconnect();
  let left = box.getBoundingClientRect().left;
  const mo = new MutationObserver(() => {
    if (stopped) return mo.disconnect();
    const now = box.getBoundingClientRect().left;
    if (Math.abs(now - left) < 100) return;
    left = now;
    if (!box.isConnected || !root.isConnected || !root.hasAttribute(DROP)) return;
    root.setAttribute(WAIT, '');
    // The glass stays and grows or shrinks to its new place; what stands on it comes back once Steam has built it.
    const wide = win0() - now > 480 * (doc.defaultView!.innerHeight / 720), known = glassOf(root, wide);
    if (known) layPanes(known, 'grow');
    later(window, 'quick', () => { if (root.isConnected) floatQuick(doc, root); root.removeAttribute(WAIT); }, 30);
  });
  mo.observe(box, { attributes: true, attributeFilter: ['class', 'style'] });
  follows.set(root, { box, mo });
}
/** Picking somebody opens a chat. What is there now goes at once, or it would be seen in the wrong place for a moment when the window moves. */
const foreseen = new WeakSet<Document>();
function foresee(doc: Document) {
  if (foreseen.has(doc)) return;
  foreseen.add(doc);
  const pick = (e: Event) => {
    const root = doc.querySelector(`[${DROP}]`);
    if (!root || stopped || root.hasAttribute('data-scs-wide') || !(e.target as Element)?.closest?.('.friendlist :is(.friend, .favoriteElement, .ChatRoomListGroupItem)')) return;
    root.setAttribute(WAIT, '');
    const chat = glassOf(root, true);
    if (chat && !root.hasAttribute(LIVE)) layPanes(chat, 'grow');
    later(window, 'quick', () => { if (root.hasAttribute('data-scs-wide')) return; root.removeAttribute(WAIT); const back = glassOf(root, false); if (back && root.hasAttribute(DROP)) layPanes(back, 'grow'); }, 400); // nothing came of it, such as a menu instead
  };
  ['click', 'vgp_onok'].forEach((x) => doc.addEventListener(x, pick, true));
  undo.push(() => ['click', 'vgp_onok'].forEach((x) => doc.removeEventListener(x, pick, true)));
}
let stopped = false;
const heights = new Map<string, number>(); // how tall the window is without the keyboard, for each size of the screen
const undo: (() => void)[] = [];
/** Takes back what listens in Steam's windows, when the plugin goes. */
export function endQuick() { stopped = true; undo.splice(0).forEach((f) => { try { f(); } catch { /* window gone */ } }); follows.forEach((x) => x.mo.disconnect()); follows.clear(); }
/** Where the glass was for each page, as a page is often still empty while the panel opens. */
const GLASS = 'scarlett-shell-glass'; // kept, so that the first opening after a start needn't wait for it
const laid = new Map<string, Pane[]>();
let laidFor = '', stored = ''; // the size of the screen that goes with them, and what is stored
try { const k = JSON.parse(localStorage.getItem(GLASS) ?? 'null'); if (typeof k?.for === 'string' && Array.isArray(k.pages)) { k.pages.filter((x: any) => typeof x?.[0] === 'string' && Array.isArray(x[1])).forEach((x: [string, Pane[]]) => laid.set(...x)); laidFor = k.for; } } catch { /* then measured anew */ }
const WIDE = 'scarlett-shell-chat'; // that of a chat is kept, to be right the first time too
const wideFor = () => { const m = mainDoc()?.defaultView; return m ? `${m.innerWidth}x${m.innerHeight}` : ''; };
const chatFor = () => `${wideFor()}${Math.round(belowGames(true)) || ''}`; // it stands lower with the games above it
let wideGlass: { for: string; panes: Pane[] } | null = (() => { try { const k = JSON.parse(localStorage.getItem(WIDE) ?? 'null'); return Array.isArray(k?.panes) ? k : null; } catch { return null; } })();
const glassOf = (root: Element, broad: boolean) => (broad ? (wideGlass?.for === chatFor() ? wideGlass.panes : undefined) : laidFor.startsWith(`${wideFor()} `) ? laid.get(pageOf(root, false)) : undefined);
const pageOf = (root: Element, broad: boolean) => `${broad} ${root.querySelector('[role="tab"][aria-selected="true"]')?.id ?? ''}${Math.round(belowGames(broad)) || ''}`;
function leftOf(win: any): number {
  const box = boxOf(win);
  if (box) return box.left;
  if (win.screenX > 0) return win.screenX;
  const known = stands.get(win);
  if (!known || Date.now() - known.at > 2000) {
    stands.set(win, { x: known?.x ?? 0, y: known?.y ?? 0, at: Date.now() });
    try {
      win.SteamClient?.Window?.GetWindowRestoreDetails?.()?.then?.((s: string) => {
        const m = /x=(-?\d+)&y=(-?\d+)&w=(\d+)/.exec(String(s)), dpr = win.devicePixelRatio || 1;
        if (m && Number(m[1]) > 0 && Math.abs(Number(m[3]) / dpr - win.innerWidth) < 4) stands.set(win, { x: Math.max(0, Number(m[1]) / dpr), y: Math.max(0, Number(m[2]) / dpr), at: Date.now() });
        if (m && Number(m[1]) > 0 && !known?.x) again(); // the first time it is known: once more, in the right place
      }, () => { /* then by its shape */ });
    } catch { /* then by its shape */ }
  }
  return known?.x ?? 0;
}
/** A chat is open beside the list of friends: there is somewhere to write, further to the right than any page begins. */
const chatting = (card: Element, left: number, u: number) => Array.from(card.querySelectorAll('input, textarea, [contenteditable="true"]')).some((x) => {
  const b = x.getBoundingClientRect();
  return x.getClientRects().length > 0 && b.left > left + 150 * u && !/range|checkbox|radio/.test((x as HTMLInputElement).type ?? '')
    && ((x as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true }) ?? true);
});


/** Where the rail would be if its icons hadn't been moved over the page. */
function placeOf(rail: Element): DOMRect {
  const b = rail.getBoundingClientRect(), s = (rail as HTMLElement).style;
  if (!rail.hasAttribute(ROW)) return b;
  const n = (v: string) => parseFloat(s.getPropertyValue(v)) || 0;
  return new DOMRect(b.left - n('--scs-tx'), b.top - n('--scs-ty'), b.width, b.height);
}

function find(root: Element, win: Window): { rail: HTMLElement; card: HTMLElement } | null {
  const whole = root.getBoundingClientRect();
  const c = classesOf('quick');
  const tall = (el: Element) => el.getBoundingClientRect().height > whole.height * 0.5;
  const rails = [...(c ? Array.from(root.querySelectorAll(c('Tabs'))) : []), ...Array.from(root.querySelectorAll('div'))]
    .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 24 && b.width < win.innerHeight * 0.2 && tall(el) && el.querySelectorAll('svg, img').length >= 2; });
  for (const rail of rails) {
    const r = placeOf(rail);
    for (let inside: Element = rail, box = rail.parentElement; box && root.contains(box); inside = box, box = box.parentElement) {
      const card = Array.from(box.children).filter((x) => x !== inside && tall(x) && x.getBoundingClientRect().width > r.width * 2 && x.getBoundingClientRect().left + (wider.get(x) ?? 0) >= r.right - 6)
        .sort((x, y) => y.getBoundingClientRect().width - x.getBoundingClientRect().width)[0];
      if (card) return { rail: rail as HTMLElement, card: card as HTMLElement };
      if (box === root) break;
    }
  }
  return null;
}

/** The lists beside the one of your friends that is open. Steam keeps them just out of sight. */
const PARKED = '.beforeActiveTab, .afterActiveTab';

/** Everything you can see or press inside an element. */
function leaves(el: Element, win: Window): { el: Element; box: DOMRect }[] {
  return Array.from(el.querySelectorAll('*:not(svg *)')).filter((x) => (/^(svg|img|input|button|canvas|iframe|video|webview)$/i.test(x.tagName) || Array.from(x.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim())))
    .map((x) => ({ el: x, box: x.getBoundingClientRect() })).filter(({ el: x, box }) => box.width > 1 && box.height > 1 && win.getComputedStyle(x).visibility !== 'hidden' && !x.closest(PARKED));
}

const scrollers = (card: Element, win: Window) => [card, ...Array.from(card.querySelectorAll('div'))].filter((x) => (x as HTMLElement).offsetHeight > 60 && /auto|scroll/.test(win.getComputedStyle(x).overflowY)) as HTMLElement[];

/** Puts rows that follow each other on one shared surface. */
function groupRows(card: Element) {
  const field = classesOf('dialog')?.('Field');
  const rows = new Set<Element>();
  if (field) card.querySelectorAll(field).forEach((f) => {
    if (f.parentElement?.closest(field)) return;
    let row = f;
    // The largest box that holds this row alone.
    while (row.parentElement && row.parentElement !== card && row.parentElement.querySelectorAll(field).length === row.querySelectorAll(field).length + (row === f ? 1 : 0)
      && row.parentElement.textContent === row.textContent) row = row.parentElement;
    if (row.getClientRects().length || row.hasAttribute('data-scs-gone')) rows.add(row);
  });
  card.querySelectorAll(`[${GROUP}]`).forEach((x) => { if (!rows.has(x)) x.removeAttribute(GROUP); });
  tileRows(card, [...rows]);
  rows.forEach((row) => { if (row.hasAttribute('data-scs-tile') || row.hasAttribute('data-scs-gone')) { rows.delete(row); row.removeAttribute(GROUP); } }); // tiles have a surface each
  // A row that is nothing but a button, as in Decky's list: the button is a surface already and needs no other one behind it.
  rows.forEach((row) => {
    const buttons = row.querySelectorAll<HTMLElement>('button, .DialogButton'), one = buttons.length === 1 ? buttons[0] : null;
    const bare = !!one && one.getBoundingClientRect().width > row.getBoundingClientRect().width * 0.8 && one.textContent?.trim() === row.textContent?.trim();
    row.toggleAttribute(BARE, bare);
    if (bare) { rows.delete(row); if (row.getAttribute(GROUP) !== 'bare') row.setAttribute(GROUP, 'bare'); }
  });
  card.querySelectorAll(`[${BARE}]:not([${GROUP}="bare"])`).forEach((x) => x.removeAttribute(BARE));
  const shown = (x: Element | null, next: 'previousElementSibling' | 'nextElementSibling') => { while (x && !x.getClientRects().length) x = x[next]; return x; };
  rows.forEach((row) => {
    const before = rows.has(shown(row.previousElementSibling, 'previousElementSibling')!), after = rows.has(shown(row.nextElementSibling, 'nextElementSibling')!);
    const at = before ? (after ? 'mid' : 'last') : after ? 'first' : 'only';
    if (row.getAttribute(GROUP) !== at) row.setAttribute(GROUP, at);
  });
}

/** Steam writes the names of pages and sections in capitals. Here the page's is a title and the others are quiet. */
function headings(card: Element, win: Window) {
  card.querySelectorAll<HTMLElement>('div, h1, h2, h3, span').forEach((x) => {
    if (x.childElementCount || !x.textContent?.trim() || x.hasAttribute(HEAD) || x.closest(`[${GROUP}], [data-scs-tile], button, .DialogButton, .scs-quick`) || !x.getClientRects().length) return;
    const s = win.getComputedStyle(x);
    if (s.textTransform === 'uppercase' && parseFloat(s.fontSize) >= 12) x.setAttribute(HEAD, 'part');
  });
  const seen = Array.from(card.querySelectorAll(`[${HEAD}]`)).filter((x) => x.getClientRects().length && !x.closest('[data-scs-untitled]'));
  // Looked at once, and again when Steam changes its row (a switch that becomes usable has another class). First all is read, then written.
  const again: HTMLElement[] = [];
  card.querySelectorAll<HTMLElement>(`[${GROUP}] div:not(:has(*))`).forEach((x) => {
    const row = x.closest('.Panel')?.className ?? '';
    if (looked.get(x) !== row && x.textContent?.trim()) { looked.set(x, row); again.push(x); }
  });
  again.forEach((x) => x.removeAttribute(FAINT));
  again.filter((x) => {
    const c = win.getComputedStyle(x).color.match(/[\d.]+/g)?.map(Number) ?? [];
    return c.length === 3 && Math.max(...c) < 175 && Math.min(...c) > 60 && !x.closest('[data-scs-tile], [data-scs-steps]');
  }).forEach((x) => x.setAttribute(FAINT, ''));
  const first = card.querySelector(`[${GROUP}], [data-scs-tile]`);
  seen.forEach((x, i) => { const what = i === 0 && (!first || !!(x.compareDocumentPosition(first) & 4)) ? 'page' : 'part'; if (x.getAttribute(HEAD) !== what) x.setAttribute(HEAD, what); });
}

/** Steam's icons and the smallest box around them all. */
function iconsOf(rail: Element): { tabs: HTMLElement[]; box: HTMLElement } | null {
  // What Steam itself calls a tab, side by side. Anything else in the rail, such as a sign that comes with a game, is none: counted as one, the whole row was taken for a single icon.
  const own = Array.from(rail.querySelectorAll<HTMLElement>('[role="tab"]')).filter((x) => x.getClientRects().length), home = own[0]?.parentElement;
  if (own.length >= 2 && home && rail.contains(home) && own.every((x) => x.parentElement === home)) return { tabs: own, box: home };
  // Whatever their size right now: one that has been squeezed to nothing still belongs in the row.
  const icons = Array.from(rail.querySelectorAll('svg, img')).filter((x) => !x.parentElement?.closest('svg') && x.getClientRects().length);
  if (icons.length < 2) return null;
  let box: Element = icons[0];
  while (box !== rail && !icons.every((i) => box.contains(i))) box = box.parentElement!;
  const tabs = Array.from(box.children).filter((x) => icons.some((i) => x.contains(i))) as HTMLElement[];
  return tabs.length >= 2 ? { tabs, box: box as HTMLElement } : null;
}

const SURFACES = `[data-scs-tile], [${GROUP}], .scs-quick`;
/** What Steam won't let become narrower than it likes, such as a slider, gets exactly the width there is for it in its row. */
const slimmedFor = new WeakMap<Element, number>();
function slim(card: HTMLElement, win: Window, u: number, to: number) {
  const free = (x: HTMLElement) => { x.removeAttribute(SLIM); x.style.removeProperty('--scs-sw'); };
  const width = Math.round(card.getBoundingClientRect().width);
  if (slimmedFor.get(card) !== width) { slimmedFor.set(card, width); card.querySelectorAll<HTMLElement>(`[${SLIM}]`).forEach(free); }
  const give = (x: HTMLElement, w: number) => { x.style.setProperty('--scs-sw', px(Math.max(40 * u, w))); x.setAttribute(SLIM, ''); };
  // Places first, looks only for the few that stand out: asking for the looks of every box took a third of the time it takes to open.
  const edges = new Map<Element, number>();
  const edge = (box: Element) => { let e = edges.get(box); if (e === undefined) { const s = win.getComputedStyle(box); edges.set(box, e = (parseFloat(s.paddingRight) || 0) + (parseFloat(s.borderRightWidth) || 0)); } return e; };
  card.querySelectorAll<HTMLElement>(`[${GROUP}]`).forEach((row) => {
    const own = row.getBoundingClientRect();
    if (own.right > to + 34 * u) give(row, to - own.left); // the row itself is too wide
    // From the outside in, so that each is measured in a box that already has its final width.
    row.querySelectorAll<HTMLElement>('div').forEach((x) => {
      const box = x.parentElement!, b = x.getBoundingClientRect();
      if (b.width < 2) return;
      const end = box.getBoundingClientRect().right - edge(box), over = b.right - end;
      // Steam's own rows reach a little past their box on purpose.
      if (over <= (box === row ? 34 : 2)) return;
      const look = win.getComputedStyle(x);
      if (/inline|none/.test(look.display) || /absolute|fixed/.test(look.position)) return;
      if (b.width >= 60 * u) { give(x, end - b.left); return; }
      // Something small, such as the number after a slider: the slider makes room for it.
      const before = x.previousElementSibling as HTMLElement | null;
      if (before?.hasAttribute(SLIM)) give(before, before.getBoundingClientRect().width - over);
    });
  });
}

/**
 * Brings the rows between two lines. Steam lets them reach past the box they are in, by how much depends on its version, so they are
 * measured and the box around them gets as much more room at its sides, or as much less.
 */
function fit(card: HTMLElement, win: Window, from: number, to: number): string {
  const all = Array.from(card.querySelectorAll<HTMLElement>(SURFACES)).filter((x) => x.getClientRects().length && x.getBoundingClientRect().height > 4 && !x.closest(PARKED));
  const field = classesOf('dialog')?.('Field');
  if (!all.length) return '';
  // Steam gives some boxes on the way a width of their own. They may not be wider than the card has room for.
  const spans = new Set<Element>();
  all.forEach((x) => { for (let e = x.parentElement; e && e !== card; e = e.parentElement) { if (spans.has(e)) break; spans.add(e); } });
  card.querySelectorAll(`[${SPAN}]`).forEach((x) => { if (!spans.has(x) && x.getClientRects().length) x.removeAttribute(SPAN); });
  spans.forEach((x) => { if (!x.hasAttribute(SPAN)) x.setAttribute(SPAN, ''); });
  let box: HTMLElement | null = all[0].parentElement;
  while (box && box !== card && (!all.every((x) => box!.contains(x)) || box.matches(`${SURFACES}, [data-scs-tiles], [data-scs-flow]`))) box = box.parentElement;
  if (!box || box === card || !card.contains(box)) return ', rows not in one box';
  card.querySelectorAll(`[${FIT}]`).forEach((x) => { if (x !== box && x.getClientRects().length) x.removeAttribute(FIT); });
  const measure = () => {
    let a = Infinity, b = -Infinity;
    all.forEach((x) => {
      const r = x.getBoundingClientRect(), more = x.hasAttribute(GROUP) && !x.hasAttribute(BARE) ? 9 : 0;
      a = Math.min(a, r.left - more); b = Math.max(b, r.right + more);
      // A field may reach a little past its row. One that reaches far past it doesn't give way, and more room at the side wouldn't help.
      if (field && more) x.querySelectorAll(field).forEach((f) => { const q = f.getBoundingClientRect(); if (q.width) { if (r.left - q.left < 34) a = Math.min(a, q.left - 9); if (q.right - r.right < 34) b = Math.max(b, q.right + 9); } });
    });
    return [a, b];
  };
  let [a, b] = measure();
  const most = 64 * win.innerHeight / 720; // whatever happens, the page is never squeezed
  for (let i = 0; i < 3 && (Math.abs(a - from) > 1 || Math.abs(b - to) > 1); i++) {
    const s = win.getComputedStyle(box);
    const l = Math.min(most, Math.max(0, parseFloat(s.paddingLeft) + from - a)), r = Math.min(most, Math.max(0, parseFloat(s.paddingRight) + b - to));
    box.style.setProperty('--scs-pl', px(l)); box.style.setProperty('--scs-pr', px(r));
    box.setAttribute(FIT, '');
    [a, b] = measure();
  }
  return `, rows ${Math.round(a)}-${Math.round(b)} for ${Math.round(from)}-${Math.round(to)}`;
}

/** Takes back the row the icons were forced into. Left behind by a reload or an update, Steam's rail would no longer be known by its shape. */
const unforce = (root: Element) => root.querySelectorAll<HTMLElement>('[style*="flex-direction: row !important"]').forEach((x) => ['display', 'flex-direction'].forEach((n) => x.style.removeProperty(n)));

export function unfloat(root: Element) {
  unforce(root);
  follows.get(root)?.mo.disconnect(); follows.delete(root);
  for (let x: Element | null = root; x; x = x.parentElement) x.removeAttribute(STILL);
  root.removeAttribute(LEAVING); root.removeAttribute('data-scs-wide');
  [root, ...Array.from(root.querySelectorAll(`[${PART}], [${GROUP}], [${LIST}], [${TOPTAB}], [${ROW}], [${FIT}], [${SPAN}], [${LINE}], [${RIM}], [${SLIM}], [${VOID}], [${BARE}], [${HEAD}]`))].forEach((x) => {
    [PART, GROUP, LIST, TOPTAB, ROW, FIT, SPAN, LINE, RIM, SLIM, VOID, BARE, HEAD].forEach((a) => x.removeAttribute(a));
    ['--scs-clip', '--scs-f', '--scs-t0', '--scs-tt', '--scs-t', '--scs-r', '--scs-b', '--scs-l', '--scs-up', '--scs-list', '--scs-pl', '--scs-pr', '--scs-cw', '--scs-cl', '--scs-sw', '--scs-rw', '--scs-rh', '--scs-tw', '--scs-tx', '--scs-ty', '--scs-o', '--scs-frost', '--scs-fs', '--scs-fp', '--scs-fk', '--scs-tn'].forEach((v) => (x as HTMLElement).style.removeProperty(v));
  });
  untile(root);
  unstep(root);
  root.removeAttribute(DROP);
  root.removeAttribute(LIVE);
  root.removeAttribute(PANED);
  root.removeAttribute(FROST);
  root.ownerDocument.querySelectorAll(`[${ABOVE}]`).forEach((x) => x.removeAttribute(ABOVE));
  root.removeAttribute(OPENING);
  root.removeAttribute(WAIT);
}

/** Where the card would begin in its window, without what was added at its left. */
const cardAt = (card: HTMLElement) => card.getBoundingClientRect().left - (parseFloat(card.style.getPropertyValue('--scs-cl')) || 0);

export function floatQuick(doc: Document, root: Element) {
  if (stopped) return; // a timer still under way when the plugin went must not start anything again: two of them would pull at the same glass
  const win = doc.defaultView!;
  if (!getSettings().floatQuick) { if (root.querySelector(`[${PART}]`)) unfloat(root); return; }
  if (refused.has(root)) return;
  if (!root.querySelector(`[${PART}="rail"]`)) unforce(root);
  const parts = find(root, win);
  if (!parts) hold(root);
  if (!parts) { if (root.querySelector(`[${PART}]`)) unfloat(root); return; }
  const { rail, card } = parts;
  root.querySelectorAll(`[${PART}="rail"], [${PART}="card"]`).forEach((x) => { if (x !== rail && x !== card) x.removeAttribute(PART); });
  // Steam's keyboard takes the lower part of this window away. Everything keeps its size then, there is just less room.
  const whole0 = heights.get(wideFor()) ?? win.innerHeight, typing = win.innerHeight < whole0 * 0.8, // without the keyboard it has two heights, a tenth apart
     u = (typing ? whole0 : win.innerHeight) / 720;
  if (!typing) heights.set(wideFor(), win.innerHeight);
  if (typing) doc.documentElement.style.setProperty('--scs-vh', `${whole0}px`); else doc.documentElement.style.removeProperty('--scs-vh');
  // Some of Steam's panels are as wide as what is in them, and would grow with every bit of room made inside. So the width it had
  // before anything was changed is held on to.
  const kept = natural.get(card);
  // With a chat open Steam shows the whole of its window, otherwise only its left part. What was measured in one says nothing about the other.
  const at = boxOf(win), broad = !!at && win.innerWidth - Math.max(0, at.right - (win.screen?.width || Infinity)) > 480 * u, shape = win.innerWidth + (broad ? 0.5 : 0);
  if (at) { follow(doc, root); foresee(doc); }
  if (at) root.toggleAttribute('data-scs-wide', broad); // closed it can't be told, and it opens as it was left
  const sized = (width: number) => {
    const more = getSettings().quickTabs === 'top' && width < 300 * u ? Math.min(300 * u - width, Math.max(0, placeOf(rail).width - 4 * u)) : 0;
    wider.set(card, more);
    // Every entry in the bar gets the same room, so more of them make the panel wider, as far as the screen's edge allows.
    const tabs = getSettings().quickTabs === 'top' && width < 300 * u && at ? iconsOf(rail)?.tabs.length ?? 0 : 0;
    // Steam's panel keeps its width in its own pixels however tall the screen is: with a small scale on a large screen ours would leave it.
    const room = at && !broad ? Math.min(win.innerWidth, (win.screen?.width || Infinity) - at.left) - 16 * Math.min(1, u) : Infinity;
    const scr = `${win.innerWidth}x${win.innerHeight} ${win.screen?.width}`, here = cardAt(card);
    if (at && !broad && root.hasAttribute(DROP) && !root.hasAttribute(OPENING) && here >= 0 && here < room / 2 && (begins?.for !== scr || Math.abs(begins.at - here) > 1)) { begins = { at: here, for: scr }; try { localStorage.setItem(BEGINS, JSON.stringify(begins)); } catch { /* then only for now */ } }
    const starts = begins?.for === scr && here > room / 2 ? begins.at : here;
    const grow = Math.max(0, Math.min(31 * u, tabs * 41 * u + 31.5 * u - width - more));
    const put = (name: string, v: string) => { if (card.style.getPropertyValue(name) !== v) card.style.setProperty(name, v); };
    const whole = width + more + grow, fits = room - Math.max(0, starts - more);
    put('--scs-cw', `${Math.round(Math.max(Math.min(width, 240), Math.min(whole, fits)) * 10) / 10}px`); put('--scs-cl', `${-more}px`);
  };
  if (!card.hasAttribute(PART) || !kept || kept.for !== shape) {
    if (kept) { card.removeAttribute(PART); card.style.removeProperty('--scs-cw'); card.style.removeProperty('--scs-cl'); wider.delete(card); }
    // Steam's own panel is never this wide; it is being stretched by something in it, and would leave the screen.
    // With a chat it always has Steam's full width for it, which the panel itself only gets a little later.
    const now = card.getBoundingClientRect().width, w = broad ? win.innerWidth * 806 / 854 : now > 380 * u ? Math.min(now, knownRoom ?? 264 * u) : now;
    if (now > 380 * u && !broad) guessed.add(card);
    if (w > 240 * u) { natural.set(card, { width: w, for: shape }); sized(w); }
  } else sized(kept.width);
  if (card.style.getPropertyValue('--scs-cw')) card.setAttribute(PART, 'card');
  let c = card.getBoundingClientRect();
  const r = placeOf(rail);
  if (c.height < 200 || c.width < 150) return;
  root.removeAttribute(WAIT);
  patience.delete(root);
  const set = (el: HTMLElement, name: string, value: string) => { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); };

  // In the corner where its sign is, clear of the edges. With the icons beside the page it stays below the bar on Home.
  // Writing in a chat takes half the screen for the keyboard. Without the icons, which can't be reached then, more of what was said stays in view.
  const compact = typing && broad;
  root.toggleAttribute('data-scs-writing', compact);
  const games = belowGames(broad), from0 = games ? games - (at?.top ?? topOf(win)) + 14 * u : underBar() && getSettings().quickTabs !== 'top' ? 0.1 * (typing ? whole0 : win.innerHeight) : 24 * u;
  const top = Math.min(from0, Math.max(8 * u, from0 - c.top));
  // What can be seen ends at the window, or before it where the window itself is larger than the screen.
  const left0 = leftOf(win), past = left0 + win.innerWidth - (win.screen?.width || Infinity);
  // Where the window can tell its place, what lies on the screen is known exactly. Its shape alone says little: on one screen it is just narrow enough, on another it isn't.
  // Where even Steam doesn't tell, its width is held against the screen's.
  const inSight = win.innerWidth - past, told = left0 > 0 && past > win.innerWidth * 0.12 && inSight > (at ? 200 : 240 * u) && inSight < 480 * u;
  const small = told || win.innerWidth < win.innerHeight * 1.2 || win.innerWidth < (win.screen?.width || 0) * 0.75; // a window of its own, not the whole screen
  const talk = small && (at ? broad : chatting(card, c.left, u)); // Steam keeps the place to write, out of sight, when a chat has been left
  root.toggleAttribute(LIVE, small && overGame());
  // Steam's top line has a copy of its own in this window.
  if (small && getSettings().hideTop) {
    const line = Array.from(doc.querySelectorAll('#header, div')).find((x) => {
      if (x.contains(card) || x.closest(`[${PART}="card"], [${PART}="rail"], .scs-layer`)) return false;
      const b = x.getBoundingClientRect();
      return b.top < 6 && b.top > -20 && b.height > 22 * u && b.height < 70 * u && b.width > win.innerWidth * 0.4 && !!x.querySelector('svg, img');
    });
    doc.querySelectorAll(`[${ABOVE}]`).forEach((x) => { if (x !== line) x.removeAttribute(ABOVE); });
    line?.setAttribute(ABOVE, '');
  }
  // Such a window hangs over the side of the screen, by as much as a chat needs, and can't tell. Without a chat this much of it is seen.
  const shown = small && !talk ? c.left + (wider.get(card) ?? 0) + ROOM * u : Infinity;
  const visible = told ? inSight : Math.min(shown, win.innerWidth - (past > 12 * u && past < win.innerWidth * 0.12 ? past : 0));
  // Steam's panel may reach out of view by itself. Much further, and it is only still sliding in.
  const opening = root.hasAttribute(OPENING);
  const seen = c.right - visible, moved = Math.abs((lastRight.get(root) ?? 1e6) - c.right) > 0.5;
  if (moved) restless.set(root, Date.now());
  // Two looks within one frame see the same place even while it slides.
  const still = !moved && Date.now() - (restless.get(root) ?? 0) > 90;
  // Closed, it is parked beside the screen. That says nothing about where it will stand.
  const shownNow = root.hasAttribute(DROP);
  if (still && !opening && shownNow && seen <= 90 * u) knownOut = seen;
  // At rest and still far out of view: not on its way in, but too wide. It gets the room there is between its left side and the edge.
  const room = visible - c.left - (wider.get(card) ?? 0);
  let cutTo = '';
  // The other way round for a chat: Steam moves its panel to the left to have room for the messages beside the list of friends.
  const spare = -seen > 60 * u && (talk || room < win.innerWidth * 0.9);
  if (still && !opening && (seen > (guessed.has(card) ? 3 : 30) * u || spare) && room > 140 * u && natural.has(card)) {
    cutTo = `, was ${Math.round(c.width)} wide`;
    if (room < 380 * u) knownRoom = room;
    knownOut = 0;
    guessed.add(card);
    natural.set(card, { width: room, for: shape });
    sized(room);
    c = card.getBoundingClientRect();
    if (c.right - visible > 30 * u) knownOut = c.right - visible; // it won't be narrowed: then everything moves in from the edge instead
  }
  // On its way in it is as far out as it was last time, not where it happens to be right now.
  const reach = c.right - visible;
  // Standing still, what counts is where it really is, whatever was expected.
  const out = still && !opening && visible - c.left > 140 * u ? Math.max(reach, -8 * u) : (opening || reach > 90 * u) && knownOut !== null ? knownOut : reach > 90 * u ? 0 : reach;
  const settled = still && !opening && shownNow && visible - c.left > 140 * u, kind = `${win.innerHeight} ${small} ${talk}`;
  // On its way in it already has the shape it will have at rest. Otherwise its edge would move once more after it has arrived.
  // Never seen at rest at this size: Steam moves the panel with a transform, and without that it already lies where it will stand.
  let ends = out;
  if (!settled && (told || !small) && knownRight?.for !== kind) {
    let slid = 0;
    for (let x = card.parentElement; x; x = x.parentElement) { const m = /^matrix\(1, 0, 0, 1, (-?[\d.]+),/.exec(win.getComputedStyle(x).transform); if (m) slid += parseFloat(m[1]); }
    const rests = c.right - slid - visible;
    if (rests <= 90 * u) ends = rests;
  }
  const right = !settled && knownRight?.for === kind ? knownRight.at : talk ? (at ? 36 : 4) * u : Math.max(8 * u, 24 * u + Math.max(ends, -8 * u));
  if (settled && (knownRight?.at !== right || knownRight.for !== kind)) { knownRight = { at: right, for: kind }; try { localStorage.setItem(RIGHT, JSON.stringify(knownRight)); } catch { /* then only until the next start */ } }
  const left = 10 * u, end = Math.max(8 * u, 48 * u - Math.max(0, win.innerHeight - c.bottom)); // above the button hints
  if (moved || !still || Math.abs((lastRight.get(root) ?? 1e6) - c.right) > 0.5) {
    lastRight.set(root, c.right);
    if (!waits.has(root)) { waits.add(root); later(window, 'quick', () => { waits.delete(root); if (root.isConnected) floatQuick(doc, root); }, 140); }
  }
  const lying = getSettings().quickTabs === 'top' ? iconsOf(rail) : null;
  const shell = lying && !compact ? (BAR + GAP) * u : 0; // where the page's own surface begins
  const height = lying ? shell + 10 * u : 0;
  // Some pages begin a little higher than the box they are in, and would touch the icons.
  const had = parseFloat(card.style.getPropertyValue('--scs-tt')) || 0;
  const tops = lying ? leaves(card, win).filter((x) => !x.el.closest(`[${LIST}]`) && Number(win.getComputedStyle(x.el).opacity) > 0.1 && x.box.left < c.right && x.box.right > c.left && x.box.top > c.top).map((x) => x.box.top) : [];
  // So does the head of a chat, whose colour reaches higher than its words.
  if (lying) card.querySelectorAll('div').forEach((x) => {
    const b = x.getBoundingClientRect();
    if (b.width < 60 * u || b.height < 20 * u || b.height > 160 * u || b.top <= c.top || b.top > c.top + top + height + 24 * u || b.right <= c.left || x.hasAttribute(PART) || (x.closest(`[${LIST}]`)?.scrollTop ?? 0) > 0) return;
    const st = win.getComputedStyle(x);
    if (st.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(st.backgroundColor)) tops.push(b.top);
  });
  const asked = tops.length ? Math.max(0, Math.min(46 * u, had + c.top + top + height - Math.min(...tops))) : 0;
  // It is worked out from rows that move along with it. Less than a pixel is only rounding, and following that would never end: the page would shake.
  const lower = Math.abs(asked - had) < 1 ? had : asked < 1 ? 0 : asked;
  set(card, '--scs-tt', px(lower));
  set(card, '--scs-t0', px(top + shell)); set(card, '--scs-t', px(top + height + lower)); set(card, '--scs-r', px(right)); set(card, '--scs-b', px(end)); set(card, '--scs-l', px(left));
  card.setAttribute(PART, 'card');
  rail.setAttribute(PART, 'rail');
  for (let x = rail.parentElement; x; x = x.parentElement) { if (x.contains(card)) x.setAttribute(PART, 'clear'); if (x === root) break; }
  // Boxes between the rail and what it shares with the card, too.
  for (let x = rail.parentElement; x && !x.contains(card); x = x.parentElement) x.setAttribute(PART, 'clear');
  set(card, '--scs-u', String(Math.round(u * 1000) / 1000));
  groupRows(card);
  stepRows(card);
  charges(card);
  headings(card, win);
  // Lines between Steam's sections: the surfaces separate them already.
  card.querySelectorAll('div, hr').forEach((x) => {
    if (x.firstElementChild || x.textContent || x.closest('.scs-quick, svg')) return;
    const b = x.getBoundingClientRect();
    if (b.height > 0 && b.height <= 3 * u && b.width > c.width * 0.5 && !x.closest('[style*="slider"]')) x.setAttribute(LINE, '');
  });

  // A line down the side of something that has nothing to show here.
  card.querySelectorAll<HTMLElement>('div').forEach((x) => {
    if (x.hasAttribute(VOID) || x.childElementCount > 40 || x.closest('.scs-quick, svg')) return;
    const b = x.getBoundingClientRect();
    if (b.height > c.height * 0.4 && b.left > c.left + 40 * u && !x.textContent?.trim() && !x.querySelector('svg, img, input, button, canvas, iframe, video')) x.setAttribute(VOID, '');
  });
  card.querySelectorAll<HTMLElement>(`[${VOID}]`).forEach((x) => { if (x.textContent?.trim() || x.querySelector('svg, img, input, button, canvas, iframe, video')) x.removeAttribute(VOID); });

  // The page can share the card with something beside it, such as a chat. Then its rows end where their own column does.
  let to = c.right - right - 7 * u;
  for (let x = card.querySelector(SURFACES)?.parentElement; x && x !== card; x = x.parentElement) {
    if (win.getComputedStyle(x).overflowX === 'visible') continue;
    const b = x.getBoundingClientRect();
    if (b.width > 120 * u && b.right < to - 20 * u) to = b.right - 7 * u;
  }
  slim(card, win, u, to);
  const rowsAt = fit(card, win, c.left + left + 7 * u, to);

  // A list as tall as Steam's own panel would run on below the card, with its last rows out of reach.
  const floor = c.bottom - end;
  const lists = scrollers(card, win).filter((x) => x !== card);
  lists.forEach((x) => { x.setAttribute(LIST, ''); set(x, '--scs-list', px(Math.max(80, floor - 6 * u - x.getBoundingClientRect().top))); });

  // Always the same height, or only as tall as what is in it. Either way Steam's boxes keep their size, so this can't affect the page.
  const all = leaves(card, win);
  let foot = end, filled = broad; // a chat always has the full height
  if (!broad && getSettings().quickAdaptive && !lists.some((x) => x.scrollHeight > x.clientHeight + 4)) {
    const seen = (boxes: DOMRect[]) => boxes.filter((b) => b.height > 1 && b.height < c.height * 0.6 && b.right > c.left && b.left < c.right && b.top < floor);
    const boxes = (s: string) => seen(Array.from(card.querySelectorAll(s)).map((x) => x.getBoundingClientRect())), inside = [...seen(all.map((x) => x.box)), ...boxes(`[data-scs-tile], [${GROUP}], .scs-q-row`)];
    const last = Math.max(0, ...inside.map((b) => b.bottom), ...boxes('.scs-l-tile, .scs-q-bright').map((b) => b.bottom - 6 * u)); // these reach almost to the sides, and want the same below
    filled = inside.length > 0;
    if (inside.length) foot = Math.max(end, Math.min(c.height - top - shell - (lying ? 110 : 160) * u, c.bottom - last - 16 * u));
  }
  set(card, '--scs-f', px(foot));
  card.toggleAttribute(RIM, getSettings().liquid && getSettings().glass > 0 && card.scrollHeight <= card.clientHeight + 4);
  set(card, '--scs-clip', `inset(${px(top + shell)} ${px(right)} ${px(foot)} ${px(left)} round var(--scs-corner))`);

  // The rail: just around its icons, its top level with the card's.
  const icons = Array.from(rail.querySelectorAll('svg, img')).filter((x) => !x.parentElement?.closest('svg')).map((x) => x.getBoundingClientRect()).filter((b) => b.width > 6);
  root.querySelectorAll(`[${TOPTAB}], [${ROW}]`).forEach((x) => { if (!lying || !(lying.tabs.includes(x as HTMLElement) || x === lying.box || (x.contains(lying.box) && rail.contains(x)))) { x.removeAttribute(TOPTAB); x.removeAttribute(ROW); } else if (x.hasAttribute(TOPTAB) && !lying.tabs.includes(x as HTMLElement)) x.removeAttribute(TOPTAB); }); // a box around the icons that keeps the mark of one would hold every selection
  if (lying) {
    // The rail keeps its place and size, as everything beside it depends on them; only its icons lie down and move over the card.
    if (!rail.hasAttribute(ROW)) { set(rail, '--scs-rw', px(r.width)); set(rail, '--scs-rh', px(r.height)); }
    const pad = 7 * u, wide = c.width - left - right - 2 * pad, each = Math.min(wide / lying.tabs.length, (broad ? 56 : 76) * u);
    const from = c.left + left + pad + (broad ? (wide - each * lying.tabs.length) / 2 : 0); // in the middle above a chat
    set(rail, '--scs-tn', String(lying.tabs.length));
    set(rail, '--scs-tw', px(each));
    lying.tabs.forEach((t, i) => set(t, '--scs-o', String(i > 0 && !ordered() && isDecky(t) && /_6$/.test(lying.tabs[i - 1].id || '_6') ? 2 * i - 3 : 2 * i)));
    lying.tabs.forEach((t) => { if (!t.hasAttribute(TOPTAB)) t.setAttribute(TOPTAB, ''); });
    for (let x: Element | null = lying.box; x; x = x.parentElement) {
      // Steam builds this anew on some pages, so what a box is can change.
      const what = x === lying.box ? (x === rail ? 'both' : 'icons') : ''; // "both": the icons lie right in the rail, which has to keep its size
      if (x.getAttribute(ROW) !== what) x.setAttribute(ROW, what);
      if (x === rail) break;
    }
    // Still one below the other? Then something of Steam's is stronger than the style sheet.
    const [one, two] = lying.tabs.map((t) => t.getBoundingClientRect());
    if (two.top - one.top > 10 * u) { lying.box.style.setProperty('display', 'flex', 'important'); lying.box.style.setProperty('flex-direction', 'row', 'important'); }
    const now = lying.tabs[0].getBoundingClientRect();
    const was = [parseFloat(rail.style.getPropertyValue('--scs-tx')) || 0, parseFloat(rail.style.getPropertyValue('--scs-ty')) || 0];
    if (Math.abs(from - now.left) > 0.6 || Math.abs(c.top + top + pad - now.top) > 0.6) { set(rail, '--scs-tx', px(was[0] + from - now.left)); set(rail, '--scs-ty', px(was[1] + c.top + top + pad - now.top)); }
  } else if (icons.length) {
    const gap = r.width / 2;
    const shift = parseFloat(rail.style.getPropertyValue('--scs-up')) || 0;
    const from = Math.min(...icons.map((b) => b.top + b.height / 2)) - gap, to = Math.max(...icons.map((b) => b.top + b.height / 2)) + gap;
    const side = r.width * 0.08;
    set(rail, '--scs-clip', `inset(${px(from - r.top)} ${px(side)} ${px(r.bottom - to)} ${px(side)} round min(${px(gap)}, var(--scs-pill-r, 99px)))`);
    // Measured without the shift it has already been given.
    set(rail, '--scs-up', px(shift + (c.top + top) - from));
  }

  if ((settled || (at && shownNow)) && !root.hasAttribute(LIVE)) {
    // Without the way Steam still has to slide it: its place is known before it is there.
    let slid = 0;
    if (!settled) for (let x = card.parentElement; x; x = x.parentElement) { const m = /^matrix\(1, 0, 0, 1, (-?[\d.]+),/.exec(win.getComputedStyle(x).transform); if (m) slid += parseFloat(m[1]); }
    const pane = (l: number, t: number, w: number, h: number, round: string) => ({ right: visible - l + slid - w, top: t, width: w, height: h, round });
    const main = mainDoc()?.defaultView, l = c.left + left;
    // Steam's window begins a little below the top of the screen. Where it can't tell, it lies in the middle.
    // Its box in the page tells both ways; what the window says of itself can be 0, 0 while it stands elsewhere.
    const down = at && main ? at.top : told && main ? topOf(win) - main.screenY : main ? Math.max(0, (main.innerHeight - win.innerHeight) / 2) : 0;
    const panes = [pane(l, down + c.top + top + shell, c.right - right - l, c.bottom - foot - (c.top + top + shell), `${Math.max(0, Math.min(60, Number(getSettings().corner) || 0))}px`)];
    const spots = lying?.tabs.map((x) => x.getBoundingClientRect()).filter((b) => b.width) ?? [];
    if (spots.length && !compact) panes.push(pane(Math.min(...spots.map((b) => b.left)) - 7 * u, down + c.top + top, Math.max(...spots.map((b) => b.right)) - Math.min(...spots.map((b) => b.left)) + 14 * u, BAR * u, 'var(--scs-pill-r, 99px)'));
    const page = pageOf(root, broad), full = filled || !getSettings().quickAdaptive || lists.some((x) => x.scrollHeight > x.clientHeight + 4);
    // Measured while the window was still out of sight, it may lie anywhere: good enough for now, but nothing to go by later.
    const shapeNow = `${wideFor()} ${win.innerWidth}x${win.innerHeight}`;
    if (shapeNow !== laidFor && !typing) { laidFor = shapeNow; laid.clear(); }
    if (full && !typing && (at || win.screenX > 0)) {
      laid.set(page, panes);
      const now = JSON.stringify({ for: laidFor, pages: [...laid].slice(-12) });
      if (settled && now !== stored) try { localStorage.setItem(GLASS, stored = now); } catch { /* then only until the next start */ }
    }
    if (full && broad && settled && !typing && JSON.stringify(wideGlass?.panes) !== JSON.stringify(panes)) { wideGlass = { for: chatFor(), panes }; try { localStorage.setItem(WIDE, JSON.stringify(wideGlass)); } catch { /* then only for now */ } }
    layPanes(full ? panes : glassOf(root, broad) ?? panes, opening ? 'now' : undefined);
    mainDoc()?.body.toggleAttribute('data-scs-chat', broad && !games);
  }
  // With a game running only a guess says that the page is what lies below; then the panel keeps some glass of its own.
  root.toggleAttribute(PANED, getSettings().liquid && anyPanes() && !runningIds().length);

  // The picture lies where the game is: the panel's window ends at the right edge of the screen, or hangs over it.
  const frost = root.hasAttribute(LIVE) ? frostNow() : null;
  root.toggleAttribute(FROST, !!frost);
  if (frost) {
    const tall = win.innerHeight, wide = tall * frost.ratio;
    const shade = String(frostShade(frost.tone, frostTint()));
    set(card, '--scs-fk', shade); if (lying) set(lying.box, '--scs-fk', shade);
    set(card, '--scs-frost', frost.css); set(card, '--scs-fs', `${px(wide)} ${px(tall)}`); set(card, '--scs-fp', `${px(visible - wide - c.left)} ${px(-c.top)}`);
    if (lying) { set(lying.box, '--scs-frost', frost.css); set(lying.box, '--scs-fs', `${px(wide)} ${px(tall)}`); set(lying.box, '--scs-fp', `${px(visible - wide - c.left - left)} ${px(-c.top - top)}`); }
  } else { card.style.removeProperty('--scs-frost'); lying?.box.style.removeProperty('--scs-frost'); }
  watch(doc, root);

  // Nothing may be cut off at the sides or the top. Compared with the card itself, so it holds while Steam still slides it in.
  const cut = all.filter(({ el, box }) => {
    const list = el.closest(`[${LIST}]`)?.getBoundingClientRect();
    if (list && (box.top < list.top - 1 || box.bottom > list.bottom + 1)) return false; // scrolled away for now
    // Things Steam itself keeps out of sight, or half beside its panel, are none of ours. A few pixels are only empty edge.
    if (box.left < c.left - 1 || box.right > c.right + 1 || box.top < c.top - 1 || Number(win.getComputedStyle(el).opacity) < 0.1) return false;
    const edge = 6 * u;
    return box.width < c.width * 0.95 && (box.left < c.left + left - edge || box.right > c.right - right + edge || box.top < c.top + top + shell - edge);
  });
  const lost = lists.some((x) => x.getBoundingClientRect().bottom > floor + 2 && x.scrollHeight > x.clientHeight + 4);
  const size = (b: DOMRect) => [b.left, b.top, b.width, b.height].map(Math.round).join(' ');
  // One odd thing in one page is no reason to give up the card; much of a page missing is.
  const bad = lost || cut.length > Math.max(1, all.length * 0.2);
  const now = Date.now();
  if (!bad) doubted.delete(root);
  else if (now - (doubted.get(root) ?? now) < 1500) {
    // Steam may be halfway through building a page, and changes come in by the dozen then: only time tells.
    if (!doubted.has(root)) doubted.set(root, now);
    later(window, 'quick', () => { if (root.isConnected) floatQuick(doc, root); }, 500);
    return;
  }
  if (bad) {
    doubted.delete(root);
    refused.add(root);
    unfloat(root);
    liftPanes(); // Steam's own look has no glass behind it
    report('Quick Access card', `not used: ${lost || !cut.length ? 'list too long' : `"${(cut[0].el.textContent || cut[0].el.tagName).trim().slice(0, 24)}" at ${size(cut[0].box)}`}, panel ${size(c)}, icons ${size(r)}`);
    return;
  }
  report('Quick Access card', `${cut.length ? `partly cut: "${(cut[0].el.textContent || cut[0].el.tagName).trim().slice(0, 24)}", ` : ''}panel ${size(c)}, icons ${size(r)}, window ${win.innerWidth} ${win.innerHeight}, screen ${win.screen?.width} at ${win.screenX}${small ? `, own window${talk ? ' with a chat' : ''}` : ''}, seen to ${Math.round(visible)}${rowsAt}${cutTo}`);
}

/** Steam's keyboard goes: the glass takes its full height again along with that, not once Steam has made its window tall again. */
export function keysGone() {
  cards.forEach((root) => {
    if (stopped || !root.isConnected || !root.hasAttribute(DROP) || root.hasAttribute(LIVE)) return;
    const known = glassOf(root, root.hasAttribute('data-scs-wide'));
    if (known) layPanes(known);
  });
}

/** Starts the drop as the menu opens; called the moment Steam changes anything in it. */
export function dropQuick(root: Element) {
  if (stopped) return;
  let open = false;
  try { open = anyMenu() === 2; } catch { /* no drop then */ }
  if (root.hasAttribute(DROP) === open) return;
  root.toggleAttribute(DROP, open);
  if (open) {
    // With a chat still open it comes back as wide as it was left.
    const known = glassOf(root, root.hasAttribute('data-scs-wide') && /_3$/.test(root.querySelector('[role="tab"][aria-selected="true"]')?.id ?? ''));
    if (known) layPanes(known, 'now'); else liftPanes();
  }
  brighten(open);
  root.toggleAttribute(LEAVING, !open && getSettings().floatQuick && !!root.querySelector(`[${PART}="card"]`));
  const win = root.ownerDocument.defaultView;
  if (open && win && getSettings().floatQuick) for (let x: Element | null = root; x; x = x.parentElement) {
    const s = win.getComputedStyle(x);
    if (s.position === 'fixed' && /transform|all/.test(s.transitionProperty) && parseFloat(s.transitionDuration) > 0) x.setAttribute(STILL, '');
  }
  // Steam's box goes back beside the screen once nothing of it is seen any more.
  if (!open) later(window, 'quick', () => { if (root.hasAttribute(DROP)) return; for (let x: Element | null = root; x; x = x.parentElement) x.removeAttribute(STILL); }, 140);
  if (!open) later(window, 'quick', () => { if (!root.hasAttribute(DROP)) root.removeAttribute(LEAVING); }, 600);
  if (open) {
    root.setAttribute(OPENING, '');
    const doc = root.ownerDocument;
    later(window, 'quick', () => { root.removeAttribute(OPENING); if (root.isConnected) floatQuick(doc, root); }, 520);
    // Steam may add to it a little later still.
    [1100, 2200].forEach((ms) => later(window, 'quick', () => { if (root.isConnected) floatQuick(doc, root); }, ms));
  }
  if (open) refused.delete(root); // every time it opens is a new chance
}
