import { every, later, observe } from './guard';
import { glassEdge } from './colors';
import { opaque } from './flatten';
import { getSettings } from './settings';

/*
 * Steam still draws some things with sharp corners: text fields, buttons, the frame around what is selected. Those that are found
 * to be square get round corners, wherever they are. What is round already, such as a round button, is left alone.
 */
const ROUND = 'data-scs-round'; // "press", "field", "wrap" for boxes just around a field, "picked", or "frame" for Steam's own frame
const PRESS = 'button, .DialogButton, [role="button"]';
const WRITE = 'textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="hidden"])';
const OURS = '.scs-layer, .scs-home, .scs-lib, .scs-quick, .scs-onebar, .scs-dock, [data-scs-shot]';

export function watchRounds(doc: Document): () => void {
  const win = doc.defaultView as any;
  if (!win) return () => {};
  const square = (el: Element) => { const r = win.getComputedStyle(el).borderTopLeftRadius; return !/%/.test(r) && parseFloat(r) < 6; };
  const put = (el: Element, as: string) => { if (el.getAttribute(ROUND) !== as) el.setAttribute(ROUND, as); };
  const near = (a: DOMRect, b: DOMRect, by: number) => Math.abs(a.left - b.left) < by && Math.abs(a.right - b.right) < by && Math.abs(a.top - b.top) < by && Math.abs(a.bottom - b.bottom) < by;
  const framed = (s: CSSStyleDeclaration) => parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0);

  const field = (el: Element) => {
    const b = el.getBoundingClientRect();
    if (b.width < 30 || b.height < 14) return;
    put(el, 'field');
    for (let x = el.parentElement, i = 0; x && i < 3 && near(x.getBoundingClientRect(), b, 8); x = x.parentElement, i++) put(x, 'wrap');
  };
  const press = (el: Element) => {
    if (el.hasAttribute(ROUND)) return;
    const b = el.getBoundingClientRect();
    if (b.width < 20 || b.height < 14 || b.width > win.innerWidth * 0.9) return;
    if (!square(el)) return;
    // Steam's plain buttons and pull-down lists become glass; one with a colour of its own, such as a green Play, keeps it.
    const s = win.getComputedStyle(el), [r = 0, g = 0, q = 0, a = 1] = (s.backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    const plain = s.backgroundImage === 'none' && a > 0.03 && q >= r - 6 && q >= g - 6 && (Math.max(r, g, q) < 215 || a < 0.5 && Math.max(r, g, q) - Math.min(r, g, q) < 60) && Math.max(r, g, q) - Math.min(r, g, q) < 125;
    put(el, plain && el.matches('.DialogButton') ? 'soft' : 'press');
  };
  const things = (root: Element) => {
    if (root.closest(OURS)) return;
    if (root.matches(WRITE)) field(root); else if (root.matches(PRESS)) press(root);
    if (!root.firstElementChild) return;
    Array.from(root.querySelectorAll(WRITE)).slice(0, 60).forEach((x) => { if (!x.closest(OURS)) field(x); });
    Array.from(root.querySelectorAll(PRESS)).slice(0, 200).forEach((x) => { if (!x.closest(OURS)) press(x); });
  };

  /** The head of a chat in Quick Access: Steam paints it blue with sharp corners, selected or not. And the dark lines around the messages. */
  const chat = () => {
    const u = win.innerHeight / 720;
    doc.querySelectorAll('[data-scs-quick] div').forEach((x) => {
      if (x.hasAttribute(ROUND) || x.closest(`${OURS}, ${PRESS}, [data-scs-tile], [data-scs-group], [data-scs-toprow], [${ROUND}="head"]`)) return;
      const b = x.getBoundingClientRect();
      if (b.width < 90 * u || b.height < 20 * u) return;
      const s = win.getComputedStyle(x);
      if (b.height < 150 * u && x.querySelector('img') && x.textContent?.trim()) {
        const colors = (`${s.backgroundColor} ${s.backgroundImage}`.match(/rgba?\([^)]*\)/g) ?? []).map((c: string) => (c.match(/[\d.]+/g) ?? []).map(Number));
        if (!s.backgroundImage.includes('url(') && colors.some(([r, , q, a = 1]: number[]) => a > 0.12 && q > r + 40)) { put(x, 'head'); return; }
      }
      const dark = (side: string) => { const [r, g, q, a = 1] = ((s as any)[`border${side}Color`].match(/[\d.]+/g) ?? []).map(Number); return parseFloat((s as any)[`border${side}Width`]) > 0 && a > 0.2 && Math.max(r, g, q) < 90; };
      if (b.height > 60 * u && ['Left', 'Top', 'Right', 'Bottom'].some(dark)) put(x, 'thin');
    });
  };

  let frame: Element | null = null, ring: Element | null = null, tries = 0;
  const focused = () => {
    chat();
    doc.querySelectorAll(`[${ROUND}="picked"]`).forEach((x) => { if (!x.matches('.gpfocus, .gpfocuswithin')) x.removeAttribute(ROUND); });
    const el = Array.from(doc.querySelectorAll('.gpfocus')).find((x) => !x.closest(OURS) && x.getClientRects().length);
    if (!el) return;
    const b = el.getBoundingClientRect();
    // Below a game's picture Steam has another one. Round buttons and fields show by themselves that they are selected; a card keeps it.
    if (el.closest('[data-scs-gameregion]')) {
      if (!ring?.isConnected) ring = Array.from(doc.body.querySelectorAll('div')).find((x) => x !== frame && !x.childElementCount && !x.textContent && x !== el && near(x.getBoundingClientRect(), b, 14 * win.innerHeight / 720) && framed(win.getComputedStyle(x)) && !opaque(win.getComputedStyle(x).backgroundColor)) ?? null;
      if (ring) { if (el.matches(`[data-scs-gamepill], [role="tab"], [${ROUND}="field"], [${ROUND}="soft"]`)) put(ring, 'away'); else ring.removeAttribute(ROUND); }
      if (ring) return;
    } else if (ring) { if (ring !== frame) ring.removeAttribute(ROUND); ring = null; }
    if (b.width > win.innerWidth * 0.9 || b.height > win.innerHeight * 0.6) return;
    if (el.matches(WRITE)) field(el); else if (el.matches(PRESS)) press(el);
    // The head of a chat and the like, which Steam fills with a blue run of colour.
    for (let x: Element | null = el, i = 0; x && i < 3 && x.closest('[data-scs-quick], [data-scs-dialog]'); x = x.parentElement, i++) {
      const q = x.getBoundingClientRect(), s = win.getComputedStyle(x);
      if (q.height > win.innerHeight * 0.25 || x.matches(`${PRESS}, ${WRITE}, [data-scs-round="head"], [data-scs-toptab], [data-scs-tab], [data-scs-tile], [data-scs-group], [data-scs-dialog]`)) break;
      if (s.backgroundImage.includes('gradient') && !s.backgroundImage.includes('url(') && square(x)) { put(x, 'picked'); break; }
    }
    // Steam's frame around it is a box of its own on some pages, and then always the same one.
    // One frame is enough: what is shown in glass when selected doesn't need Steam's as well.
    const dress = () => { if (frame) put(frame, getSettings().liquid && el.matches(`[data-scs-selected], [${ROUND}="field"], [${ROUND}="picked"]`) ? 'away' : 'frame'); };
    if (frame?.isConnected) { dress(); return; }
    if (tries > 12) return;
    tries++;
    frame = Array.from(doc.body.querySelectorAll('div')).find((x) => !x.childElementCount && !x.textContent && !x.closest(OURS) && x !== el && near(x.getBoundingClientRect(), b, 14 * win.innerHeight / 720) && framed(win.getComputedStyle(x)) && !opaque(win.getComputedStyle(x).backgroundColor)) ?? null;
    dress();
  };

  let timer = 0;
  const soon = () => { if (!timer) timer = later(window, 'rounds', () => { timer = 0; later(window, 'rounds', focused, 240); focused(); }, 50); };
  const observer = observe(win, 'rounds', (changes: MutationRecord[]) => {
    let focus = false;
    for (const c of changes) {
      if (c.type === 'attributes') { if (/\bgpfocus/.test((c.target as Element).getAttribute('class') ?? '')) focus = true; continue; }
      c.addedNodes.forEach((n) => { if (n.nodeType === 1) { focus = true; things(n as Element); } });
    }
    if (focus) soon();
  });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  things(doc.body);
  soon();
  // What had no size yet when it was added.
  const slow = every(window, 'rounds', () => things(doc.body), 1500);
  return () => { observer.disconnect(); window.clearTimeout(timer); window.clearInterval(slow); doc.querySelectorAll(`[${ROUND}]`).forEach((x) => x.removeAttribute(ROUND)); };
}

