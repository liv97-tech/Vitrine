import { every, later, observe } from './guard';
import { classesOf } from './classes';
import { lift, lower, release } from './topLayer';
import { ICON, iconFor, place as drawIcon, setIcon } from './rowIcons';
import { report } from './report';
import { getSettings } from './settings';
import { artFor, currentPath, gameById } from './steam';

/*
 * Steam's own game menu, shown in the middle of the screen like the options menu on Home. Steam still builds the menu, so every entry
 * (and anything other plugins add) stays; only its place and look change. Other menus and dropdowns are left alone.
 */

const lookUp = () => classesOf('contextMenu');

const MAIN = 'data-scs-menu'; // holds the level: 0 is the menu itself, 1 and up are its submenus
const TITLE = 'data-scs-title';
const EYEBROW = 'data-scs-eyebrow';
const SPACE = 'data-scs-space';
const KIND = 'data-scs-kind';
const ART = 'data-scs-art'; // the game's picture on top, in place of its name
const UNDER = 'data-scs-under'; // a submenu lies over it

const fiberOf = (el: Element): any => { const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$')); return key ? (el as any)[key] : null; };

/** The game a menu belongs to, read from the React component that made it; null for any other menu. */
function gameOf(menu: Element, rows: Element[]): { id: string; name: string } | null {
  // Steam may build the box around the component that knows the game, so look up from the rows inside it as well.
  for (const el of [rows[0], rows[rows.length - 1], menu]) {
    let fiber = el && fiberOf(el);
    for (let i = 0; fiber && i < 60; i++, fiber = fiber.return) {
      const p = fiber.memoizedProps ?? fiber.pendingProps;
      const app = p?.overview ?? p?.app;
      if (app?.appid && app.display_name) return { id: String(app.appid), name: app.display_name };
    }
  }
  // On a game's own page, the menu with Properties and Manage in it is that game's.
  const kinds = rows.map((r) => iconFor(r.textContent ?? ''));
  const id = /^\/library\/app\/(\d+)/.exec(currentPath())?.[1];
  return id && kinds.includes('sliders') && (kinds.includes('tools') || kinds.includes('star') || kinds.includes('unstar')) && gameById(id) ? { id, name: gameById(id)!.name } : null;
}

/** SteamGridDB translates its own entry, so it is known by the key it gives it. */
function fromSteamGridDB(row: Element): boolean {
  const key = Object.keys(row).find((k) => k.startsWith('__reactFiber$'));
  let fiber = key ? (row as any)[key] : null;
  for (let i = 0; fiber && i < 6; i++, fiber = fiber.return) if (String(fiber.key).includes('sgdb')) return true;
  return false;
}

export function watchGameMenus(doc: Document): () => void {
  const c = lookUp();
  if (!c) return () => {};
  const container = c('BasicContextMenuContainer');
  const icons = (menu: Element) => menu.querySelectorAll(c('contextMenuItem')).forEach((row) =>
    setIcon(row, fromSteamGridDB(row) ? 'photo' : iconFor(row.textContent ?? '') ?? 'dot'));

  const undo = (el: Element) => {
    lower(el);
    el.querySelectorAll(`[${ICON}]`).forEach((row) => row.removeAttribute(ICON));
    [MAIN, TITLE, EYEBROW, KIND, ART, UNDER].forEach((a) => el.removeAttribute(a));
  };

  /** The game's picture, once one of its addresses loads. Until then its room is kept, so nothing jumps. */
  const picture = (el: HTMLElement, id: string) => {
    const g = gameById(id);
    const list = g ? artFor(g).wide.slice() : [];
    const next = () => {
      const src = list.shift();
      if (!src) { el.removeAttribute(ART); return; }
      const img = doc.createElement('img');
      img.onload = () => { el.style.setProperty('--scs-art', `url("${src.replace(/["\\\n]/g, encodeURIComponent)}")`); el.setAttribute(ART, 'on'); };
      img.onerror = next;
      img.src = src;
    };
    if (!list.length) return;
    el.setAttribute(ART, 'wait');
    next();
  };

  /** Only the front menu is seen: through glass, the one behind it would show. */
  const cover = (parent: Element, sub: Element) => {
    const win = doc.defaultView!;
    parent.setAttribute(UNDER, '');
    const timer = every(win, 'menus', () => {
      if (parent.isConnected && sub.isConnected && sub.getClientRects().length && sub.hasAttribute(MAIN)) return;
      win.clearInterval(timer);
      parent.removeAttribute(UNDER);
    }, 50);
  };

  /** Lifts the panel out of Steam's boxes. If it still isn't whole and in the middle, Steam's own menu is better than half a panel. */
  const place = (el: Element, tries = [0, 50, 150, 350]) => {
    if (tries.length === 4) lift(el as HTMLElement);
    const box = el.getBoundingClientRect();
    const { innerWidth: w = 0, innerHeight: h = 0 } = doc.defaultView ?? {};
    const off = Math.abs(box.left + box.width / 2 - w / 2) > 4 || Math.abs(box.top + box.height / 2 - h / 2) > 4;
    const wrong = !!h && (off || box.top < 0 || box.height < 40);
    report('Game menu', `${wrong ? 'not in place' : 'ok'}, box ${[box.left, box.top, box.width, box.height].map(Math.round).join(' ')} in ${w} ${h}`);
    if (!wrong) { icons(el); tidy(el); return; }
    // Steam builds some menus hidden first and shows them a moment later.
    const [, ...rest] = tries;
    if (!rest.length || !el.isConnected) { undo(el); icons(el); tidy(el); return; }
    later(doc.defaultView!, 'menus', () => { if (el.isConnected && el.hasAttribute(MAIN)) place(el, rest); }, rest[0]);
  };

  /**
   * Steam pads its menus with empty spacers and heights meant for its own rows. Those are taken out, and whatever is
   * still uneven above the first row or below the last is measured and made even.
   */
  const tidy = (el: Element) => {
    const contents = el.querySelector<HTMLElement>(c('contextMenuContents'));
    const rows = [...el.querySelectorAll<HTMLElement>(c('contextMenuItem'))].filter((x) => x.getClientRects().length);
    if (!contents || !rows.length) return;
    const line = c('ContextMenuSeparator');
    const look = (parent: Element) => Array.from(parent.children).forEach((x) => {
      if (rows.includes(x as HTMLElement) || x.matches(line)) return;
      if (rows.some((row) => x.contains(row))) { x.setAttribute(SPACE, 'wrap'); look(x); return; }
      const empty = !x.textContent?.trim() && !x.querySelector('img, svg, input') && !x.querySelector(line);
      if (empty && x.getBoundingClientRect().height > 6) x.setAttribute(SPACE, 'empty');
    });
    look(contents);
    if (el.hasAttribute(MAIN)) for (let x = contents.parentElement; x && x !== el; x = x.parentElement) x.setAttribute(SPACE, 'wrap');
    if (contents.scrollHeight > contents.clientHeight + 4) return; // a long list that scrolls
    const inner = el.hasAttribute(MAIN) ? 0 : 8;
    const gaps = () => {
      const box = contents.getBoundingClientRect();
      const scale = box.height / (contents.offsetHeight || box.height) || 1; // while it is still growing into place
      return [(rows[0].getBoundingClientRect().top - box.top) / scale - contents.clientTop, (box.bottom - rows[rows.length - 1].getBoundingClientRect().bottom) / scale - contents.clientTop];
    };
    const [top, bottom] = gaps();
    if (Math.abs(top - inner) > 2) rows[0].style.setProperty('margin-top', `${parseFloat((doc.defaultView ?? window).getComputedStyle(rows[0]).marginTop) + inner - top}px`, 'important');
    if (Math.abs(top - inner) > 2 || Math.abs(bottom - inner) > 2) {
      contents.style.setProperty('justify-content', 'flex-start', 'important');
      // By the last row's own space if that will do: a fixed height squeezes the rows together when Steam adds some a moment later, such as the chats to share to.
      const last = rows[rows.length - 1], over = gaps()[1] - inner, had = last.style.getPropertyValue('margin-bottom');
      if (Math.abs(over) > 2) {
        last.style.setProperty('margin-bottom', `${parseFloat((doc.defaultView ?? window).getComputedStyle(last).marginBottom) - over}px`, 'important');
        if (Math.abs(gaps()[1] - inner) > 2) { if (had) last.style.setProperty('margin-bottom', had); else last.style.removeProperty('margin-bottom'); }
      }
      const extra = gaps()[1] - inner;
      if (Math.abs(extra) > 2) contents.style.setProperty('height', `${contents.offsetHeight - extra}px`, 'important');
    }
    report('Menu width', `box ${Math.round(el.getBoundingClientRect().width)}, row ${Math.round(rows[0].getBoundingClientRect().width)}`);
    report('Menu spacing', `was ${Math.round(top)} above, ${Math.round(bottom)} below, now ${gaps().map(Math.round).join(' and ')}`);
  };

  /** Steam's Power menu, known by what is in it. */
  const isPower = (rows: Element[]) =>
    rows.map((row) => iconFor(row.textContent ?? '')).filter((i) => i === 'moon' || i === 'power' || i === 'restart').length >= 2;

  const mark = (el: HTMLElement) => {
    if (el.hasAttribute(MAIN) || !getSettings().menus) return;
    const open = [...doc.querySelectorAll(`[${MAIN}]`)].filter((o) => o !== el && o.getClientRects().length > 0);
    const rows = [...el.querySelectorAll(c('contextMenuItem'))];
    const game = gameOf(el, rows);
    if (!open.length) report('Last menu', game ? `belongs to ${game.name}` : 'not a game\'s');
    if (open.length) {
      const parent = open[open.length - 1];
      const from = parent.querySelector(`${c('SubMenu')}${c('active')}`) ?? parent.querySelector(`${c('SubMenu')}.gpfocus`);
      el.setAttribute(EYEBROW, open[0].getAttribute(TITLE) ?? '');
      el.setAttribute(TITLE, from?.textContent?.trim() || 'More');
      el.setAttribute(MAIN, String(Math.min(open.length, 2)));
      if (parent.getAttribute(ART) === 'on') { el.style.setProperty('--scs-art', (parent as HTMLElement).style.getPropertyValue('--scs-art')); el.setAttribute(ART, 'on'); }
      place(el);
      cover(parent, el);
    } else if (game) {
      el.setAttribute(EYEBROW, '');
      el.setAttribute(TITLE, game.name);
      el.setAttribute(MAIN, '0');
      picture(el, game.id);
      place(el);
    } else if (isPower(rows)) {
      el.setAttribute(KIND, 'power');
      el.setAttribute(EYEBROW, '');
      el.setAttribute(TITLE, el.querySelector(c('BasicContextMenuHeader'))?.textContent?.trim() || 'Power');
      el.setAttribute(MAIN, '0');
      place(el);
    } else tidy(el);
  };

  // Runs before the menu is first painted, so it never flashes in its old place.
  const observer = observe(doc.defaultView ?? window, 'menus', (changes: MutationRecord[]) => {
    const changed = new Set<Element>();
    for (const change of changes) {
      const at = change.target.nodeType === 1 ? change.target as Element : change.target.parentElement;
      const menu = at?.closest(`[${MAIN}]`);
      if (menu) changed.add(menu);
      change.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        const el = n as HTMLElement;
        if (el.matches(container)) mark(el);
        if (el.firstElementChild) el.querySelectorAll<HTMLElement>(container).forEach(mark);
      });
    }
    changed.forEach(icons); // Install can turn into Play while the menu is open
  });
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    doc.querySelectorAll(`[${SPACE}]`).forEach((x) => x.removeAttribute(SPACE));
    doc.querySelectorAll(`[${MAIN}]`).forEach(undo);
    doc.querySelectorAll(`${container} [${ICON}]`).forEach((row) => row.removeAttribute(ICON));
  };
}

