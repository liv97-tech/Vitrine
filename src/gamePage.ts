import { every, later, observe } from './guard';
import { opaque } from './flatten';
import { getSettings } from './settings';
import { currentPath } from './steam';

/*
 * Steam's page of a game, in glass: its artwork, blurred, lies behind the whole page instead of plain colour, the big picture fades into
 * it, and the line with Install or Play becomes a floating panel. Found by shape, since the names change with every Steam.
 */
const PAGE = 'data-scs-gamepage';
const HERO = 'data-scs-gamehero';
const FRAME = 'data-scs-gameframe'; // the box right around the artwork
const BAR = 'data-scs-gamebar';
const FLAT = 'data-scs-gameflat';
const PRESS = 'data-scs-gamepress'; // "main" for Play or Install, "side" for the others
const STATE = 'data-scs-gamestate'; // the line about Steam Cloud, which Steam draws a rule through on both sides
const ALL = [PAGE, HERO, FRAME, BAR, FLAT, PRESS, STATE];
const BUTTON = 'button, .DialogButton, [role="button"]';
const NOT = '#header, #Footer, .scs-layer, .scs-home, [data-scs-dialog], [data-scs-menu], [data-scs-quick]';

export function watchGamePage(doc: Document): () => void {
  const win = doc.defaultView as any;
  const marked = new Set<Element>();
  const put = (el: Element, name: string, value = '') => { marked.add(el); if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
  const clear = () => { marked.forEach((el) => { ALL.forEach((a) => el.removeAttribute(a)); (el as HTMLElement).style.removeProperty('--scs-gameart'); }); marked.clear(); };
  const on = () => /^\/library\/app\/\d+/.test(currentPath(doc)) && getSettings().gamePage;

  const look = () => {
    if (!on()) { if (marked.size) clear(); return; }
    const w = win.innerWidth, h = win.innerHeight;
    const hero = Array.from(doc.querySelectorAll('img')).find((x) => { const b = x.getBoundingClientRect(); return b.width > w * 0.9 && b.height > h * 0.25 && x.src && !x.closest(NOT); });
    if (!hero) { if (marked.size && !doc.querySelector(`[${HERO}]`)) clear(); return; }
    // The outermost box of this page that isn't Steam's whole window.
    let page: HTMLElement | null = null;
    for (let x = hero.parentElement; x && x !== doc.body; x = x.parentElement) {
      if (x.querySelector('#header, #Footer, .scs-home, .scs-layer')) break;
      const b = x.getBoundingClientRect();
      if (b.width > w * 0.95 && b.height > h * 0.7) page = x;
    }
    if (!page) return;
    marked.forEach((x) => { if (!x.isConnected) marked.delete(x); });
    doc.querySelectorAll(`[${PAGE}], [${HERO}]`).forEach((x) => { if (x !== page) x.removeAttribute(PAGE); if (x !== hero) x.removeAttribute(HERO); });
    const art = `url("${(hero.currentSrc || hero.src).replace(/["\\\n]/g, (c) => encodeURIComponent(c))}")`;
    if (page.style.getPropertyValue('--scs-gameart') !== art) page.style.setProperty('--scs-gameart', art);
    // Only what has no place of its own yet gets one, or Steam's layout would come apart.
    const still = (x: Element) => x.getAttribute(x === page ? PAGE : BAR) || (win.getComputedStyle(x).position === 'static' ? 'still' : 'own');
    put(page, PAGE, still(page)); put(hero, HERO);
    const frame = hero.parentElement!, fb = frame.getBoundingClientRect(), hb = hero.getBoundingClientRect();
    doc.querySelectorAll(`[${FRAME}]`).forEach((x) => { if (x !== frame) x.removeAttribute(FRAME); });
    if (frame !== page && Math.abs(fb.width - hb.width) < 4 && Math.abs(fb.top - hb.top) < 4 && !frame.querySelector(BUTTON)) put(frame, FRAME);

    // The line with the large button in it.
    const big = Array.from(page.querySelectorAll(BUTTON)).find((x) => { const b = x.getBoundingClientRect(); return b.width > w * 0.08 && b.width < w * 0.35 && b.height > h * 0.03 && b.height < h * 0.12 && b.top > h * 0.08; });
    let bar: Element | null = null;
    for (let x = big?.parentElement ?? null; x && x !== page; x = x.parentElement) {
      const b = x.getBoundingClientRect();
      if (b.height > h * 0.2) break;
      if (b.width > w * 0.85) bar = x;
    }
    doc.querySelectorAll(`[${BAR}]`).forEach((x) => { if (x !== bar) x.removeAttribute(BAR); });
    if (bar) {
      put(bar, BAR, still(bar));
      bar.querySelectorAll(BUTTON).forEach((x) => { const b = x.getBoundingClientRect(); if (b.width > 14 && b.height > 14 && !x.parentElement?.closest(`[${PRESS}]`)) put(x, PRESS, x === big ? 'main' : 'side'); });
    }
    page.querySelectorAll('div').forEach((x) => {
      if (x.hasAttribute(STATE) || !x.childElementCount) return;
      const b = x.getBoundingClientRect();
      if (b.width < w * 0.88 || b.height < 10 || b.height > h * 0.08 || x === bar || bar?.contains(x)) return;
      const rule = (p: string) => { const s = win.getComputedStyle(x, p); return s.content !== 'none' && parseFloat(s.height) <= 3 && opaque(s.backgroundColor); };
      if (rule('::before') && rule('::after')) put(x, STATE);
    });
    // Plain surfaces across the page let the artwork through.
    const inHero = hero.parentElement;
    [page, ...Array.from(page.querySelectorAll('div, section'))].slice(0, 1500).forEach((x) => {
      if (x.hasAttribute(FLAT) || (inHero?.contains(x) && x !== inHero)) return;
      const b = x.getBoundingClientRect();
      if (b.width < w * 0.88 || b.height < 10) return;
      const s = win.getComputedStyle(x);
      if (s.backgroundImage.includes('url(')) return;
      const a = Number((s.backgroundColor.match(/[\d.]+/g) ?? [0, 0, 0, 0])[3] ?? 1);
      if (a > 0.02 || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderBottomWidth) > 0 || s.boxShadow !== 'none') put(x, FLAT);
    });
  };
  let timer = 0;
  const soon = () => { if (!timer) timer = later(window, 'gamepage', () => { timer = 0; look(); }, 50); };
  const observer = observe(win, 'gamepage', () => { if (marked.size || on()) soon(); });
  observer.observe(doc.body, { childList: true, subtree: true });
  const again = every(window, 'gamepage', soon, 700);
  soon();
  return () => { observer.disconnect(); window.clearTimeout(timer); window.clearInterval(again); clear(); };
}

