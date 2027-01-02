import { changes, every, later, observe } from './guard';
import { barClearCss } from './barClear';
import { classesOf } from './classes';
import { shapes } from './icons';
import { LIBRARY } from './pages';
import { getSettings } from './settings';
import { anyMenu, currentPath } from './steam';

/*
 * Steam's line of button hints as glass, like the bar at the top: a pill behind the hints at the right and one behind "Menu" at the left.
 * It is one and the same line on Home, in menus and over a game, so all of them look alike: thin round signs, plain words, A first.
 * Steam's boxes stay as they are. The pills are drawn by the line itself, around where its words and signs turn out to be.
 */
const FOOT = 'data-scs-foot'; // how many pills
const PLAIN = 'data-scs-footplain'; // boxes in it that would paint over them
const EDGE = 'data-scs-footedge'; // a line above it
const ASIDE = 'data-scs-footaside'; // the hint at the left, while the list of pages in Settings reaches down to where it stands
const HINTS = 'data-scs-hints'; // the box around all hints
const KEY = 'data-scs-key'; // a sign that is drawn anew, and which button it stands for
const CAP = 'data-scs-cap'; // a key of the keyboard
const NTH = 'data-scs-nth'; // a hint, and its place
const DROP = 'data-scs-drop-hint'; // a hint that says nothing new here
const RAISE = 7, INWARD = 20; // off the edges of the screen, in line with the bar and the clock

/** The signs that are drawn anew, whatever the controller. Triggers, sticks and the like stay Steam's own. */
export const LINES = { a: 'M8.4 16.2 12 7.8l3.6 8.4M9.7 13.4h4.6', b: 'M9.4 7.8h3.2a2 2 0 0 1 0 4.1H9.4zM9.4 11.9h3.7a2.15 2.15 0 0 1 0 4.3H9.4z', x: 'M9 7.8l6 8.4M15 7.8l-6 8.4', y: 'M8.6 7.8 12 12.3l3.4-4.5M12 12.3v3.9',
  menu: 'M8 9h8M8 12h8M8 15h8', view: 'M8 8h5.4v5.4H8zM10.6 16H16v-5.4', plus: 'M12 8v8M8 12h8', minus: 'M8 12h8',
  cross: 'M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2', circle: 'M12 7.9a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 0 0 0-8.2z', square: 'M8.3 8.3h7.4v7.4H8.3z', triangle: 'M12 7.4l4.3 7.4H7.7z' } as const;
type Drawn = keyof typeof LINES;
const ALIKE: Record<string, Drawn> = { start: 'menu', options: 'menu', select: 'view', share: 'view', create: 'view' };
const KEYS = 'keys', STEAM = 'steam', DECK = 'deck'; // the keyboard's keys, and Steam's own button: its logo, or the word where that is what it says
/** STEAM in thin lines, as on the button of a Steam Deck. */
const WORD = 'M13.6 9.5c-.5-.7-1.2-1-2-1-1.2 0-2 .7-2 1.7 0 2.3 4.2 1.3 4.2 3.6 0 1-.9 1.7-2.2 1.7-1 0-1.8-.4-2.3-1.1M16.1 8.5h5M18.6 8.5v7M27.2 8.5h-3.7v7h3.7M23.5 12h3.3M29 15.5l2.6-7 2.6 7M29.9 13.2h3.4M36.4 15.5v-7l2.7 4.4 2.7-4.4v7';
const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
/** Without any controller, such as one that has gone to sleep, Steam draws the Deck's button. Only where the Deck's own controls are there is that the right one. */
const ON_DECK = 4;
const onDeck = () => { try { return Array.from<any>((window as any).ControllerStore.GetControllers()).some((c) => c.eControllerType === ON_DECK); } catch { return false; } };
function signOf(x: Element): string | null {
  if (x.getAttribute('role') === 'img' && x.firstElementChild && !/^svg$/i.test(x.tagName)) return x.textContent?.trim() && !x.querySelector('img, svg') ? KEYS : null;
  if (/^svg$/i.test(x.tagName)) { const [, , w, h] = (x.getAttribute('viewBox') ?? '').split(/\s+/).map(Number); return w > h * 2.4 ? (onDeck() ? DECK : STEAM) : /steam/i.test(x.getAttribute('aria-label') ?? '') ? STEAM : null; }
  const m = /\/([a-z0-9]+)(?:_color|_outlined|_knockout)*_button_([a-z]+)(?:-\d)?\.(?:svg|png)/i.exec(x.getAttribute('src') ?? '');
  if (!m) return null;
  const n = m[2].toLowerCase(), name: string = n === 'x' && /^ps/i.test(m[1]) ? 'cross' : ALIKE[n] ?? n;
  return name === STEAM ? (/^sd$/i.test(m[1]) && onDeck() ? DECK : STEAM) : name in LINES ? name : null;
}

