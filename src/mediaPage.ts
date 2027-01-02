import { later, observe } from './guard';
import { ambient } from './ambient';
import { barClearCss } from './barClear';
import { glassEdge } from './colors';
import { opaque } from './flatten';
import { shapes } from './icons';
import { getSettings } from './settings';
import { currentPath } from './steam';

/** Steam's page with your screenshots and clips: the selected one gets the same glass frame and glow as a game on Home. */
const SHOT = 'data-scs-shot';
const WHOLE = 'data-scs-wholering'; // the same around the whole page, while there is nothing on it to select
const BACK = 'data-scs-mediaback'; // the box that gives the page its colour
const PIC = 'data-scs-pic'; // every picture on the page: round like the covers
const RING = 'data-scs-steamring'; // the frame Steam draws itself, sometimes as an element of its own
const OPEN = 'data-scs-photo'; // the box right around a picture that has been opened
const TOOLS = 'data-scs-phototools'; // Steam's line with date, delete and share, which comes with Y
const ACTS = 'data-scs-photoacts'; // the box right around delete and share, at the left of one pill at the bottom left, across from the hints
const TAKEN = 'data-scs-phototaken'; // the date, in the same pill
const SIGN = 'data-scs-photosign'; // what a button is about
const SHOWN = 'data-scs-photoon'; // on the whole page, while a picture is open
const QUIET = 'data-scs-photoquiet'; // nothing pressed for a while: only the picture
const REST = 3000;
const onMedia = (path = currentPath()) => /^\/(media|screenshots?|recordings?|clips?)\b/i.test(path);

