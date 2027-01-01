import { later, observe } from './guard';
import { classesOf } from './classes';
import { clearCorners, roundWindow } from './corners';
import { dropQuick, floatQuick, needsCard, needsRows, rowsDone, unfloat } from './quickCard';
import { getSettings } from './settings';
import { runningIds } from './steam';

/*
 * Behind the Steam button menu, Steam fills the large areas with its own blues, greys and gradients, on parts whose names it
 * keeps changing. So they are found by size and colour rather than by name, and painted in the menu's own colour.
 */
export const FLAT = 'data-scs-flat';

export const opaque = (color: string) => {
  const n = (color.match(/[\d.]+/g) ?? []).map(Number);
  return n.length >= 3 && (n.length < 4 || n[3] > 0.35);
};

/** Paints the large areas in `root`. Large is measured against `area`, or the window; `tall` is how much of its height counts. */
export function flatten(doc: Document, root: Element, area?: Element, tall = 0.25) {
  const win = doc.defaultView!;
  const frame = area?.getBoundingClientRect() ?? { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight, bottom: win.innerHeight };
  const { width: w, height: h } = frame;
  // While it opens, in Game Mode, Quick Access can still be without a size: then everything in it would seem large.
  if (w < 40 || h < 40) return;
  // Quick Access can sit in a window much wider than itself, so its strip of icons is known by being tall, however slim.
  const quick = root.hasAttribute(QUICK);
  const look = (el: Element, depth: number) => {
    if (/^(img|video|canvas|iframe|svg|button|webview|object)$/i.test(el.tagName) || el.getAttribute('role') === 'button' || el.matches('.scs-layer, .scs-quick')) return; // the last: our own
    const box = el.getBoundingClientRect();
    const bar = box.width > w * 0.9 && box.height > h * 0.03 && (box.top < frame.top + 2 || box.bottom > frame.bottom - 2);
    const large = bar || (box.width > w * 0.12 && box.height > h * tall) || (quick && box.width > 24 && box.height > h * 0.6);
    if (el === doc.body) {
      // The page itself can't be rounded or see-through; the first box on it takes over its colour.
      const page = win.getComputedStyle(el);
      if (opaque(page.backgroundColor) || page.backgroundImage !== 'none') doc.documentElement.setAttribute('data-scs-clear', 'body');
    } else if (large) {
      const paint = (pseudo?: string) => {
        const s = win.getComputedStyle(el, pseudo);
        if (pseudo && s.content === 'none') return false;
        if (s.backgroundImage.includes('url(')) return false; // a real picture
        return s.backgroundImage !== 'none' || opaque(s.backgroundColor);
      };
      const own = paint();
      const extra = paint('::before') || paint('::after');
      const now = el.getAttribute(FLAT) ?? '';
      const want = [now.includes('own') || own ? 'own' : '', now.includes('extra') || extra ? 'extra' : ''].filter(Boolean).join(' ');
      if (want !== now) el.setAttribute(FLAT, want);
    }
    // A box of no size can still hold something large that is positioned on its own.
    if (depth < 14 && (large || box.width * box.height < 1)) for (const child of Array.from(el.children)) look(child, depth + 1);
  };
  look(root, 0);
  if (root === doc.body && doc.documentElement.getAttribute('data-scs-clear') === 'body' && !root.querySelector(`[${FLAT}~="own"]`)) {
    const cover = Array.from(root.querySelectorAll('div')).find((el) => { const b = el.getBoundingClientRect(); return b.width > w * 0.9 && b.height > h * 0.7; });
    cover?.setAttribute(FLAT, 'own');
  }
}

const QUICK = 'data-scs-quick';
/** Where Steam says Quick Access is: a window of its own, or a part of the main one. */
export const quickRoots = new Map<Element, Document>();
function quickAccess(doc: Document): Element[] {
  const c = classesOf('quick');
  const named = c ? Array.from(doc.querySelectorAll(c('QuickAccessMenu'))) : [];
  const known = [...quickRoots].filter(([el, d]) => d === doc && el.isConnected).map(([el]) => el);
  // With Steam's top line in it, it would be a whole page. But over a game on the desktop, Quick Access has that line inside its own window.
  const own = /^QuickAccess/i.test(doc.title);
  const found = [...new Set([...known, ...named])].filter((el) => own || !el.querySelector('#header'));
  return found.filter((el) => !found.some((other) => other !== el && other.contains(el)));
}

/** Steam blurs what is behind some parts of Quick Access. The parts beside them get the same blur, so that all of it matches. */
const BLUR = 'data-scs-blur';
function sameBlur(doc: Document, root: Element) {
  const win = doc.defaultView!;
  const of = (el: Element) => [undefined, '::before', '::after'].map((x) => win.getComputedStyle(el, x)).map((s) => s.backdropFilter).find((f) => f && f !== 'none' && f.includes('blur')) ?? '';
  const within = (el: Element | null) => {
    for (; el; el = el === root ? null : el.parentElement) { const f = of(el); if (f) return f; }
    return '';
  };
  const parts = Array.from(root.querySelectorAll(`[${FLAT}~="own"]:not([${FLAT}~="strip"])`)).filter((el) => !el.parentElement?.closest(`[${FLAT}~="own"]`) && el.getBoundingClientRect().height > root.getBoundingClientRect().height * 0.5);
  const blurs = parts.map(within);
  const blur = blurs.find(Boolean);
  if (!blur) return;
  (root as HTMLElement).style.setProperty('--scs-same-blur', blur);
  parts.forEach((el, i) => { if (!blurs[i]) el.setAttribute(BLUR, ''); });
}