export function gameMenuCss(): string {
  const c = lookUp();
  if (!c) return '';
  const m = `[${MAIN}]`;
  const item = `${m} ${c('contextMenuItem')}`;
  const box = `${c('BasicContextMenuContainer')}:not(${m}):not(#scs)`;
  const other = `${box} ${c('contextMenuItem')}`;
  return `
${release(m)}
${m} { position: fixed !important; inset: 0 !important; height: fit-content !important; margin: auto !important; box-sizing: border-box !important;
  font-size: calc(min(100vw / 1280, 100vh / 720) * 10) !important; width: 34em !important; min-width: 0 !important; max-width: none !important;
  max-height: 84vh !important; padding: 1.2em !important;
  display: flex !important; flex-direction: column !important; align-items: stretch !important; justify-content: flex-start !important;
  background: var(--scs-sheen,) var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; border: 1px solid var(--scs-edge) !important; border-radius: var(--scs-corner, 16px) !important; overflow: visible !important;
  color: #fff !important; text-align: left; box-shadow: var(--scs-rim), 0 2em 6em rgba(0,0,0,.4), 0 0 0 200vmax rgba(0,0,0,.3) !important; ${getSettings().animations ? 'animation: scs-menu-in .16s cubic-bezier(.2, 0, 0, 1);' : ''} }
@keyframes scs-menu-in { from { opacity: 0; scale: .94 } }
${m}::before { content: attr(${EYEBROW}) !important; order: -2; position: static !important; display: block !important; inset: auto; width: auto !important;
  height: auto !important; background: none !important; font-size: 1.3em; line-height: 1.4; opacity: .65; margin: .9em 0 0 1.23em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: none; }
${m}::after { content: attr(${TITLE}) !important; order: -1; position: static !important; display: -webkit-box !important; -webkit-box-orient: vertical;
  -webkit-line-clamp: 2; overflow: hidden; inset: auto; width: auto !important; height: auto !important; background: none !important; opacity: 1;
  font-size: 2.4em; line-height: 1.25; font-weight: 400; margin: .15em .67em .45em; flex: none; }
${m}[${EYEBROW}=""]::after { margin-top: .5em; }
${m}:not([${KIND}="power"]) { background: var(--scs-sheen,) var(--scs-game) !important; backdrop-filter: var(--scs-game-blur) !important; }
${m}[${UNDER}] { opacity: 0 !important; }
${m}[${EYEBROW}=""]::before { display: none !important; }
${m}[${ART}]::before { content: "" !important; display: block !important; font-size: 1em; height: 15.8em !important; margin: -1.2em -1.2em 1em; opacity: 1;
  border-radius: var(--scs-corner, 16px) var(--scs-corner, 16px) 0 0; background: rgba(255,255,255,.08) !important; }
${m}[${ART}="on"]::before { background: var(--scs-art) 50% / cover no-repeat !important; }
${m}[${ART}][${EYEBROW}=""]::after { display: none !important; }
[${SPACE}="wrap"]:not(#scs) { width: 100% !important; min-width: 0 !important; max-width: none !important; align-self: stretch !important; box-sizing: border-box !important; margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; }
[${SPACE}="empty"]:not(#scs) { display: none !important; }
${m}[${KIND}="power"] { width: 30em !important; }
${m}[${KIND}="power"]::after { text-align: center; margin: .6em 0 .7em; }
${m} ${c('BasicContextMenuHeader')} { display: none !important; }
${m} ${c('contextMenuContents')} { flex: 0 1 auto; min-height: 0; width: 100% !important; align-self: stretch !important; align-items: stretch !important; box-sizing: border-box !important; min-width: 0 !important; max-width: none !important;
  height: auto !important; max-height: none !important; margin: 0 !important; padding: 0 !important; background: none !important; border: 0 !important; border-radius: 0 !important;
  box-shadow: none !important; overflow-x: hidden !important; overflow-y: auto !important; scrollbar-width: none; }
${m} ${c('contextMenuContents')} > div:not(${c('contextMenuItem')}):has(${c('contextMenuItem')}) { margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; }
${m} ${c('contextMenuContents')}::-webkit-scrollbar { display: none; }
${item} { width: auto !important; min-width: 0 !important; max-width: none !important; align-self: stretch !important; display: flex; align-items: center; min-height: 3em; height: auto !important; margin: 0 !important; padding: .3em 1em !important; box-sizing: border-box;
  font-size: 1.6em !important; line-height: 1.3 !important; font-weight: 400 !important; text-transform: none; white-space: normal;
  color: #fff !important; background: transparent !important; border-radius: calc(.5em * var(--scs-k, 1)) !important; box-shadow: none !important; animation: none !important; }
${item}:is(.gpfocus, ${c('Focused')}, ${c('active')}, :hover) { background: rgba(255,255,255,.15) !important; color: #fff !important; }
${item}:is(.gpfocus, ${c('Focused')}) { background: var(--scs-select) !important; color: var(--scs-on-select) !important; text-shadow: none !important; box-shadow: var(--scs-select-rim) !important; }
${item} * { color: inherit !important; font-weight: inherit !important; }
${item}[disabled], ${item}.disabled { opacity: .45; }
${drawIcon(`${item}[${ICON}]`, '1.35em', '.85em')}
${m} ${c('ContextMenuSeparator')} { height: 1px !important; width: auto !important; margin: .6em 1.6em !important; padding: 0 !important; background: var(--scs-edge) !important; border: 0 !important; }

/* Every other menu, such as Power and the lists in Settings: the same look, in the place Steam gives it. */
${box} ${c('contextMenuContents')} { background: var(--scs-sheen,) var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; border: 1px solid var(--scs-edge) !important;
  border-radius: var(--scs-corner, 14px) !important; padding: 8px !important; box-sizing: border-box; box-shadow: var(--scs-rim), 0 12px 40px rgba(0,0,0,.5) !important; }
${box} { background: none !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; }
/* Steam sizes the box for its own, taller rows and leaves the difference at the ends: let it follow the rows instead. */
${box} ${c('contextMenuContents')} { display: flex !important; flex-direction: column; justify-content: safe center; height: auto !important; min-height: 0 !important; }
${box} ${c('contextMenuContents')} { scrollbar-width: none; scrollbar-gutter: auto !important; }
${box} ${c('contextMenuContents')}::-webkit-scrollbar { display: none; }
${box} ${c('contextMenuContents')}::before, ${box} ${c('contextMenuContents')}::after { display: none !important; }
${box} ${c('contextMenuContents')} > div:not(${c('contextMenuItem')}):has(${c('contextMenuItem')}) { margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; }
${other} { background: transparent !important; color: #fff !important; border: 0 !important; border-radius: max(calc(8px * var(--scs-k, 1)), calc(var(--scs-corner, 14px) - 9px)) !important; box-shadow: none !important;
  text-shadow: none !important; animation: none !important; }
${other}::after { display: none !important; }
${other} * { color: inherit !important; text-shadow: none !important; }
${other}:is(.gpfocus, ${c('Focused')}, :hover) { background: rgba(255,255,255,.15) !important; }
${other}:is(.gpfocus, ${c('Focused')}) { background: var(--scs-select) !important; color: var(--scs-on-select) !important; box-shadow: var(--scs-select-rim) !important; }
${other}[${ICON}] { display: flex !important; align-items: center; }
${drawIcon(`${other}[${ICON}]`, '1.35em', '.85em')}
${box} ${c('ContextMenuSeparator')} { height: 1px !important; margin: 6px 12px !important; padding: 0 !important; background: var(--scs-edge) !important; border: 0 !important; }
`;
}
