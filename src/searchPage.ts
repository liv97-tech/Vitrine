import { ambient, screenLight } from './ambient';
import { opaque } from './flatten';
import { every, later } from './guard';
import { getSettings } from './settings';
import { currentPath } from './steam';

/** Steam's search page, and your profile: the same light behind it as the library, round pictures, and results that fade out above the button hints. */
/** Everything this page is marked with. */
export const SEARCH_MARKS = ['data-scs-search', 'data-scs-searchlist', 'data-scs-searchtabs', 'data-scs-pagecard', 'data-scs-me', 'data-scs-searchtop', 'data-scs-searchbox'];
const PAGE = 'data-scs-search', LIST = 'data-scs-searchlist', TABS = 'data-scs-searchtabs', CARD = 'data-scs-pagecard', ME = 'data-scs-me', TOP = 'data-scs-searchtop', BOX = 'data-scs-searchbox';

export function watchSearch(doc: Document): () => void {
  const win = doc.defaultView as any;
  const clear = () => doc.querySelectorAll(`[${PAGE}], [${LIST}], [${TABS}], [${CARD}], [${ME}]`).forEach((x) => { x.removeAttribute(ME); (x as HTMLElement).style.removeProperty('--scs-me'); x.removeAttribute(CARD); x.removeAttribute(PAGE); x.removeAttribute(LIST); x.removeAttribute(TABS); });
  let on = false;
  /** The field to type in lies in Steam's top line, which is out of the way elsewhere. Here it stays, and nothing else of that line. */
  const field = (search: boolean) => {
    const input = search ? doc.querySelector<HTMLElement>('#header input') : null, top = input?.closest('#header') ?? null, box = input?.parentElement ?? null;
    doc.querySelectorAll(`[${TOP}], [${BOX}]`).forEach((x) => { if (x !== top && x !== box) { x.removeAttribute(TOP); x.removeAttribute(BOX); } });
    if (!top || !box || (top.hasAttribute(TOP) && box.hasAttribute(BOX))) return;
    top.setAttribute(TOP, ''); box.setAttribute(BOX, '');
  };
  /** Your name and banner at the top of the profile page: Steam's blue goes, and the banner stays inside the glass it lies on. */
  const you = (w: number) => {
    if (doc.querySelector(`[${ME}="row"]`)) return;
    const face = Array.from(doc.querySelectorAll('.avatarStatus')).find((x) => !x.closest('#header, #Footer, .scs-layer, .scs-home') && x.getBoundingClientRect().width);
    let row = face?.parentElement;
    while (row && row !== doc.body && row.getBoundingClientRect().width < w * 0.5) row = row.parentElement;
    if (!row || row === doc.body) return;
    const r = row.getBoundingClientRect();
    if (r.height > win.innerHeight * 0.3) return;
    row.setAttribute(ME, 'row');
    row.querySelectorAll<HTMLElement>('div').forEach((x) => {
      const b = x.getBoundingClientRect();
      if (x.childElementCount === 0 && x.textContent?.trim()) { x.setAttribute(ME, 'word'); return; }
      if (b.width < w * 0.3 || b.top > r.top - 8 || x.closest(`[${ME}="art"]`) || !x.querySelector('img, video')) return;
      const round = Math.max(0, parseFloat(getSettings().corner as any) || 0);
      x.style.setProperty('--scs-me', `inset(${Math.max(0, r.top - b.top)}px 0 ${Math.max(0, b.bottom - r.bottom)}px ${Math.max(0, r.left - b.left)}px round ${round}px 0 0 ${round}px)`);
      x.setAttribute(ME, 'art');
    });
  };
  const look = () => {
    const path = currentPath(doc), search = /^\/search\b/.test(path), now = getSettings().liquid && (search || /^\/account\/?$/.test(path));
    field(search && now);
    if (!now) { if (on) { clear(); on = false; } return; }
    const { innerWidth: w, innerHeight: h } = win;
    if (!search) you(w);
    // Coming from Settings, the page already has its light from there, and nothing is left to mark but your name.
    if (on && (search ? doc.querySelector(`[${PAGE}]`) && doc.querySelector(`[${LIST}]`) : doc.querySelector(`[${ME}="row"]`) && doc.querySelector(`[${CARD}], [data-scs-tone]`))) return;
    clear();
    if (!search) you(w);
    on = true;
    const own = (x: Element) => !x.closest('.scs-layer, .scs-home, [data-scs-dialog], [data-scs-menu], [data-scs-quick], #header, #Footer');
    const big = Array.from(doc.body.querySelectorAll<HTMLElement>('div')).filter((x) => own(x) && x.getBoundingClientRect().width > w * 0.95);
    // Steam doesn't always make the page itself something to select.
    const lit = big.filter((x) => x.getBoundingClientRect().height > h * 0.6 && x.getBoundingClientRect().top < 4 && /gradient|url/.test(win.getComputedStyle(x).backgroundImage));
    (lit.find((x) => x.matches('.Focusable')) ?? lit.find((x) => x.matches('.Panel')))?.setAttribute(PAGE, '');
    if (!search) {
      // The profile lies on a grey card, as wide as the screen or, on a TV in Game Mode, narrower. The light belongs behind it.
      Array.from(doc.querySelectorAll<HTMLElement>(`[${PAGE}] div`)).filter((x) => own(x) && x.getBoundingClientRect().width > w * 0.5 && x.getBoundingClientRect().height > h * 0.4 && x.closest(`[${PAGE}]`) && !x.hasAttribute(PAGE) && opaque(win.getComputedStyle(x).backgroundColor)).forEach((x) => x.setAttribute(CARD, ''));
      return;
    }
    big.find((x) => x.clientHeight > h * 0.6 && /auto|scroll/.test(win.getComputedStyle(x).overflowY) && !!x.querySelector('img'))?.setAttribute(LIST, '');
    big.find((x) => x.clientHeight < h * 0.15 && !!x.querySelector('[role="tab"]') && /absolute|sticky/.test(win.getComputedStyle(x).position))?.setAttribute(TABS, '');
  };
  const timer = every(window, 'library', look, 200);
  later(window, 'library', look, 0);
  return () => { window.clearInterval(timer); field(false); clear(); };
}

