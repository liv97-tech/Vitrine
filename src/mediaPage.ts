import { later, observe } from './guard';
import { ambient } from './ambient';
import { glassEdge } from './colors';
import { opaque } from './flatten';
import { getSettings } from './settings';
import { currentPath } from './steam';

/** Steam's page with your screenshots and clips: the selected one gets the same glass frame and glow as a game on Home. */
const SHOT = 'data-scs-shot';
const WHOLE = 'data-scs-wholering'; // the same around the whole page, while there is nothing on it to select
const BACK = 'data-scs-mediaback'; // the box that gives the page its colour
const PIC = 'data-scs-pic'; // every picture on the page: round like the covers
const RING = 'data-scs-steamring'; // the frame Steam draws itself, sometimes as an element of its own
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
  const look = () => {
    whole(); back();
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
    was = now;
    if (!now || changes.some((c) => c.type === 'childList' || /\bgpfocus\b/.test((c.target as Element).getAttribute('class') ?? '') || (c.target as Element).hasAttribute(SHOT))) soon();
  });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  if (onMedia(currentPath(doc))) soon();
  return () => { observer.disconnect(); timers.forEach((t) => window.clearTimeout(t)); clear(); doc.querySelectorAll(`[${WHOLE}], [${BACK}], [${PIC}]`).forEach((x) => { x.removeAttribute(PIC); x.removeAttribute(WHOLE); x.removeAttribute(BACK); }); };
}

export function mediaCss(): string {
  const s = getSettings(), glassy = s.pure || s.highlight === 'glass', on = `[${SHOT}]:not(#scs):not(#scs)`;
  return `
${s.liquid ? `[${BACK}]:not(#scs):not(#scs) { background: ${ambient()} !important; }` : ''}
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