/** Which button a hint is about, by Steam's own numbers. The letters differ from controller to controller, and a keyboard has none. */
const OK = 0, CANCEL = 1, THIRD = 2, FOURTH = 3, GUIDE = 8, VIEW = 10, MENU = 11;
const PLACE: Record<number, number> = { [GUIDE]: 0, [OK]: 2, [MENU]: 3, [THIRD]: 4, [FOURTH]: 5, [VIEW]: 6, [CANCEL]: 8 };
const BY_SIGN: Record<string, number> = { steam: GUIDE, deck: GUIDE, a: OK, cross: OK, b: CANCEL, circle: CANCEL, x: THIRD, square: THIRD, y: FOURTH, triangle: FOURTH, menu: MENU, view: VIEW };
function buttonOf(item: Element, sign: string | null): number {
  const key = Object.keys(item).find((k) => k.startsWith('__reactFiber$'));
  let at = key ? (item as any)[key] : null;
  for (let i = 0; at && i < 6; i++, at = at.return) { const b = at.memoizedProps?.rgButtons; if (Array.isArray(b) && b.length) return Number(b[0]); }
  return sign && sign in BY_SIGN ? BY_SIGN[sign] : -1;
}

const VARS = ['--scs-ft', '--scs-fh', '--scs-al', '--scs-aw', '--scs-bl', '--scs-bw'];

const footerOf = (doc: Document): HTMLElement | null => {
  const named = Array.from(doc.querySelectorAll<HTMLElement>(`:is(#Footer, ${classesOf('bars')?.('Footer') ?? '#Footer'})`));
  const win = doc.defaultView!, u = win.innerHeight / 720;
  const seen = named.find((x) => x.getBoundingClientRect().height > 4);
  // In Quick Access over a game it goes by another name: the strip at the very bottom with words and signs in it.
  return seen ?? (doc.querySelector('[data-scs-quick]') ? Array.from(doc.querySelectorAll<HTMLElement>('div')).find((x) => {
    const b = x.getBoundingClientRect();
    return b.height > 24 * u && b.height < 70 * u && b.width > win.innerWidth * 0.7 && Math.abs(b.bottom - win.innerHeight) < 4 && !!x.textContent?.trim() && !!x.querySelector('svg, img') && !x.closest('[data-scs-float="card"], [data-scs-float="rail"], .scs-layer');
  }) : null) ?? named[0] ?? null;
};

