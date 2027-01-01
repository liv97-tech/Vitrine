import { later, observe } from './guard';
import { classesOf } from './classes';
import { opaque } from './flatten';
import { getSettings } from './settings';

/*
 * Steam marks what you have selected with a white fill in many places, under names that change with every version. The
 * place itself is easy to know, though: it has the focus and it is white. Those get the accent colour instead.
 */
const SELECTED = 'data-scs-selected';
const AROUND = 'data-scs-around'; // the row that holds the selected button

const white = (color: string) => {
  const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return Math.min(r, g, b) > 195 && a > 0.6;
};

export function watchSelection(doc: Document): () => void {
  const win = doc.defaultView as any;
  if (!win) return () => {};
  // A tab is about as wide as it is tall. A row with a slider can have an icon and no words too, but it is long.
  const isTab = (el: Element, box: DOMRect) => !el.textContent?.trim() && !!el.querySelector('svg') && box.width < box.height * 2;
  const field = classesOf('dialog')?.('Field') ?? '.scs-none';
  const look = (el: Element) => {
    if (!el.isConnected || !el.classList.contains('gpfocus') || el.hasAttribute(SELECTED) || el.closest('.scs-home, .scs-layer, .scs-quick')) return;
    // Rows with a slider or a switch get an outline instead: a fill in the same colour would hide them.
    if (el.matches(field)) return;
    const box = el.getBoundingClientRect();
    if (box.width > win.innerWidth * 0.7 && box.height > win.innerHeight * 0.3) return; // a page, not an item on it
    const fill = win.getComputedStyle(el).backgroundColor;
    // Buttons count whatever Steam fills them with: some turn green or blue instead of white.
    const button = el.matches('button, .DialogButton') && !el.querySelector('img') && opaque(fill);
    // So do the tabs down the side of Quick Access: only an icon, nothing to read.
    const image = win.getComputedStyle(el).backgroundImage;
    const tab = !!el.closest('[data-scs-quick]') && isTab(el, box) && box.height < win.innerHeight * 0.2 && (opaque(fill) || image.includes('gradient'));
    if (white(fill) || button || tab) el.setAttribute(SELECTED, '');
  };
  const around = (el: Element) => {
    if (!el.isConnected || !el.classList.contains('gpfocuswithin') || el.classList.contains('gpfocus') || el.hasAttribute(AROUND) || el.hasAttribute('data-scs-tab') || !el.closest('[data-scs-quick], [data-scs-dialog]')) return;
    if (el.matches('[data-scs-quick], [data-scs-dialog], [data-scs-flat]')) return;
    if (el.getBoundingClientRect().height < win.innerHeight * 0.3 && opaque(win.getComputedStyle(el).backgroundColor)) el.setAttribute(isTab(el, el.getBoundingClientRect()) ? 'data-scs-tab' : AROUND, '');
  };
  // Now, and once Steam's own fade to white is over.
  const both = (el: Element) => { look(el); around(el); };
  const check = (el: Element) => { both(el); [90, 260].forEach((ms) => later(win, 'selection', () => both(el), ms)); };
  const observer = observe(win, 'selection', (changes: MutationRecord[]) => {
    for (const change of changes) {
      if (change.type === 'attributes') { if (/\bgpfocus/.test((change.target as Element).getAttribute('class') ?? '')) check(change.target as Element); continue; }
      change.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        const el = n as Element;
        if (/\bgpfocus/.test(el.getAttribute('class') ?? '')) check(el);
        if (el.firstElementChild) el.querySelectorAll('.gpfocus, .gpfocuswithin').forEach(check);
      });
    }
  });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  doc.querySelectorAll('.gpfocus, .gpfocuswithin').forEach(check);
  return () => { observer.disconnect(); doc.querySelectorAll(`[${SELECTED}]`).forEach((el) => el.removeAttribute(SELECTED)); doc.querySelectorAll(`[${AROUND}], [data-scs-tab]`).forEach((el) => { el.removeAttribute(AROUND); el.removeAttribute('data-scs-tab'); }); };
}

export const selectionCss = () => `
[${AROUND}].gpfocuswithin:not(.gpfocus):not(#scs):not(#scs) { color: #fff !important; background: rgb(var(--scs-raised, 40 40 40)) !important; border-radius: calc(10px * var(--scs-k, 1)); animation: none !important; }
[${AROUND}].gpfocuswithin:not(.gpfocus):not(#scs):not(#scs) svg { color: #fff !important; }
[${SELECTED}].gpfocus:not(#scs):not(#scs) { background: var(--scs-select) !important; color: var(--scs-on-select) !important; animation: none !important;
  mix-blend-mode: normal !important; box-shadow: var(--scs-select-rim) !important; ${getSettings().animations ? 'transition: background-color .12s;' : ''} }
[${SELECTED}].gpfocus:not(#scs):not(#scs) :is(div, span, label, svg) { color: var(--scs-on-select) !important; mix-blend-mode: normal !important; }
`;