export function gamePageCss(): string {
  const at = (n: string) => `[${n}]:not(#scs):not(#scs):not(#scs)`;
  const press = (kind: string) => `[${PRESS}="${kind}"]:not(#scs):not(#scs):not(#scs)`;
  return `
${at(PAGE)}[${PAGE}="still"], ${at(BAR)}[${BAR}="still"] { position: relative; }
${at(PAGE)} { isolation: isolate; background: rgb(var(--scs-page, 28 28 28)) !important; }
${at(PAGE)}::before { content: "" !important; display: block !important; position: absolute !important; inset: -60px !important; width: auto !important; height: auto !important; z-index: -1; pointer-events: none; opacity: 1 !important; transform: none !important;
  background: linear-gradient(rgb(var(--scs-page, 28 28 28) / .35), rgb(var(--scs-page, 28 28 28) / .6)), var(--scs-gameart) center / cover !important; filter: blur(38px) saturate(1.35) brightness(.72) !important; }
${at(FLAT)}:not([${PAGE}]) { background: transparent !important; box-shadow: none !important; border-color: transparent !important; backdrop-filter: none !important; }
${at(FLAT)}:not([${PAGE}], [${BAR}])::before, ${at(FLAT)}:not([${PAGE}], [${BAR}])::after { background: transparent !important; box-shadow: none !important; }
/* The artwork reaches the bottom of the screen; its end only shows, softly, when the page is scrolled. */
${at(FRAME)} { height: 100vh !important; -webkit-mask: linear-gradient(#000 90%, transparent) !important; mask: linear-gradient(#000 90%, transparent) !important; }
${at(FRAME)} img${`[${HERO}]`}, ${at(FRAME)} > div, ${at(FRAME)} > div > img { height: 100% !important; object-fit: cover !important; }
${at(BAR)} { isolation: isolate; background: transparent !important; }
${at(BAR)}::before { content: "" !important; display: block !important; position: absolute !important; inset: 2px 1.6vw !important; width: auto !important; height: auto !important; margin: 0 !important; z-index: -1; pointer-events: none; opacity: 1 !important; transform: none !important; border: 0 !important;
  border-radius: calc(22px * var(--scs-k, 1)) !important; background: var(--scs-pill-sheen,) rgb(var(--scs-page, 28 28 28) / .3) !important; backdrop-filter: var(--scs-lens, blur(24px)) !important; box-shadow: var(--scs-pill-rim), 0 10px 34px rgba(0,0,0,.28) !important; }
/* Clear of the button hints; and what follows, Steam Cloud's line or the tabs, waits below the first view. */
${at(BAR)} { margin-top: -2vh !important; margin-bottom: 8vh !important; }
${at(STATE)}::before, ${at(STATE)}::after { background: transparent !important; }
${press('main')}, ${press('side')} { border-radius: calc(16px * var(--scs-k, 1)) !important; border-color: transparent !important; outline: none !important; }
${press('side')}:not(.gpfocus) { background: var(--scs-soft, rgba(255,255,255,.09)) !important; box-shadow: var(--scs-soft-rim, none) !important; color: #fff !important; }
${press('main')}:not(.gpfocus) { background: rgba(255,255,255,.16) !important; box-shadow: none !important; color: #fff !important; }
${press('main')}.gpfocus, ${press('side')}.gpfocus { background: rgba(255,255,255,.34) !important; box-shadow: var(--scs-select-rim) !important; color: #fff !important; animation: none !important; }
${press('main')} *, ${press('main')} svg, ${press('main')} svg *, ${press('side')} svg, ${press('side')} svg * { color: #fff !important; }
${press('main')} > *, ${press('side')} > * { background-color: transparent !important; background-image: none !important; box-shadow: none !important; }
${press('main')}::before, ${press('main')}::after, ${press('side')}::before, ${press('side')}::after { background: transparent !important; box-shadow: none !important; animation: none !important; }
`;
}