export function watchMedia(doc: Document): () => void {
  const win = doc.defaultView as any;
  const pictureOf = (el: Element): string => {
    const img = el.matches('img') ? el as HTMLImageElement : el.querySelector('img');
    if (img) return img.currentSrc || img.src || '';
    for (const x of [el, ...Array.from(el.querySelectorAll('div')).slice(0, 12)]) {
      const found = win.getComputedStyle(x).backgroundImage.match(/url\("(.*?)"\)/);
      if (found) return found[1];
    }
    return '';
  };
  const clear = (but?: Element) => {
    doc.querySelectorAll<HTMLElement>(`[${SHOT}]`).forEach((x) => { if (x !== but) { x.removeAttribute(SHOT); x.style.removeProperty('--scs-shot'); } });
    if (!but) doc.querySelectorAll(`[${RING}]`).forEach((x) => x.removeAttribute(RING));
  };
  /** With nothing to select, Steam frames the page itself. That tells nothing. */
  const whole = () => doc.querySelectorAll('div:empty').forEach((x) => {
    const r = x.getBoundingClientRect(), s = win.getComputedStyle(x);
    x.toggleAttribute(WHOLE, onMedia(currentPath(doc)) && !x.closest('.scs-layer') && r.width > win.innerWidth * 0.9 && r.height > win.innerHeight * 0.6 && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 1);
  });
  const back = () => {
    const now = onMedia(currentPath(doc)), old = doc.querySelector(`[${BACK}]`);
    if (!now) { old?.removeAttribute(BACK); return; }
    const { innerWidth: w, innerHeight: h } = win;
    const el = doc.elementsFromPoint(w / 2, h / 2).find((x: Element) => {
      if (x.closest('.scs-layer, [data-scs-dialog], [data-scs-menu], [data-scs-quick]')) return false;
      const b = x.getBoundingClientRect();
      return b.width > w * 0.95 && b.height > h * 0.95 && opaque(win.getComputedStyle(x).backgroundColor);
    });
    // Coming from Settings, a box further in only gets its colour back after a moment, and would lie over the one found first.
    if (el && el !== old) { old?.removeAttribute(BACK); el.setAttribute(BACK, ''); }
  };
  // An opened picture: it gets the whole screen, what is left beside one of another shape shows the same picture, blurred, and the hints go until the next press.
  let rest = 0;
  const wake = () => {
    window.clearTimeout(rest);
    doc.documentElement.removeAttribute(QUIET);
    if (!doc.querySelector(`[${OPEN}]`)) return;
    rest = later(window, 'media', () => {
      // Not while a question or a menu is open: its hints are needed.
      if (Array.from(doc.querySelectorAll('.BasicUIContextMenu, [data-scs-dialog], [data-scs-menu], .ModalPosition')).some((x) => x.getBoundingClientRect().height > 20)) { wake(); return; }
      if (doc.querySelector(`[${OPEN}]`)?.getClientRects().length) doc.documentElement.setAttribute(QUIET, '');
    }, REST);
  };
  const shut = () => { doc.querySelectorAll<HTMLElement>(`[${OPEN}]`).forEach((x) => { x.removeAttribute(OPEN); x.style.removeProperty('--scs-photo'); }); [TOOLS, ACTS, TAKEN, SIGN].forEach((n) => doc.querySelectorAll(`[${n}]`).forEach((x) => x.removeAttribute(n))); doc.documentElement.removeAttribute(SHOWN); wake(); };
  /** Delete and share as one pill, as far from the left edge as the hints are from the right one, at the same height. */
  const place = (tools: HTMLElement) => {
    const buttons = Array.from(tools.querySelectorAll<HTMLElement>('button, .DialogButton, [role="button"]')).filter((x) => !x.parentElement?.closest('button, .DialogButton, [role="button"]'));
    let acts = buttons[0]?.parentElement;
    while (acts && acts !== tools && !buttons.every((x) => acts!.contains(x))) acts = acts.parentElement;
    if (!acts || acts === tools) return;
    const date = Array.from(tools.querySelectorAll<HTMLElement>('div')).find((x) => !x.childElementCount && !!x.textContent?.trim() && !acts!.contains(x));
    if (date?.contains(acts)) return;
    const u = win.innerHeight / 720, foot = doc.querySelector<HTMLElement>('[data-scs-foot]'), look = foot && win.getComputedStyle(foot), n = (name: string) => parseFloat(look?.getPropertyValue(name) ?? '');
    const at = foot?.getBoundingClientRect(), top = at && n('--scs-fh') > 8 ? at.top + n('--scs-ft') : win.innerHeight - 42 * u, tall = n('--scs-fh') > 8 ? n('--scs-fh') : 32 * u;
    const two = n('--scs-bw') > 8, end = at && n('--scs-aw') > 8 ? at.left + (two ? n('--scs-bl') + n('--scs-bw') : n('--scs-al') + n('--scs-aw')) : win.innerWidth - 24 * u, side = Math.min(60 * u, Math.max(8 * u, win.innerWidth - end));
    if (!acts.hasAttribute(ACTS)) acts.setAttribute(ACTS, '');
    buttons.forEach((x) => { const sign = x.textContent?.trim() ? (x === buttons[buttons.length - 1] ? 'share' : 'none') : x.querySelector('svg') ? 'trash' : 'none'; if (x.getAttribute(SIGN) !== sign) x.setAttribute(SIGN, sign); });
    if (date && !date.hasAttribute(TAKEN)) date.setAttribute(TAKEN, '');
    const put = (name: string, v: number) => { const s = `${Math.round(v * 10) / 10}px`; if (tools.style.getPropertyValue(name) !== s) tools.style.setProperty(name, s); };
    put('--scs-pt', top); put('--scs-ph', tall); put('--scs-pl', side); put('--scs-pd', side + acts.offsetWidth + 10 * u); put('--scs-pw', acts.offsetWidth + (date ? 26 * u + date.offsetWidth : 0));
  };
  const opened = () => {
    const { innerWidth: w, innerHeight: h } = win, had = doc.querySelector<HTMLElement>(`[${OPEN}]`);
    const img = !/^\/media\/item\//.test(currentPath(doc)) ? null : Array.from(doc.querySelectorAll('img')).find((x) => { const b = x.getBoundingClientRect(); return b.height > h * 0.7 && b.width > w * 0.2 && b.left > -4 && b.right < w + 4 && !x.closest('.scs-layer, [data-scs-dialog], [data-scs-quick], #header, #Footer'); });
    const box = img?.parentElement;
    if (!img || !box || box.getBoundingClientRect().width < w * 0.9) { if (had) shut(); return; }
    if (!doc.documentElement.hasAttribute(SHOWN)) doc.documentElement.setAttribute(SHOWN, '');
    const line = Array.from(box.parentElement?.children ?? []).find((x): x is HTMLElement => x !== box && !!x.querySelector('button, .DialogButton, [role="button"]'));
    if (line) { if (!line.hasAttribute(TOOLS)) line.setAttribute(TOOLS, ''); place(line); }
    const art = `url("${(img.currentSrc || img.src).replace(/["\\\n]/g, (c) => encodeURIComponent(c))}")`;
    if (had === box && box.style.getPropertyValue('--scs-photo') === art) return;
    if (had && had !== box) had.removeAttribute(OPEN);
    box.style.setProperty('--scs-photo', art); box.setAttribute(OPEN, '');
    wake();
  };
  const used = ['vgp_onbuttondown', 'vgp_ondirection', 'keydown', 'mousemove', 'touchstart'];
  used.forEach((n) => doc.addEventListener(n, wake, true));
  const look = () => {
    whole(); back(); opened();
    if (onMedia(currentPath(doc))) doc.querySelectorAll('[role="gridcell"] img, [aria-rowindex] img').forEach((x) => { if (!x.hasAttribute(PIC) && x.getBoundingClientRect().width > win.innerWidth * 0.1) x.setAttribute(PIC, ''); });
    if (!onMedia(currentPath(doc))) { clear(); return; }
    const { innerWidth: w, innerHeight: h } = win;
    const el = Array.from(doc.querySelectorAll<HTMLElement>('.gpfocus')).find((x) => {
      if (x.closest('#header, #Footer, .scs-layer, [data-scs-dialog], [data-scs-menu], [data-scs-quick]')) return false;
      const b = x.getBoundingClientRect();
      return b.width > w * 0.1 && b.width < w * 0.6 && b.height > h * 0.08 && b.height < h * 0.6 && !!pictureOf(x);
    });
    clear(el);
    if (!el) return;
    const picture = pictureOf(el), css = `url("${picture.replace(/["\\\n]/g, (c) => encodeURIComponent(c))}")`;
    if (el.style.getPropertyValue('--scs-shot') !== css) el.style.setProperty('--scs-shot', css);
    if (!el.hasAttribute(SHOT)) el.setAttribute(SHOT, win.getComputedStyle(el).position === 'static' ? 'still' : '');
    // An empty box just around it with a border: Steam's own frame.
    const b = el.getBoundingClientRect(), near = (x: number, y: number) => Math.abs(x - y) < 16 * h / 720;
    doc.body.querySelectorAll('div').forEach((x) => {
      if (x.childElementCount || x.textContent || x.hasAttribute(RING) || x.closest('.scs-layer')) return;
      const r = x.getBoundingClientRect();
      if (!near(r.left, b.left) || !near(r.right, b.right) || !near(r.top, b.top) || !near(r.bottom, b.bottom)) return;
      const s = win.getComputedStyle(x);
      if (!s.backgroundImage.includes('url(') && (parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0))) x.setAttribute(RING, '');
    });
  };
  let timers: number[] = [];
  const soon = () => { if (!timers.length) timers = [0, 90, 260].map((ms, i) => later(window, 'media', () => { if (i === 2) timers = []; look(); }, ms)); };
  let was = false;
  const observer = observe(win, 'media', (changes: MutationRecord[]) => {
    const now = onMedia(currentPath(doc));
    if (!now && !was) return;
    if (!now) shut();
    was = now;
    if (!now || changes.some((c) => c.type === 'childList' || /\bgpfocus\b/.test((c.target as Element).getAttribute('class') ?? '') || (c.target as Element).hasAttribute(SHOT))) soon();
  });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  if (onMedia(currentPath(doc))) soon();
  return () => { observer.disconnect(); used.forEach((n) => doc.removeEventListener(n, wake, true)); shut(); window.clearTimeout(rest); timers.forEach((t) => window.clearTimeout(t)); clear(); doc.querySelectorAll(`[${WHOLE}], [${BACK}], [${PIC}]`).forEach((x) => { x.removeAttribute(PIC); x.removeAttribute(WHOLE); x.removeAttribute(BACK); }); };
}