const CROSS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.2 1.2l7.6 7.6M8.8 1.2l-7.6 7.6' stroke='white' stroke-width='1.7' stroke-linecap='round'/%3E%3C/svg%3E")`;
const TOPMOST = ':not(#scs)'.repeat(5);
export const searchCss = () => (getSettings().liquid ? `
[${TOP}]${TOPMOST}, [${TOP}]${TOPMOST}::before { opacity: 1 !important; pointer-events: auto !important; background: transparent !important; box-shadow: none !important; }
[${TOP}]${TOPMOST} > :not([${BOX}]):not(:has([${BOX}])):not(.gpfocus):not(:has(.gpfocus)) { opacity: 0 !important; pointer-events: none !important; }
[${BOX}]:not(#scs):not(#scs) { position: relative; isolation: isolate; background: transparent !important; color: #fff !important; }
/* In the middle of the screen. Steam leaves room at its right for the signs of its line; once one of those is selected, it is back in its place. */
[${TOP}]:not(:has(> :not([${BOX}]):is(.gpfocus, .gpfocuswithin))) > [${BOX}]:not(#scs):not(#scs) { translate: calc((100vw - 100%) / 2); }
[${BOX}]:not(#scs):not(#scs)::before { content: ""; position: absolute; z-index: -1; inset: 3px 9px; border-radius: min(99px, var(--scs-pill-r, 99px)); background: var(--scs-sheen,) rgba(255,255,255,.1); box-shadow: var(--scs-rim); pointer-events: none; }
[${BOX}]:not(#scs):not(#scs):has(input:focus)::before, [${BOX}]:not(#scs):not(#scs):has(.gpfocus)::before { background: rgba(255,255,255,.2); box-shadow: var(--scs-select-rim, var(--scs-rim)); }
[${BOX}]:not(#scs):not(#scs) > div { background: transparent !important; box-shadow: none !important; }
[${BOX}]${TOPMOST} input, [${BOX}]${TOPMOST} input:is(:hover, :focus, .gpfocus) { border-color: transparent !important; outline: 0 !important; }
[${BOX}]${TOPMOST} input { background: transparent !important; box-shadow: none !important; color: #fff !important; } [${BOX}] input:not(#scs)::placeholder { color: rgba(255,255,255,.65) !important; }
[${BOX}]${TOPMOST} input::-webkit-search-cancel-button { -webkit-appearance: none !important; appearance: none !important; flex: none; box-sizing: border-box; width: 22px !important; height: 22px !important; margin: 0 11px 0 8px !important; padding: 0 !important; border: 0 !important; border-radius: 50% !important; cursor: pointer; opacity: 1 !important; filter: none !important; -webkit-mask: none !important;
  background: ${CROSS} center / 10px 10px no-repeat rgba(255,255,255,.2) !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.28); }
[${BOX}]${TOPMOST} input::-webkit-search-cancel-button:hover { background-color: rgba(255,255,255,.34) !important; }
[${BOX}]:not(#scs):not(#scs) svg { color: #fff !important; } [${BOX}]:not(#scs):not(#scs) svg :is(path, circle)[fill]:not([fill="none"]) { fill: #fff !important; }
[${PAGE}]:not(#scs) { background: ${ambient()} !important; }
[${CARD}]:not(#scs) { background: transparent !important; box-shadow: none !important; }
[${ME}="art"]:not(#scs) { clip-path: var(--scs-me); }
[${ME}="word"]:not(#scs):not(#scs) { color: #fff !important; } [${ME}="word"] ~ [${ME}="word"]:not(#scs):not(#scs) { color: rgba(255,255,255,.75) !important; }
[${ME}="row"] .avatarStatus:not(#scs) { background: rgba(255,255,255,.8) !important; }
[${LIST}]:not(#scs) { mask-image: linear-gradient(transparent calc(100vh / 720 * 47), #000 calc(100vh / 720 * 62), #000 calc(100% - 100vh / 720 * 92), transparent calc(100% - 100vh / 720 * 42)); }
[${PAGE}]:not(#scs):has([${LIST}]) { background: ${screenLight('top')} !important; }
[${TABS}] .Panel:has(> [role="tab"]):not(#scs) { isolation: isolate; }
[${TABS}] .Panel:has(> [role="tab"]):not(#scs)::before { content: ""; position: absolute; z-index: -1; inset: 8px 2px; border-radius: min(99px, var(--scs-pill-r, 99px)); background: var(--scs-sheen,) rgba(255,255,255,.1); box-shadow: var(--scs-rim); pointer-events: none; }
[${LIST}] .Panel > .Panel[role="link"] + div:has(> div > svg):not(#scs) { box-sizing: border-box; width: fit-content; max-width: 100%; align-self: center; margin-left: auto; margin-right: auto; padding: 0 10px; border-radius: min(99px, var(--scs-pill-r, 99px)); background: var(--scs-sheen,) rgba(255,255,255,.1); box-shadow: var(--scs-rim); }
[${LIST}] .Panel > .Panel[role="link"] + div:has(> div > svg):not(#scs) :is(div, svg) { color: rgba(255,255,255,.85) !important; }
[${LIST}] .Panel[role="link"]:not(:has(img)) > div > div:empty:has(+ div):not(#scs):not(#scs) { border-radius: calc(100vh / 720 * 11 * var(--scs-k, 1)); background: var(--scs-sheen,) rgba(255,255,255,.1) !important; box-shadow: var(--scs-rim); }
[${LIST}] .Panel[role="link"].gpfocus:not(:has(img)) > div > div:empty:has(+ div):not(#scs):not(#scs) { background: rgba(255,255,255,.24) !important; }
[${LIST}] .Panel:has(> .Panel[role="link"].gpfocus) > .Panel[role="link"] + div:has(> div > svg):not(#scs) { background: rgba(255,255,255,.24); box-shadow: var(--scs-select-rim, var(--scs-rim)); }
[${TABS}]:not(#scs), [${TABS}]:not(#scs)::before { background: transparent !important; backdrop-filter: none !important; }
[${LIST}] img:not(#scs) { border-radius: calc(100vh / 720 * 11 * var(--scs-k, 1)); }
[${LIST}] div:has(> img):not(#scs) { border-radius: calc(100vh / 720 * 11 * var(--scs-k, 1)); background-color: transparent; }` : '');
