import { observe } from './guard';
import { floatMenu, menuCardCss } from './menuCard';
import { report } from './report';
import { getSettings } from './settings';
import { runningIds } from './steam';
import { classesOf } from './classes';
import { roundWindow } from './corners';
import { dressMenu, menuCss } from './menuWindow';
import { ICON, iconFor, place, setIcon } from './rowIcons';

const find = () => classesOf('mainMenu') ?? (() => '.scs-none');

const ENTRIES = new Set(['home', 'library', 'store', 'friends', 'photo', 'download', 'settings', 'power']);
const isEntry = (text: string) => ENTRIES.has(iconFor(text) ?? '');

/** Gives the rows of the Steam menu their icons, and keeps them right when Steam redraws it. */
export function watchSteamMenu(doc: Document): () => void {
  const c = find();
  const rows = `:is(${c('Menu')} ${c('Item')}, ${c('NavigationMenuItem')})`;
  const update = (row: Element) => {
    // Steam's own icons stay, as do your avatar and the running game's. Only rows without any get one.
    if (row.querySelector('img, svg')) return setIcon(row, undefined);
    const icon = iconFor((row.querySelector(c('ItemLabel')) ?? row).textContent ?? '');
    setIcon(row, icon ?? 'dot'); // the dot keeps the text lined up
  };
  const observer = observe(doc.defaultView ?? window, 'steamMenu', (changes: MutationRecord[]) => {
    const found = new Set<Element>();
    for (const change of changes) {
      const at = change.target.nodeType === 1 ? change.target as Element : change.target.parentElement;
      const row = at?.closest(rows);
      if (row) found.add(row);
      change.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        const el = n as Element;
        if (el.matches(rows)) found.add(el);
        if (el.firstElementChild) el.querySelectorAll(rows).forEach((r) => found.add(r));
      });
    }
    found.forEach(update);
  });
  doc.querySelectorAll(rows).forEach(update);
  // The same menu, known by its layout and words, on a Steam whose names nobody has worked out yet.
  const menu = dressMenu(doc, { css: '', game: false, own: false }, isEntry, roundWindow, (d, shell, rows) => {
    // A window of its own is looked after by keepMenuDressed.
    const about = /^MainMenu/.test(d.title) ? 'own window' : !getSettings().floatMenu || runningIds().length ? 'full height' : floatMenu(d, shell, rows, false);
    if (about === 'full height') d.querySelectorAll('[data-scs-panel]').forEach((el) => el.removeAttribute('data-scs-panel'));
    report('Steam menu here', `${d.title || '(main)'}, ${rows.length} rows, ${about}`);
    return about;
  });
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    menu.stop();
    doc.querySelectorAll(rows).forEach((row) => row.removeAttribute(ICON));
  };
}

/**
 * The menu behind the Steam / Home button, in the same style as the options panel. Only looks change:
 * its place, size and slide stay Steam's, because Steam moves it on and off the screen itself.
 */
export function steamMenuCss(): string {
  const c = find();
  // The :not() only adds weight, so a CSS Loader theme that colours these rows can't leave dark text on dark.
  const row = `:is(${c('Menu')} ${c('Item')}, ${c('NavigationMenuItem')}):not(#scs)`;
  const inside = `:is(${c('ItemLabel')}, ${c('ItemIcon')}, svg, div, span)`;
  return `${menuCss()}${getSettings().floatMenu ? menuCardCss() : ''}
${c('Menu')}, ${c('NavigationColumn')} { background: var(--scs-menu) !important; border-image: none !important; border: 0 !important;
  box-shadow: inset -1px 0 0 rgb(var(--scs-divider, 46 46 46)) !important; }
${c('NavigationColumn')}::before, ${c('FooterBoxShadow')} { display: none !important; }
${c('AppColumn')} { background: var(--scs-menu) !important; border-image: none !important; border-color: rgb(var(--scs-divider, 46 46 46)) !important; box-shadow: none !important; }
${row} { margin-left: 12px !important; margin-right: 12px !important; border-radius: calc(8px * var(--scs-k, 1)) !important; background: transparent !important;
  color: #C5C5C5 !important; font-weight: 600; text-transform: none !important; transform: none !important; animation: none !important;
  mix-blend-mode: normal !important; box-shadow: none !important; transition: background-color .15s; }
${row} ${inside} { color: inherit !important; text-transform: none !important; mix-blend-mode: normal !important; }
${row}:hover { background: rgba(255,255,255,.07) !important; }
${row}${c('Active')}:not(.gpfocus) { color: #fff !important; }
${row}.gpfocus { background: var(--scs-select) !important; color: var(--scs-on-select) !important; box-shadow: var(--scs-select-rim) !important; }
${row}[${ICON}] svg { display: none !important; }
${row}[${ICON}]:not(:has(${c('ItemIcon')})) { display: flex; align-items: center; }
${place(`${row}[${ICON}]:not(:has(${c('ItemIcon')}))`, '22px', '16px')}
${place(`${row}[${ICON}] ${c('ItemIcon')}`, '22px', '0')}
${row}${c('Disabled')} { opacity: .45; }
${c('CurrentGameBackground')} { display: none !important; }
${row} { position: relative; }
${row}.gpfocus ${c('ActiveDot')}:not(#scs) { background: var(--scs-on-select) !important; }
${c('ActiveDot')} { background: var(--scs-accent) !important; box-shadow: none !important; }
:is(${c('RunnningAppSeparator')}, ${c('NavigationMenuItemSeparator')}) { height: 1px !important; background: rgb(var(--scs-divider, 46 46 46)) !important; border: 0 !important; box-shadow: none !important; }
${c('SwitchAppsTitle')} { color: #A9A9A9 !important; font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
${c('SelectableAppWindow')} { border-radius: calc(10px * var(--scs-k, 1)) !important; overflow: hidden; }
${c('SelectableAppWindow')}.gpfocus { box-shadow: 0 0 0 2px var(--scs-ring, #fff) !important; }
${c('AppColumn')} .DialogButton { border-radius: calc(8px * var(--scs-k, 1)) !important; }
${c('AppColumn')} .DialogButton:not(.gpfocus) { background: rgba(255,255,255,.1) !important; color: #fff !important; }
${c('AppColumn')} .DialogButton.gpfocus { background: var(--scs-select) !important; color: var(--scs-on-select) !important; box-shadow: var(--scs-select-rim) !important; }
`;
}