export function mediaCss(): string {
  const s = getSettings(), glassy = s.pure || s.highlight === 'glass', on = `[${SHOT}]:not(#scs):not(#scs)`, acts = `[${ACTS}]:not(#scs):not(#scs):not(#scs)`;
  const u = (n: number) => `calc(100vh / 720 * ${n})`;
  const sign = (n: 'trash' | 'share') => { const pic = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>${shapes[n]}</svg>`)}") center / contain no-repeat`; return `${acts} [${SIGN}="${n}"]::before { content: "" !important; display: block !important; position: static !important; flex: none; width: ${u(17)} !important; height: ${u(17)} !important; background: #fff !important; opacity: 1 !important; -webkit-mask: ${pic}; mask: ${pic}; }`; };
  return `${barClearCss(s.barClear, `[${TOOLS}]`)}
${s.liquid ? `[${BACK}]:not(#scs):not(#scs) { background: ${ambient()} !important; }` : ''}
[${OPEN}]:not(#scs):not(#scs) { background: #000 !important; }
[${OPEN}]:not(#scs)::before { content: "" !important; display: block !important; position: fixed !important; inset: -60px !important; z-index: 0; pointer-events: none; background: var(--scs-photo) center / cover !important; filter: blur(34px) saturate(1.2) brightness(.8) !important; }
[${OPEN}]:not(#scs) > img { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; margin: 0 !important; object-fit: contain !important; z-index: 1; }
[${TOOLS}]:not(#scs):not(#scs) { background: none !important; backdrop-filter: none !important; }
${acts} { position: fixed !important; top: var(--scs-pt) !important; left: var(--scs-pl) !important; right: auto !important; bottom: auto !important; width: max-content !important; height: var(--scs-ph) !important; margin: 0 !important; padding: 0 !important; display: flex !important; align-items: stretch; gap: 0 !important; z-index: 2; background: none !important; }
[${TOOLS}]:not(#scs):not(#scs)::before { content: "" !important; display: block !important; position: fixed !important; inset: auto !important; top: var(--scs-pt) !important; left: var(--scs-pl) !important; width: var(--scs-pw) !important; height: var(--scs-ph) !important; z-index: 0; pointer-events: none;
  border-radius: min(99px, var(--scs-pill-r, 99px)) !important; background: var(--scs-sheen,) var(--scs-pill) !important; backdrop-filter: var(--scs-pill-blur) !important; box-shadow: var(--scs-pill-rim), 0 ${u(5)} ${u(18)} rgba(0,0,0,var(--scs-pill-shade)) !important; }
${acts} > * { height: 100% !important; margin: 0 !important; }
${acts} [${SIGN}] { display: flex !important; align-items: center !important; justify-content: center !important; gap: ${u(7)}; width: auto !important; min-width: 0 !important; height: 100% !important; margin: 0 !important; padding: 0 ${u(14)} !important; border: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; color: #fff !important; font-size: ${u(13.5)} !important; font-weight: 500 !important; line-height: 1 !important; }
${acts} [${SIGN}]:not(.gpfocus) { background: transparent !important; box-shadow: none !important; }
${acts} [${SIGN}="trash"] > svg { display: none !important; }
${sign('trash')} ${sign('share')}
[${TAKEN}]:not(#scs):not(#scs) { position: fixed !important; top: var(--scs-pt) !important; left: var(--scs-pd) !important; height: var(--scs-ph) !important; line-height: var(--scs-ph) !important; margin: 0 !important; width: max-content !important; z-index: 2; color: #fff !important; opacity: .85 !important; font-size: ${u(12.5)} !important; }
/* The hints' line lies over the whole width: a mouse or finger has to get through to the pill. */
[${SHOWN}] [data-scs-foot]:not(#scs) { pointer-events: none; } [${SHOWN}] [data-scs-foot]:not(#scs) [data-scs-hints] > * { pointer-events: auto; }
[data-scs-foot]:not(#scs):not(#scs) { transition: opacity .28s; }
[${QUIET}] [data-scs-foot]:not(#scs):not(#scs), [${QUIET}] [${TOOLS}]:not(#scs):not(#scs) { opacity: 0 !important; }
[${RING}]:not(#scs):not(#scs), [${WHOLE}]:not(#scs):not(#scs) { opacity: 0 !important; }
${on} { overflow: visible !important; outline: none !important; box-shadow: none !important; border-color: transparent !important; animation: none !important; z-index: 1 !important; background-color: transparent !important; }
${on}[${SHOT}="still"] { position: relative !important; }
${on} > div, ${on} img { outline: none !important; box-shadow: none !important; border-color: transparent !important; }
[${PIC}]:not(#scs) { border-radius: calc(14px * var(--scs-k, 1)) !important; background: transparent !important; }
${on} img { border-radius: calc(14px * var(--scs-k, 1)) !important; }
${on}::after { content: "" !important; display: block !important; position: absolute !important; inset: -2px !important; width: auto !important; height: auto !important; margin: 0 !important; transform: none !important; opacity: 1 !important; border-radius: calc(16px * var(--scs-k, 1)) !important; pointer-events: none; z-index: 2; background: none !important; ${glassy ? glassEdge : 'border: 2px solid var(--scs-ring, #fff);'} }
${s.glow ? `${on}::before { content: "" !important; display: block !important; position: absolute !important; inset: -6px !important; width: auto !important; height: auto !important; margin: 0 !important; transform: none !important; border: 0 !important; border-radius: calc(20px * var(--scs-k, 1)); pointer-events: none; z-index: -1; background: var(--scs-shot) center / cover !important; opacity: .85 !important; filter: blur(18px) saturate(1.45) brightness(1.35) !important; }` : ''}
`;
}