/** The pages of CSS Loader (https://github.com/DeckThemes/SDH-CssLoader), whose class names stay the same: its cards of themes and what is above them. */
const loaderCss = (glass: boolean) => {
  const card = '.CSSLoader_ThemeCard_Container:not(#scs)', soft = 'background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important;';
  return `
${card} { border-radius: calc(14px * var(--scs-k, 1)) !important; outline: none !important; scale: .965; ${glass ? soft : ''} }
${card} .CSSLoader_ThemeCard_ImageContainer { border-radius: calc(13px * var(--scs-k, 1)) calc(13px * var(--scs-k, 1)) 0 0 !important; }
${glass ? `${card} { position: relative; }
${card}::after { content: "" !important; position: absolute !important; inset: 0 !important; border: 0 !important; border-radius: calc(14px * var(--scs-k, 1)); pointer-events: none; z-index: 3; background: none !important; box-shadow: var(--scs-soft-rim) !important; }
${card}:is(.gpfocus, .gpfocuswithin) { background: var(--scs-select) !important; box-shadow: 0 0 22px rgba(255,255,255,.22) !important; }
${card}:is(.gpfocus, .gpfocuswithin)::after { ${glassEdge} }` : ''}
.CSSLoader_ThemeCard_NotifBubble:not(#scs) { border-radius: calc(14px * var(--scs-k, 1)) 0 0 0; margin: 2px; }
.CssLoader_ThemeBrowser_ScaleSlider:not(#scs) > div { border-radius: calc(12px * var(--scs-k, 1)) !important; ${glass ? soft : ''} }
.CSSLoader_AuthorView_Avatar:not(#scs), .selected-image:not(#scs) img, .image-carousel-entry:not(#scs) img { border-radius: calc(12px * var(--scs-k, 1)) !important; }`;
};

