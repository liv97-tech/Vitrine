import { later, observe } from './guard';
import { getSettings } from './settings';
import { classesOf } from './classes';
import { flatten, opaque, quickRoots, strips } from './flatten';
import { report } from './report';

/*
 * Steam's questions and small windows, such as "Switch to Desktop". Known by what they are: a filled box in the middle
 * of the screen with a button in it, on top of the page rather than part of it.
 */
const DIALOG = 'data-scs-dialog';
const HINT = '.GenericConfirmDialog, .ModalPosition';

export function watchDialogs(doc: Document): () => void {
  const win = doc.defaultView as any;
  if (!win) return () => {};
  const c = classesOf('dialog') ?? (() => '.scs-none');
  const filled = (el: Element) => {
    const s = win.getComputedStyle(el);
    return opaque(s.backgroundColor) || s.backgroundImage.includes('gradient') || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0 && opaque(s.borderTopColor));
  };
  const mark = (el: Element) => {
    el.querySelectorAll(`[${DIALOG}]`).forEach((x) => x.removeAttribute(DIALOG)); // the frame counts, not a box inside it
    if (!el.hasAttribute(DIALOG)) {
      el.setAttribute(DIALOG, '');
      const { width, height } = el.getBoundingClientRect();
      report('Last dialog', `${Math.round(width)} by ${Math.round(height)}, "${(el.textContent ?? '').trim().slice(0, 24)}"`);
    }
    Array.from(el.children).forEach((x) => flatten(doc, x, el, 0.4));
    strips(doc, el, 0.03);
  };
  const find = (from: Element) => {
    if (!from.isConnected || from.closest('.scs-home, .scs-layer, .scs-curtain, [data-scs-menu]')) return;
    // Quick Access and the Steam menu are windows of their own, not questions on top of a page.
    const menu = from.closest('[data-scs-quick], [data-scs-bar]') || [...quickRoots.keys()].some((root) => root.contains(from));
    if (menu && !from.closest(HINT)) return;
    const { innerWidth: w, innerHeight: h } = win;
    // A page can have boxes in the middle too, such as a row in Settings. A question lies on top of the page, over a shade.
    // A list to choose from always does.
    let onTop = !!from.closest(`${HINT}, ${c('ModalPosition')}, .BasicUIContextMenu [role="listbox"]`);
    for (let el: Element | null = from.parentElement; el && el !== doc.body && !onTop; el = el.parentElement) {
      const box = el.getBoundingClientRect();
      if (box.width < w * 0.95 || box.height < h * 0.95) continue;
      const s = win.getComputedStyle(el);
      const a = Number((s.backgroundColor.match(/[\d.]+/g) ?? [])[3] ?? 1);
      onTop = (a > 0.05 && a < 0.97) || (!!s.backdropFilter && s.backdropFilter !== 'none');
    }
    if (!onTop) return;
    let frame: Element | null = null; // the outermost box that fits
    for (let el: Element | null = from.parentElement; el && el !== doc.body; el = el.parentElement) {
      if (el.querySelector('#header, #Footer')) return; // the page itself
      const box = el.getBoundingClientRect();
      // A long window, such as SteamGridDB's filter, goes past the edge of the screen and scrolls as a whole.
      const long = !!el.closest('.GenericConfirmDialog') && box.width < w * 0.8 && box.height > h * 0.8;
      if (!long && (box.width > w * 0.95 || box.height > h * 0.95)) break;
      if (el.hasAttribute(DIALOG)) { frame = el; continue; }
      if (box.width < w * 0.15 || box.height < h * 0.08 || !filled(el)) continue;
      const middle = Math.abs(box.left + box.width / 2 - w / 2) < w * 0.04 && (long || Math.abs(box.top + box.height / 2 - h / 2) < h * 0.08);
      if (middle && onTop) frame = el;
    }
    if (frame) mark(frame);
  };
  const buttons = (el: Element) => [el, ...Array.from(el.querySelectorAll('button, .DialogButton, .gpfocus')).slice(0, 12)]
    .filter((x) => x.matches('button, .DialogButton, .gpfocus'));
  const look = (el: Element) => { if (el.isConnected) buttons(el).forEach(find); };
  const observer = observe(win, 'dialogs', (changes: MutationRecord[]) => {
    const added = new Set<Element>();
    changes.forEach((change) => change.addedNodes.forEach((n) => { if (n.nodeType === 1) added.add(n as Element); }));
    // At once, and again when the box has finished moving into place.
    added.forEach((el) => { if (!el.closest?.('.scs-home')) [0, 120, 350].forEach((ms) => (ms ? later(win, 'dialogs', () => look(el), ms) : look(el))); });
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  look(doc.body);
  return () => { observer.disconnect(); doc.querySelectorAll(`[${DIALOG}]`).forEach((el) => el.removeAttribute(DIALOG)); };
}

/** Dialogs and Quick Access: their boxes, buttons, rows, switches and sliders, in the chosen colours. */
export function dialogCss(): string {
  const d = classesOf('dialog') ?? (() => '.scs-none');
  const s = classesOf('slider') ?? (() => '.scs-none');
  const q = classesOf('quick') ?? (() => '.scs-none');
  const inside = `:is([${DIALOG}], [data-scs-quick]):not(#scs)`;
  const button = `${inside} :is(.DialogButton, button[type="button"], ${d('Button')})`;
  return `
[${DIALOG}]:not(#scs):not(#scs) { background: var(--scs-sheen,) var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; border: 1px solid var(--scs-edge) !important;
  border-image: none !important; border-radius: var(--scs-corner, 16px) !important; box-shadow: var(--scs-rim), 0 20px 60px rgba(0,0,0,.55) !important; color: #fff; }
${getSettings().liquid ? `/* The page behind it stays in sight, only dimmed. */
.ModalOverlayBackground:not(#scs):not(#scs):has(+ .ModalOverlayContent [${DIALOG}]) { background: rgba(6,7,12,.42) !important; }` : ''}
/* A list to choose from: Steam's box around it cuts off a shadow in a square. */
[${DIALOG}][role="listbox"]:not(#scs):not(#scs), .BasicUIContextMenu [${DIALOG}]:not(#scs):not(#scs) { box-shadow: var(--scs-rim) !important; filter: none !important; }
[${DIALOG}]:not(#scs):not(#scs) .contextMenuItem { border-radius: max(calc(16px * var(--scs-k, 1)), calc(var(--scs-corner, 16px) - 9px)) !important; } /* the same bend as the window around it, 9 px further in */
[${DIALOG}]:not(#scs):not(#scs) [data-scs-flat~="own"] { background: transparent !important; }
${button}:not(.gpfocus) { background: rgba(255,255,255,.12) !important; color: #fff !important; }
${button} { border-radius: calc(12px * var(--scs-k, 1)) !important; }
${getSettings().liquid ? `[${DIALOG}]:not(#scs) :is(.DialogButton, button[type="button"], ${d('Button')}):not(.gpfocus) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border-color: transparent !important; }` : ''}
${button}.gpfocus { background: var(--scs-select) !important; color: var(--scs-on-select) !important; animation: none !important; box-shadow: var(--scs-select-rim) !important; }
${button}.gpfocus :is(div, span, svg) { color: var(--scs-on-select) !important; }
${inside} ${d('Field')}:is(.gpfocus, .gpfocuswithin) { background: rgb(var(--scs-raised, 40 40 40)) !important; border-radius: calc(10px * var(--scs-k, 1)); }
${inside} ${d('Field')}.gpfocus { box-shadow: inset 0 0 0 2px var(--scs-accent) !important; }
[data-scs-quick]:not(#scs):not(#scs) ${q('Tab')}${q('Selected')}, [data-scs-quick]:not(#scs):not(#scs) [data-scs-tab]:is(.gpfocus, .gpfocuswithin) { background: var(--scs-select) !important;
  color: var(--scs-on-select) !important; animation: none !important; box-shadow: var(--scs-select-rim) !important; }
[data-scs-quick]:not(#scs):not(#scs) ${q('Tab')}${q('Selected')} svg, [data-scs-quick]:not(#scs):not(#scs) [data-scs-tab]:is(.gpfocus, .gpfocuswithin) svg { color: var(--scs-on-select) !important; }
[data-scs-quick]:not(#scs):not(#scs) ${q('Tab')}${q('Selected')}::after { display: none !important; }
[data-scs-quick]:not(#scs) ${q('Title')} { background: transparent !important; box-shadow: none !important; }
[data-scs-quick]:not(#scs) ${q('Tab')}.gpfocus { background: var(--scs-select) !important; color: var(--scs-on-select) !important; box-shadow: var(--scs-select-rim) !important; }
${d('ToggleRail')}:not(${d('On')}):not(#scs) { background-color: rgba(255,255,255,.22) !important; }
${d('ToggleRail')}${d('On')}:not(#scs) { background-color: var(--scs-accent) !important; }
${getSettings().pure ? `/* Without an accent colour a switch that is on is white, with a dark knob: white on white can't be told apart. */
${d('ToggleRail')}${d('On')}:not(#scs):not(#scs) { background: linear-gradient(#fff, #dfe3ee) !important; }
${d('ToggleRail')}${d('On')}:not(#scs) :is(${d('ToggleSwitch')}, div:empty) { background: rgb(var(--scs-page, 28 28 28)) !important; box-shadow: 0 1px 3px rgba(0,0,0,.45) !important; }
${d('ToggleRail')}:not(${d('On')}):not(#scs) :is(${d('ToggleSwitch')}, div:empty) { background: #fff !important; }` : ''}
${s('SliderTrack')}:not(#scs) { --left-track-color: var(--scs-accent) !important; }
`;
}