export function watchFooter(doc: Document): () => void {
  const win = doc.defaultView as any;
  if (!win) return () => {};
  let seen: HTMLElement | null = null, stood = 0;
  const clear = (el: HTMLElement | null) => {
    if (!el) return;
    el.removeAttribute(FOOT);
    VARS.forEach((v) => el.style.removeProperty(v));
    [PLAIN, ASIDE, HINTS, KEY, CAP, NTH, DROP].forEach((a) => el.querySelectorAll(`[${a}]`).forEach((x) => x.removeAttribute(a)));
  };
  /** Which hint is which: their signs, their order, and those that can go. */
  const signs = (el: HTMLElement, box: DOMRect) => {
    const mark = (x: Element, name: string, v: string | null) => { if (v === null) x.removeAttribute(name); else if (x.getAttribute(name) !== v) x.setAttribute(name, v); };
    const path = currentPath(doc), open = anyMenu() !== 0 || !!doc.querySelector('.scs-layer, .scs-drop, [data-scs-dialog]');
    const home = path === '/library/home' && !open, bar = !!doc.querySelector('.scs-onebar .scs-focus');
    const items = new Map<Element, string | null>();
    el.querySelectorAll('img, svg, [role="img"]').forEach((x) => {
      if (x.parentElement?.closest('svg, [role="img"]')) return;
      const sign = signOf(x), own = x.textContent?.trim().length ?? 0;
      mark(x, KEY, sign);
      if (sign === KEYS) x.querySelectorAll('*').forEach((k) => mark(k, CAP, !k.firstElementChild && k.textContent?.trim() !== '+' ? '' : null));
      let item = x.parentElement;
      while (item && item !== el && (item.textContent?.trim().length ?? 0) <= own) item = item.parentElement;
      if (!item || item === el || item.getBoundingClientRect().width > box.width * 0.5) return;
      if (!items.has(item)) items.set(item, sign);
    });
    const known = [...items].filter(([, sign]) => sign);
    const around = known[0]?.[0].parentElement;
    if (!around || around === el || around.parentElement !== el) return;
    mark(around, HINTS, '');
    items.forEach((sign, x) => {
      if (x.parentElement !== around) return;
      const b = buttonOf(x, sign);
      mark(x, NTH, String(PLACE[b] ?? 7));
      // "Menu" only on Home, where there is no going back; and nothing the Library's page says itself.
      const drop = b === GUIDE ? !home : b === CANCEL ? home && !bar : (b === THIRD || b === FOURTH) && path.startsWith(LIBRARY) && !open;
      mark(x, DROP, drop ? '' : null);
    });
  };
  const other = changes(doc, 5);
  /** `now`: only the line itself, as it has to be right before it is drawn. What lies around it is looked at a little later. */
  const look = (all: boolean | 'now' = true) => {
    const el = footerOf(doc);
    if (el !== seen) { clear(seen); seen = el; if (el) { inside.disconnect(); inside.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'src', 'viewBox'] }); around(el); } }
    if (!el) return;
    if (!getSettings().glassFooter) { if (el.hasAttribute(FOOT)) clear(el); return; }
    const box = el.getBoundingClientRect(), u = win.innerHeight / 720;
    if ((box.width < win.innerWidth * 0.5 && !/^QuickAccess/i.test(doc.title)) || box.height < 14 * u || box.height > 120 * u) { el.removeAttribute(FOOT); return; }
    const moved = Math.abs(box.top - stood) > 0.5;
    stood = box.top;
    signs(el, box);
    // Dressed first and measured then: what is left out and how large the words are only counts from here on, and a hint that goes would get glass of its own.
    if (!el.hasAttribute(FOOT)) el.setAttribute(FOOT, '1');
    const parts: DOMRect[] = [], of: { x: Element; b: DOMRect }[] = [];
    el.querySelectorAll('*').forEach((x) => {
      const b = x.getBoundingClientRect();
      if (b.width > box.width * 0.5) { if (!x.hasAttribute(PLAIN)) x.setAttribute(PLAIN, ''); return; }
      if (b.width < 2 || b.height < 2 || x.parentElement?.closest('svg')) return;
      const words = Array.from(x.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (!words && !/^(svg|img)$/i.test(x.tagName)) return;
      for (let e: Element | null = x; e && e !== el; e = e.parentElement) { const s = win.getComputedStyle(e); if (Number(s.opacity) < 0.1 || (s.visibility === 'hidden' && !x.closest(`[${ASIDE}]`))) return; }
      parts.push(b); of.push({ x, b });
    });
    // Hints that stand together share a pill; the empty stretch in the middle of the screen separates them.
    const pills: { l: number; r: number; t: number; b: number }[] = [];
    parts.sort((a, b) => a.left - b.left).forEach((b) => {
      const last = pills[pills.length - 1];
      if (last && b.left - last.r < box.width * 0.12) { last.r = Math.max(last.r, b.right); last.t = Math.min(last.t, b.top); last.b = Math.max(last.b, b.bottom); }
      else pills.push({ l: b.left, r: b.right, t: b.top, b: b.bottom });
    });
    // The thin line across the screen just above it belongs to the page, or to nothing in particular.
    const wide = win.innerWidth * 0.6;
    if (all !== 'now' && (other() || all || moved)) doc.body.querySelectorAll('div, hr').forEach((x) => {
      // Its size first: that rules out nearly everything, and asking what it lies in costs more.
      const b = x.getBoundingClientRect();
      if (b.width < wide || x.hasAttribute(EDGE) || el.contains(x) || x.closest('.scs-layer, .scs-home, [data-scs-quick], [data-scs-menu], [data-scs-dialog]')) return;
      if (b.height > 0 && b.height <= 3 * u && !x.firstElementChild && Math.abs(b.top - box.top) < 14 * u) { x.setAttribute(EDGE, 'line'); return; }
      if (Math.abs(b.bottom - box.top) > 14 * u && Math.abs(b.bottom - win.innerHeight) > 14 * u && Math.abs(b.top - box.top) > 14 * u) return;
      const s = win.getComputedStyle(x);
      if (parseFloat(s.borderBottomWidth) > 0 || (Math.abs(b.top - box.top) < 14 * u && parseFloat(s.borderTopWidth) > 0)) x.setAttribute(EDGE, 'border');
    });
    // Two things in one place: the list stays whole, and the hint goes.
    const gone = new Set<Element>();
    if (pills.length === 2) {
      const one = pills[0], card = doc.querySelector<HTMLElement>('[data-scs-settings] [data-scs-setlist="card"]'), list = card?.getBoundingClientRect();
      // Where it floats it is clipped, and ends earlier than its box.
      const end = parseFloat(card?.style.getPropertyValue('--scs-setend') ?? '') || list?.bottom || 0;
      if (list && end > one.t - 6 * u && list.left < one.r && list.right > one.l) {
        of.filter((q) => q.b.right <= one.r + 1).forEach((q) => {
          let top = q.x;
          while (top.parentElement && top.parentElement !== el && !of.some((o) => o.b.left > one.r && top.parentElement!.contains(o.x))) top = top.parentElement;
          gone.add(top);
        });
        pills.shift();
      }
    }
    el.querySelectorAll(`[${ASIDE}]`).forEach((x) => { if (!gone.has(x)) x.removeAttribute(ASIDE); });
    gone.forEach((x) => { if (!x.hasAttribute(ASIDE)) x.setAttribute(ASIDE, ''); });
    if (!pills.length || pills.length > 2) { el.removeAttribute(FOOT); return; }
    const set = (name: string, n: number) => { const v = `${Math.round(n)}px`; if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); };
    const top = Math.min(...pills.map((p) => p.t)), foot = Math.max(...pills.map((p) => p.b));
    const high = Math.min(box.height - 4 * u, foot - top + 12 * u);
    set('--scs-ft', (top + foot) / 2 - high / 2 - box.top - el.clientTop); set('--scs-fh', high);
    pills.forEach((p, i) => {
      const l = Math.max(box.left + 6 * u, p.l - 12 * u), r = Math.min(box.right - 6 * u, p.r + 16 * u);
      set(i ? '--scs-bl' : '--scs-al', l - box.left - el.clientLeft); set(i ? '--scs-bw' : '--scs-aw', r - l);
    });
    if (el.getAttribute(FOOT) !== String(pills.length)) el.setAttribute(FOOT, String(pills.length));
  };
  let timer = 0;
  const soon = () => { if (!timer) timer = later(win, 'footer', () => { timer = 0; look(); }, 40); };
  const inside = observe(win, 'footer', (list) => { if (list.some((x) => x.type === 'childList' || x.attributeName === 'src')) look('now'); soon(); });
  // Steam builds the line anew at times, such as after its keyboard: then something changes in one of the boxes it stood in.
  const beside = observe(win, 'footer', () => { if (!seen?.isConnected || !seen.hasAttribute(FOOT)) { look('now'); soon(); } });
  const around = (el: HTMLElement) => { beside.disconnect(); for (let x = el.parentElement; x; x = x.parentElement) beside.observe(x, { childList: true }); };
  // Another page can bring another line, or another size of it.
  const again = every(win, 'footer', () => look(false), 1000);
  win.addEventListener('resize', soon);
  look();
  return () => { inside.disconnect(); beside.disconnect(); win.clearInterval(again); win.clearTimeout(timer); win.removeEventListener('resize', soon); clear(seen); doc.querySelectorAll(`[${EDGE}]`).forEach((x) => x.removeAttribute(EDGE)); };
}