export function roundsCss(): string {
  const at = (as: string) => `[${ROUND}="${as}"]:not(#scs):not(#scs):not(#scs)`;
  const glass = getSettings().liquid;
  return `
${at('press')} { border-radius: calc(12px * var(--scs-k, 1)) !important; }
${at('soft')} { border-radius: calc(12px * var(--scs-k, 1)) !important; }
${glass ? `${at('soft')}:not(.gpfocus) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border-color: transparent !important; color: #fff !important; }` : ''}
${loaderCss(glass)}
${at('field')} { border-radius: calc(12px * var(--scs-k, 1)) !important; outline: none !important; ${glass ? 'background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border: 1px solid transparent !important; color: #fff !important;' : ''} }
${at('wrap')} { border-radius: calc(13px * var(--scs-k, 1)) !important; ${glass ? 'background: transparent !important; border-color: transparent !important; box-shadow: none !important; outline: none !important;' : ''} }
${at('wrap')}::before, ${at('wrap')}::after { border-radius: calc(13px * var(--scs-k, 1)) !important; }
${glass ? `${at('field')}:is(:focus, .gpfocus), .gpfocus > ${at('field')}, .gpfocuswithin > ${at('field')} { box-shadow: inset 0 1px 1px rgba(255,255,255,.75), inset 0 -1px 1px rgba(255,255,255,.42), inset 0 0 0 1px rgba(255,255,255,.24), 0 0 16px rgba(255,255,255,.16) !important; }` : ''}
${at('frame')} { border-radius: calc(14px * var(--scs-k, 1)) !important; ${glass ? 'border-color: rgba(255,255,255,.42) !important; border-width: 1px !important;' : ''} }
${at('away')} { opacity: 0 !important; }
${at('head')} { border-radius: calc(16px * var(--scs-k, 1)) !important; border-color: transparent !important; outline: none !important; overflow: visible; ${glass ? 'background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important;' : ''} }
${at('head')} > * { background-color: transparent !important; } ${at('head')} div:not(:has(img)) { background-image: none !important; } ${at('head')}::before, ${at('head')}::after { background: transparent !important; box-shadow: none !important; }
${at('head')} img { border-radius: calc(8px * var(--scs-k, 1)); }
${at('head')}:is(.gpfocus, .gpfocuswithin) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; }
${at('thin')} { border-color: rgba(255,255,255,.1) !important; box-shadow: none !important; }
${at('picked')} { border-radius: calc(12px * var(--scs-k, 1)) !important; background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; border-color: transparent !important; outline: none !important; }
`;
}