/** Narrower strips across Quick Access that Steam or a plugin gives a blue of their own, such as the one behind a title. */
export function strips(doc: Document, root: Element, least = 0.6) {
  const win = doc.defaultView!;
  const width = root.getBoundingClientRect().width;
  Array.from(root.querySelectorAll('div, header, section, input')).slice(0, 900).forEach((el) => {
    if (el.hasAttribute(FLAT) || el.classList.contains('gpfocus') || el.closest('button, [role="button"], .DialogButton, .scs-quick')) return;
    const box = el.getBoundingClientRect();
    if (box.width < width * least || box.height < 14) return;
    if ((el as HTMLElement).style.background || (el as HTMLElement).style.backgroundColor) return; // a colour shown on purpose, such as a swatch
    const s = win.getComputedStyle(el);
    if (parseFloat(s.borderTopLeftRadius) * 2 >= box.height || /%/.test(s.borderTopLeftRadius)) return; // the pill of a switch or slider
    if (s.backgroundImage.includes('url(')) return;
    const colors = `${s.backgroundColor} ${s.backgroundImage} ${s.boxShadow}`.match(/rgba?\([^)]*\)/g) ?? [];
    // Steam's blues and slate greys, dark enough to be a background; a card in another colour stays as it is.
    const blue = colors.some((c) => { const [r, g, b, a = 1] = (c.match(/[\d.]+/g) ?? []).map(Number); return a > 0.35 && b - r > 8 && b >= g && b < 110; });
    if (blue) el.setAttribute(FLAT, 'own extra strip');
  });
}

export function watchPanels(doc: Document, main: boolean): () => void {
  const c = classesOf('mainMenu') ?? (() => '.scs-none');
  if (!doc.defaultView) return () => {};
  const win = doc.defaultView as any;
  const run = () => {
    if (!getSettings().steamMenu) return;
    quickAccess(doc).forEach((root) => { root.setAttribute(QUICK, ''); flatten(doc, root, root, 0.5); strips(doc, root); sameBlur(doc, root); roundWindow(doc, root, 'left'); floatQuick(doc, root); });
    const column = doc.querySelector(c('AppColumn'));
    if (!column) {
      // In a window of its own, with a game running, everything around the menu belongs to it.
      if (!main && doc.querySelector('[data-scs-bar]') && runningIds().length) Array.from(doc.body.children).forEach((el) => flatten(doc, el));
      return;
    }
    // In a window of its own the whole page is the menu. Otherwise only the box that holds both columns is.
    let root: Element | null = column.parentElement;
    if (main) while (root && !root.querySelector(`${c('NavigationColumn')}, ${c('Menu')}`)) root = root.parentElement;
    else root = doc.body;
    if (root) Array.from(root === doc.body ? root.children : [root]).forEach((el) => flatten(doc, el));
  };
  let timer = 0;
  const soon = () => { if (!timer) timer = later(win, 'quick', () => { timer = 0; run(); }, 80); };
  // Built anew by Steam: dressed before it is drawn for the first time, not a moment after.
  let ran = 0;
  const fresh = () => getSettings().steamMenu && getSettings().floatQuick && Date.now() - ran > 12 && quickAccess(doc).some((root) => needsCard(root) || needsRows(root));
  const observer = observe(win, 'quick', () => {
    if (fresh()) { run(); quickAccess(doc).forEach(rowsDone); ran = Date.now(); }
    doc.querySelectorAll(`[${QUICK}]`).forEach(dropQuick);
    soon();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  run();
  // Again once Steam has slid the panel into place.
  const settled = () => soon();
  doc.addEventListener('transitionend', settled);
  doc.addEventListener('animationend', settled);
  return () => {
    doc.removeEventListener('transitionend', settled);
    doc.removeEventListener('animationend', settled);
    observer.disconnect();
    win.clearTimeout(timer);
    clearCorners(doc);
    doc.querySelectorAll(`[${QUICK}]`).forEach(unfloat);
    doc.querySelectorAll(`[${BLUR}]`).forEach((el) => el.removeAttribute(BLUR));
    doc.querySelectorAll(`[${QUICK}]`).forEach((el) => { el.removeAttribute(QUICK); (el as HTMLElement).style.removeProperty('--scs-same-blur'); });
    doc.querySelectorAll(`[${FLAT}]`).forEach((el) => el.removeAttribute(FLAT));
  };
}

export const panelCss = () => `
[${FLAT}~="own"]:not(#scs):not(#scs) { background: var(--scs-menu) !important; }
/* See-through layers on top of each other would add up, so only the outermost one is painted. */
[${FLAT}~="own"] [${FLAT}~="own"]:not(#scs):not(#scs) { background: transparent !important; }
[${BLUR}]:not(#scs) { backdrop-filter: var(--scs-same-blur) !important; }
[data-scs-quick]:not(#scs):not(#scs):not(#scs):not(#scs) #header, [data-scs-quick]:not(#scs):not(#scs):not(#scs):not(#scs) #header::before { background: transparent !important; box-shadow: none !important; }
[data-scs-quick]:not(#scs):not(#scs):not(#scs):not(#scs) #header:not([${FLAT}] *) { background: var(--scs-menu) !important; }
[${FLAT}~="extra"]:not(#scs):not(#scs)::before, [${FLAT}~="extra"]:not(#scs):not(#scs)::after { background: none !important; }
[${FLAT}~="strip"]:not(#scs):not(#scs), [${FLAT}~="strip"]:not(#scs):not(#scs)::before, [${FLAT}~="strip"]:not(#scs):not(#scs)::after { box-shadow: none !important; }
`;