/* LB, RB and the triggers as in the Library, wherever Steam shows one: a key in thin lines. By the names of Steam's pictures, which say whose they are. */
const LETTERS: Record<string, [number, string]> = { L: [4.4, 'M0 0v8h4.4'], R: [5, 'M0 8V0h2.7a2.3 2.3 0 0 1 0 4.6H0M2.7 4.6 5 8'], B: [5, 'M0 0h2.7a2 2 0 0 1 0 3.9H0zM0 3.9h3a2.05 2.05 0 0 1 0 4.1H0z'], T: [5.4, 'M0 0h5.4M2.7 0v8'], Z: [5, 'M0 0h5L0 8h5'], 1: [2.4, 'M.2 1.7 2.4 0v8'], 2: [4.8, 'M.2 2.3a2.3 2.3 0 0 1 4.6.1C4.800 4.300.2 5.700.1 8h4.700'] };
function keyCap(word: string): string {
  const all = Array.from(word).map((c) => LETTERS[c]), wide = all.reduce((n, [w]) => n + w, 0) + 2 * (all.length - 1);
  let x = 16 - wide / 2;
  const drawn = all.map(([w, line]) => { const g = `<path transform='translate(${Math.round(x * 100) / 100} 12)' d='${line}'/>`; x += w + 2; return g; }).join('');
  return url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none' stroke='#fff' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.7'><rect x='3.500' y='5' width='25' height='22' rx='6.500' stroke-width='1.6' stroke-opacity='.8'/>${drawn}</svg>`);
}
export function shoulderCss(): string {
  const rule = (word: string, ends: string[], from = '') => `${ends.map((e) => ['.', '_sm.', '_md.', '_lg.', '_soft.', '_click.'].map((z) => `img[src*="glyphs/${from}"][src*="_${e}${z}"]:not(#scs)${from ? ':not(#scs)' : ''}`).join(', ')).join(', ')} { content: ${keyCap(word)} !important; filter: none !important; }`;
  return [rule('LB', ['l1', 'lb']), rule('RB', ['r1', 'rb']), rule('LT', ['l2', 'lt']), rule('RT', ['r2', 'rt']),
    ...([['L1', ['l1', 'lb']], ['R1', ['r1', 'rb']], ['L2', ['l2', 'lt']], ['R2', ['r2', 'rt']]] as [string, string[]][]).map(([w, e]) => rule(w, e, 'ps')),
    ...([['L', ['l']], ['R', ['r']], ['ZL', ['l2']], ['ZR', ['r2']]] as [string, string[]][]).map(([w, e]) => rule(w, e, 'switch'))].join('\n');
}

export function footerCss(): string {
  const at = `[${FOOT}]:not(#scs):not(#scs):not(#scs)`;
  const u = (n: number) => `calc(100vh / 720 * ${n})`;
  const pill = `content: "" !important; position: absolute !important; inset: auto !important; top: var(--scs-ft) !important; height: var(--scs-fh) !important; box-sizing: border-box; z-index: -1; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; pointer-events: none;
  background: var(--scs-sheen,) var(--scs-pill) !important; backdrop-filter: var(--scs-pill-blur) !important; box-shadow: var(--scs-pill-rim), 0 ${u(5)} ${u(18)} rgba(0,0,0,var(--scs-pill-shade)) !important;`;
  const logo = url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='#fff'>${shapes.steam}</svg>`);
  const word = url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 51 24' fill='none' stroke='#fff' stroke-linecap='round' stroke-linejoin='round'><rect x='1' y='2.6' width='49' height='18.8' rx='9.4' stroke-width='1.5' stroke-opacity='.8'/><path stroke-width='1.7' d='${WORD}'/></svg>`);
  const ring = (lines: string) => url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#fff' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='12' r='10.4' stroke-width='1.5' stroke-opacity='.8'/><path stroke-width='1.9' d='${lines}'/></svg>`);
  return `${barClearCss(getSettings().barClear, `[${FOOT}]`)}
/* Over a game nothing can blur what is behind it, so there it is darker to stay readable. */
[data-scs-quick] [${FOOT}] { --scs-pill: rgb(var(--scs-page, 28 28 28) / .78); }
${at} { background: transparent !important; backdrop-filter: none !important; box-shadow: none !important; border-color: transparent !important; isolation: isolate; }
${at} [${PLAIN}] { background: transparent !important; backdrop-filter: none !important; box-shadow: none !important; border-color: transparent !important; }
${at} [${PLAIN}]::before, ${at} [${PLAIN}]::after { background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
[${ASIDE}]:not(#scs):not(#scs):not(#scs) { visibility: hidden !important; }
[${EDGE}="line"]:not(#scs):not(#scs) { visibility: hidden !important; } [${EDGE}="border"]:not(#scs):not(#scs) { border-bottom-color: transparent !important; border-top-color: transparent !important; }
${at}::after { content: none !important; }
${at}::before { ${pill} left: var(--scs-al) !important; width: var(--scs-aw) !important; }
${at}[${FOOT}="2"]::after { ${pill} left: var(--scs-bl) !important; width: var(--scs-bw) !important; }
${at} [${HINTS}] { box-sizing: border-box !important; padding-inline: ${u(INWARD)} !important; translate: 0 ${u(-RAISE)}; }
${at} [${HINTS}] > * { order: 1; }
${[...Object.values(PLACE), 7].map((n) => `${at} [${NTH}="${n}"] { order: ${n} !important; }`).join(' ')}
${at} [${NTH}], ${at} [${NTH}] * { text-transform: none !important; letter-spacing: 0 !important; font-size: ${u(13.5)} !important; font-weight: 500 !important; }
${at} [${DROP}] { display: none !important; }
${(Object.keys(LINES) as Drawn[]).map((k) => `${at} img[${KEY}="${k}"] { content: ${ring(LINES[k])}; transform: none !important; }`).join('\n')}
${at} img[${KEY}="${STEAM}"] { content: ${logo}; transform: none !important; }
${at} [${KEY}="${DECK}"] { width: ${u(46.75)} !important; height: ${u(22)} !important; max-width: none !important; flex: none !important; transform: none !important; }
${at} img[${KEY}="${DECK}"] { content: ${word}; } ${at} svg[${KEY}="${DECK}"] { background: ${word} center / contain no-repeat; } ${at} svg[${KEY}="${DECK}"] > * { display: none; }
${at} svg[${KEY}="${STEAM}"] { width: ${u(22)} !important; height: ${u(22)} !important; background: ${logo} center / contain no-repeat; } ${at} svg[${KEY}="${STEAM}"] > * { display: none; }
${at} [${KEY}="${KEYS}"], ${at} [${KEY}="${KEYS}"] * { background: transparent !important; border: 0 !important; box-shadow: none !important; color: #fff !important; }
${at} [${KEY}="${KEYS}"] [${CAP}] { display: grid !important; place-items: center; box-sizing: border-box !important; height: ${u(21)} !important; min-width: ${u(21)} !important; padding: 0 ${u(6)} !important; border-radius: calc(${u(6)} * var(--scs-k, 1)) !important; box-shadow: inset 0 0 0 ${u(1.35)} rgba(255,255,255,.8) !important; font-size: ${u(11.5)} !important; font-weight: 600 !important; line-height: 1 !important; }
${at} { text-shadow: 0 1px 5px rgba(0,0,0,.7); } ${at} svg { filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }`;
}
