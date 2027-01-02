import { select } from './tabs';
import { ambient } from './ambient';
import { every, later, observe } from './guard';
import { classesOf } from './classes';
import { opaque } from './flatten';
import { getSettings, notify } from './settings';
import { currentPath } from './steam';

/** Steam's Settings: its rows as cards in the background colour's own shades, and nothing see-through while it is open. */
const CARD = 'data-scs-card';
const PAGE = 'data-scs-settings';
const LIST = 'data-scs-setlist'; // the list of pages at the side: "card", or "clear" for what lies behind it
const TONE = 'data-scs-tone'; // the large surfaces: all in the page's own colour, or without one
const NOTOP = 'data-scs-notop'; // Steam's top line is out of the way
const FLOAT = 'data-scs-setfloat'; // that card floats, clear of the edges and of the button hints
const ROW = 'data-scs-setrow'; // a page in that list; "on" is the one that is open
const FLOATS = ['--scs-setmove', '--scs-setsize', '--scs-setclip', '--scs-setfoot', '--scs-setend'];
const SEP = 'data-scs-sep'; // lines between the pages in that list
const PAD = 'data-scs-pad'; // on the pages of a controller's layout: a "key" to choose, a "line" of the overview, the sign that is "lit", or a "drawing" of a controller
/** Steam's drawings of controllers: most are dark shapes with faint lines. Its own newer ones are white lines already, and two are pictures in colour. */
const DRAWN = /\/controller\/(cropped_)?controller_config_controller(_(?!triton|steam_frame|ps3|touch)\w+)?\.(png|svg)/;
const ADDRESS = 'data-scs-address'; // the line with the address in Steam's store
const WEB = 'data-scs-web'; // the box Steam keeps free for its store, which is a window of its own on top of it
/** Set while Settings opens from the button on Home. */
export const REVEAL = 'data-scs-reveal';

/** Settings, a game's Properties and the layout of its controller: Steam builds them with the same list at the side. */
const known = (at: string) => at.startsWith('/settings') || /^\/app\/\d+\/properties|\/controllerconfigurator(\/|$)/.test(at);
/** Decky and plugins such as CSS Loader take that same list for their own pages, under any address. */
const borrowed = (at: string, doc: Document) => !/^\/(library|steamweb|externalweb|search|media|scarlett|app)(\/|$)|^\/?$/.test(at) && !!doc.querySelector('.PageListColumn [role="tablist"]')?.getClientRects().length;
const listed = (at: string, doc: Document) => known(at) || borrowed(at, doc);

/** A page in that list: with a sign, a tab, or, in the settings of one part of a controller, only words. */
const ENTRY = '[role="tab"], .Focusable[role="link"]:not(button, .DialogButton)';

const opened = new Set<Document>(); // where Settings, or a game's Properties, is open
export const settingsOpen = () => opened.size > 0;

export function watchSettingsPage(doc: Document): () => void {
  const win = doc.defaultView as any;
  let open = false; // Settings itself, or a game's Properties
  let styled = false; // that, or another page made of the same rows
  const land = (card: HTMLElement) => { card.removeAttribute(FLOAT); FLOATS.forEach((v) => card.style.removeProperty(v)); };
  /**
   * The list as a card that floats. Its place follows from Steam's box and the button hints alone, never from the rows that happen
   * to be in sight, so it stands still while you move through it. Steam's box keeps its size: it is moved, scaled and clipped.
   */
  const float = (card: HTMLElement, h: number) => {
    const u = h / 720, edge = 24 * u, wide = card.offsetWidth, high = card.offsetHeight;
    const s = win.getComputedStyle(card);
    // Where the layout puts it, not where it is drawn: Steam slides the whole page in, and the card itself is moved from here.
    let left = 0, top = 0;
    for (let x: HTMLElement | null = card; x; x = x.offsetParent as HTMLElement | null) { left += x.offsetLeft; top += x.offsetTop; }
    if (Math.abs(left) > 4 * u || Math.abs(top) > 42 * u || wide < 100 || high < h * 0.85) return land(card); // built in another way: left as it is
    const foot = Array.from(doc.querySelectorAll(`:is(#Footer, ${classesOf('bars')?.('Footer') ?? '#Footer'})`)).map((x) => x.getBoundingClientRect()).find((x) => x.height > 4 && x.bottom > h * 0.95);
    const end = Math.min(h - edge, (foot?.top ?? h) - 8 * u);
    // All of the part that scrolls stays in sight, or a selected row could end up behind the edge.
    const inner = Array.from(card.querySelectorAll<HTMLElement>('div')).find((x) => x.offsetHeight > h * 0.3 && /auto|scroll/.test(win.getComputedStyle(x).overflowY));
    const least = inner ? Math.min(high, high - (parseFloat(s.paddingBottom) || 0)) : high;
    const size = Math.min((wide - edge) / wide, (end - edge) / least);
    const at = Math.max(edge, Math.min(60 * u, end - least * size));
    const to = Math.min(high, (end - at) / size);
    const n = (x: number) => String(Math.round(x * 1000) / 1000);
    const values = [`${n(edge - left)}px ${n(at - top)}px`, n(size), `inset(0px 0px ${n(high - to)}px 0px round var(--scs-corner))`, `${n(high - to)}px`, `${n(at + to * size)}px`];
    FLOATS.forEach((v, i) => { if (card.style.getPropertyValue(v) !== values[i]) card.style.setProperty(v, values[i]); });
    const kind = card.querySelector('[role="tab"], svg') ? '' : 'words';
    if (card.getAttribute(FLOAT) !== kind) card.setAttribute(FLOAT, kind);
  };
  /** The pages in the list. The open one is the only one with a class of its own; failing that, the address tells. */
  const pages = (card: Element, h: number) => {
    const rows = Array.from(card.querySelectorAll('.Focusable, [role="tab"]')).filter((x) => (x.querySelector('svg') || x.matches(ENTRY)) && !x.querySelector('.Focusable, [role="tab"]') && x.getBoundingClientRect().height < h * 0.13);
    const names = (x: Element) => Array.from(x.classList).filter((c) => !/^gpfocus/.test(c));
    const often = new Map<string, number>();
    rows.forEach((x) => names(x).forEach((c) => often.set(c, (often.get(c) ?? 0) + 1)));
    const own = rows.filter((x) => names(x).some((c) => often.get(c) === 1));
    const on = rows.length > 2 && own.length === 1 ? own[0] : rows.find((x) => x.id.endsWith(currentPath(doc)));
    rows.forEach((x) => { const v = x === on ? 'on' : ''; if (x.getAttribute(ROW) !== v) x.setAttribute(ROW, v); });
  };
  let watched: Element | null = null;
  const turned = observe(win, 'settings', () => { if (open && watched?.isConnected) pages(watched, win.innerHeight); });
  /** Steam puts the list of pages on a rounded card, and that on a darker, square column. One surface is enough. */
  const side = (w: number, h: number) => {
    const filled = (el: Element) => { const s = win.getComputedStyle(el); return !s.backgroundImage.includes('url(') && (opaque(s.backgroundColor) || s.backgroundImage.includes('gradient')); };
    const columns = Array.from(doc.body.querySelectorAll('div')).filter((el) => {
      if (el.closest('#header, #Footer, [data-scs-dialog], [data-scs-menu], [data-scs-quick], .scs-home, .scs-layer')) return false;
      const b = el.getBoundingClientRect();
      return b.left < w * 0.12 && b.width > w * 0.12 && b.width < w * 0.45 && b.height > h * 0.45 && (el.querySelectorAll('svg').length >= 4 || el.querySelectorAll(ENTRY).length >= 2) && (el.hasAttribute(LIST) || filled(el) || (el.querySelectorAll('.Focusable[role="link"]').length >= 2 && el.parentElement!.getBoundingClientRect().width > w * 0.9));
    });
    if (!columns.length) return;
    const card = columns[columns.length - 1]; // the innermost
    doc.querySelectorAll(`[${LIST}]`).forEach((el) => { if (!columns.includes(el as HTMLDivElement)) el.removeAttribute(LIST); });
    card.querySelectorAll('div, hr').forEach((x) => { if (!x.firstElementChild && !x.textContent && !x.closest('svg')) { const b = x.getBoundingClientRect(); if (b.height > 0 && b.height <= 4 && b.width > w * 0.08) x.setAttribute(SEP, ''); } });
    columns.forEach((el) => { const v = el === card ? 'card' : el.contains(card) ? 'clear' : ''; if (v && el.getAttribute(LIST) !== v) el.setAttribute(LIST, v); });
    doc.querySelectorAll<HTMLElement>(`[${FLOAT}]`).forEach((el) => { if (el !== card) land(el); });
    float(card, h);
    pages(card, h);
    if (watched !== card) { watched = card; turned.disconnect(); turned.observe(card, { subtree: true, attributes: true, attributeFilter: ['class'] }); }
  };
  /**
   * One tone for the whole page. Steam builds it from several large surfaces in different shades, some of them over an even darker one,
   * so none of them is taken away: they all get the same colour. Fades and veils, which let things through, lose theirs.
   */
  const even = (w: number, h: number) => {
    const fill = (el: Element, part?: string) => {
      const s = win.getComputedStyle(el, part);
      if (part && s.content === 'none') return 0;
      if (s.backgroundImage.includes('url(')) return -1; // a picture
      if (s.backgroundImage !== 'none') return 0.5;
      const n = (s.backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      return n.length < 3 ? 0 : n[3] ?? 1;
    };
    Array.from(doc.body.querySelectorAll('div, section, main')).slice(0, 2500).forEach((el) => {
      if (el.hasAttribute(TONE) || el.hasAttribute(CARD) || el.getAttribute(LIST) === 'card' || el.closest(`#header, #Footer, .ModalOverlayContent, .BasicUIContextMenu, button, .DialogButton, [data-scs-dialog], [data-scs-menu], [data-scs-quick], .scs-home, .scs-layer, .scs-curtain, [${CARD}], [${LIST}="card"]`)) return;
      const b = el.getBoundingClientRect();
      if (b.width < w * 0.12 || b.height < h * 0.3 && b.width < w * 0.9 || b.height < 20) return;
      const own = fill(el), more = Math.max(fill(el, '::before'), fill(el, '::after'));
      if (own < 0 || more < 0) return;
      const lines = win.getComputedStyle(el), line = b.height > h * 0.3 && [lines.borderLeftWidth, lines.borderRightWidth, lines.borderTopWidth].some((x: string) => parseFloat(x) > 0);
      const holds = b.width > w * 0.9 && b.height > h * 0.6 && !!el.querySelector(`[${LIST}="card"]`);
      if (own > 0.05 || more > 0.05 || line || holds) el.setAttribute(TONE, own > 0.6 || holds ? 'page' : 'none');
    });
  };
  /** Where you choose what a button does, and the overview of a layout: Steam's grey keys and its blue sign for the present choice. */
  const pad = () => {
    const at = currentPath(doc), keys = /\/controllerconfigurator\/choosebinding/.test(at);
    if (!keys && !/\/controllerconfigurator\/summary/.test(at)) return;
    doc.body.querySelectorAll<HTMLElement>('div:empty, img').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width < win.innerWidth * 0.1 || b.height < 60) return;
      const is = DRAWN.test((el as HTMLImageElement).src ?? win.getComputedStyle(el).backgroundImage), has = el.getAttribute(PAD) === 'drawing'; // another controller, another drawing
      if (is !== has) { if (is) el.setAttribute(PAD, 'drawing'); else el.removeAttribute(PAD); }
    });
    const away = '#header, #Footer, [data-scs-dialog], [data-scs-menu], [data-scs-quick], .scs-layer, .ModalOverlayContent';
    doc.body.querySelectorAll(`.Focusable:not([${PAD}])`).forEach((el) => {
      if (el.matches('[role="tab"], button, .DialogButton') || el.querySelector('.Focusable') || el.closest(away)) return;
      if (!keys) { if (el.matches('[role="link"]')) el.setAttribute(PAD, 'line'); return; }
      const s = win.getComputedStyle(el);
      if (opaque(s.backgroundColor) || (el.matches('.gpfocus[role="button"]') && s.backgroundImage.includes('gradient'))) el.setAttribute(PAD, 'key');
    });
    if (keys) doc.body.querySelectorAll(`svg:not([${PAD}])`).forEach((el) => {
      if (el.closest(away)) return;
      const [r = 0, g = 0, b = 0] = (win.getComputedStyle(el).color.match(/[\d.]+/g) ?? []).map(Number);
      if (b > 220 && r < 90 && g > 110 && g < 190) el.setAttribute(PAD, 'lit');
    });
  };
  const look = () => {
    if (!styled) return;
    if (open) pad();
    const field = classesOf('dialog')?.('Field') ?? '.scs-none';
    const { innerWidth: w, innerHeight: h } = win;
    if (open) { side(w, h); even(w, h); }
    const least = open ? 0.3 : 0.2;
    Array.from(doc.body.querySelectorAll(`div, section, ${field}`)).slice(0, 2500).forEach((el) => {
      if (el.hasAttribute(CARD) || el.classList.contains('gpfocus') || el.closest('#header, #Footer, button, .DialogButton, [data-scs-dialog], [data-scs-menu], [data-scs-quick], .scs-home')) return;
      if (el.parentElement?.closest(`[${CARD}]`)) return;
      const box = el.getBoundingClientRect();
      if (box.width < w * least || box.width > w * 0.9 || box.height < 28 || box.height > h * 0.45) return;
      const s = win.getComputedStyle(el);
      if (s.backgroundImage.includes('url(') || !(opaque(s.backgroundColor) || s.backgroundImage.includes('gradient'))) return;
      const [r = 0, g = 0, b = 0] = (s.backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      // Rows, and Steam's dark blues and greys; a banner or picture in another colour is left as it is.
      if (el.matches(field) || (b >= r && b >= g && b < (r < 110 ? 200 : 130)) || s.backgroundImage.includes('gradient')) el.setAttribute(CARD, '');
    });
  };
  const unmark = () => {
    turned.disconnect(); watched = null;
    doc.querySelectorAll<HTMLElement>(`[${FLOAT}]`).forEach(land);
    doc.querySelectorAll(`[${CARD}], [${LIST}], [${TONE}], [${SEP}], [${ROW}], [${PAD}]`).forEach((el) => [CARD, LIST, TONE, SEP, ROW, PAD].forEach((a) => el.removeAttribute(a)));
  };
  let timer = 0;
  const soon = () => { if (!timer) timer = later(win, 'settings', () => { timer = 0; look(); }, 60); };
  let ran = 0;
  const observer = observe(win, 'settings', () => {
    // Built anew: in its place before it is drawn for the first time.
    if (Date.now() - ran > 12 && listed(currentPath(doc), doc) && !doc.querySelector(`[${LIST}="card"]`)) { if (!open) path(); else side(win.innerWidth, win.innerHeight); ran = Date.now(); }
    soon();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  win.addEventListener('resize', soon);
  /** In the store Steam also writes the address at the top. It goes too, but only for Steam's own sites: elsewhere it matters where you are. */
  const address = () => {
    const old = doc.querySelector(`[${ADDRESS}]`), h = win.innerHeight;
    let row: Element | null = null;
    if (getSettings().hideTop) {
      const line = Array.from(doc.body.querySelectorAll('div, span, input')).find((x) => {
        return !x.firstElementChild && /^\s*(https:\/\/)?(store\.steampowered|steamcommunity|help\.steampowered)\.com(\/|\s*$)/.test((x as HTMLInputElement).value ?? x.textContent ?? '') && !x.closest('.scs-layer, #header') && x.getBoundingClientRect().top < h * 0.1 && x.getClientRects().length > 0;
      });
      for (let x: Element | null = line ?? null; x && x !== doc.body; x = x.parentElement) {
        const b = x.getBoundingClientRect();
        // Boxes without a height of their own can hold the whole page.
        if (b.height < 8 || b.bottom > h * 0.13 || x.querySelector('iframe, webview, #header') || Array.from(x.querySelectorAll('*')).some((y) => y.getBoundingClientRect().bottom > h * 0.13)) break;
        row = x;
      }
    }
    if (old && old !== row) old.removeAttribute(ADDRESS);
    row?.setAttribute(ADDRESS, '');
  };
  /**
   * The store starts below Steam's top line. Without that line it gets its room too, but only on Steam's own sites: elsewhere it matters where you are.
   * Steam takes the box away with the page, so nothing of this stays behind.
   */
  const web = () => {
    const old = doc.querySelector(`[${WEB}]`);
    const top = doc.querySelector(`:is(#header, ${classesOf('bars')?.('Header') ?? '#header'})`);
    const own = getSettings().hideTop && /^\/steamweb/.test(currentPath(doc)) && /^\s*(https:\/\/)?(store\.steampowered|steamcommunity|help\.steampowered)\.com(\/|\s*$)/.test(top?.querySelector('div')?.textContent ?? '');
    if (!own) return old?.removeAttribute(WEB);
    if (old) return;
    Array.from(doc.querySelectorAll<HTMLElement>('#Main div:empty')).find((x) => {
      const b = x.getBoundingClientRect();
      return b.width > win.innerWidth * 0.98 && b.height > win.innerHeight * 0.7 && b.top > 4 && b.top < win.innerHeight * 0.13 && win.getComputedStyle(x).position === 'absolute';
    })?.setAttribute(WEB, '');
  };
  const arrives = new win.MutationObserver(() => { if (/^\/steamweb/.test(currentPath(doc)) && !doc.querySelector(`[${WEB}]`)) web(); });
  arrives.observe(doc.body, { childList: true, subtree: true });
  /**
   * Up from the top of a page led into Steam's line, which came back for it. The selection stays on the page instead.
   * On web pages and in Steam's search that line is needed: for the address, and for the field.
   */
  let on: Element | null = null, up = 0;
  const pressed = (e: any) => { up = e.detail?.button === 9 ? Date.now() : 0; };
  const moved = (e: any) => {
    const to = e.target as Element, top = to.closest?.(`:is(#header, ${classesOf('bars')?.('Header') ?? '#header'})`);
    if (!top) { on = to; return; }
    if (!getSettings().hideTop || Date.now() - up > 400 || !on?.isConnected || /^\/(steamweb|externalweb|search)/.test(currentPath(doc))) return;
    const back = on;
    win.queueMicrotask(() => select(back));
  };
  doc.addEventListener('vgp_ondirection', pressed, true); doc.addEventListener('vgp_onfocus', moved, true);
  let leaves = 0;
  const bare = () => { [PAGE, REVEAL].forEach((a) => doc.documentElement.removeAttribute(a)); unmark(); };
  let seen = { at: '', rows: false, until: 0 };
  const path = () => {
    const at = currentPath(doc), before = open;
    open = listed(at, doc);
    if (open) opened.add(doc); else opened.delete(doc);
    // Your profile and other pages of Steam's that are made of the same rows, under whatever name.
    // The profile is known by its address: after a cold start Steam may take long to bring it.
    if (at !== seen.at) seen = { at, rows: /^\/account\/?$/.test(at), until: Date.now() + 15000 };
    if (!seen.rows && Date.now() < seen.until && getSettings().liquid && !/^\/(library|media|steamweb|search|settings|scarlett|app|routes)|^\/?$/.test(at)) {
      const field = classesOf('dialog')?.('Field');
      if (field) seen.rows = Array.from(doc.body.querySelectorAll(field)).filter((x) => !x.closest('[data-scs-dialog], [data-scs-menu], [data-scs-quick], .scs-layer') && x.getBoundingClientRect().width > win.innerWidth * 0.4).length >= 3;
    }
    const now = open || seen.rows;
    doc.documentElement.toggleAttribute(NOTOP, getSettings().hideTop); // everywhere: the Scarlett bar has all of it
    address();
    web();
    if (now === styled && open === before) return;
    styled = now;
    win.clearTimeout(leaves);
    if (now) doc.documentElement.toggleAttribute(PAGE, true);
    // The page that was left still fades away (pageFade.ts): without its look Steam's blue would show for a moment.
    else leaves = later(win, 'settings', bare, 260);
    // From Settings straight to your profile: what was marked belongs to a page that is gone, and the profile has a light of its own.
    if (now && before && !open) unmark();
    if (now) look();
    if (open !== before && getSettings().glass) notify();
  };
  const watch = every(window, 'settings', path, 250);
  path();
  return () => {
    clearInterval(watch);
    observer.disconnect(); arrives.disconnect();
    doc.removeEventListener('vgp_ondirection', pressed, true); doc.removeEventListener('vgp_onfocus', moved, true);
    doc.querySelector(`[${WEB}]`)?.removeAttribute(WEB);
    win.clearTimeout(timer); win.clearTimeout(leaves);
    win.removeEventListener('resize', soon);
    open = styled = false; opened.delete(doc);
    doc.documentElement.removeAttribute(NOTOP);
    doc.querySelector(`[${ADDRESS}]`)?.removeAttribute(ADDRESS);
    doc.documentElement.removeAttribute(PAGE);
    doc.documentElement.removeAttribute(REVEAL);
    unmark();
  };
}

export function settingsPageCss(header = '#header', footer = '#Footer'): string {
  const on = `[${PAGE}]:not(#scs)`;
  // Every large surface shows the same light, fixed to the screen, so where one ends and the next begins can't be seen.
  const page = getSettings().liquid ? ambient('fixed') : 'rgb(var(--scs-page, 28 28 28))';
  return `
[${NOTOP}]:not(#scs):not(#scs) ${header}:not(#scs):not(:has(.gpfocus)) { opacity: 0 !important; pointer-events: none !important; }
/* Up to Steam's line, and it has its room again. A video over the whole screen is left alone. */
[${NOTOP}] ${header}:not(:has(.gpfocus)) ~ * [${WEB}]:not(#scs):not([style*="fixed"]) { top: calc(-1 * var(--basicui-header-height, 40px)) !important; height: auto !important; bottom: 0 !important; }
body:has([${WEB}]) :is(#Footer, ${footer}):not(#scs):not(#scs):not(#scs) { background: rgb(31 42 53) !important; }
/* The store would cut off the top of the pills: here they are a little lower, and stand in the middle of the strip with their buttons. */
body:has([${WEB}]) :is(#Footer, ${footer}):not(#scs):not(#scs):not(#scs):not(#scs)::before, body:has([${WEB}]) :is(#Footer, ${footer}):not(#scs):not(#scs):not(#scs):not(#scs)::after { top: 10% !important; height: 80% !important; box-sizing: border-box !important; background: rgba(255,255,255,.1) !important; }
body:has([${WEB}]) :is(#Footer, ${footer}) [data-scs-hints]:not(#scs):not(#scs):not(#scs):not(#scs) { translate: none !important; }
[${ADDRESS}]:not(#scs):not(#scs):not(:has(.gpfocus)):not(.gpfocus) { opacity: 0 !important; pointer-events: none !important; }
${on} :is(#Footer, ${footer}):not(#scs):not(#scs) { background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
[${PAGE}] body { background: ${page} !important; }
${on} [${TONE}="page"]:not(#scs) { background: ${page} !important; border-color: transparent !important; box-shadow: none !important; }
/* Only the outermost one paints it: Steam moves the inner ones on a layer of their own, where the same light would sit elsewhere. */
${getSettings().liquid ? `${on} [${TONE}="page"] [${TONE}="page"]:not(#scs) { background: transparent !important; }` : ''}
${on} [${TONE}="none"]:not(#scs) { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
${on} [${TONE}]:not(#scs)::before, ${on} [${TONE}]:not(#scs)::after { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
${on} [${CARD}]:not(#scs) { background: rgb(var(--scs-raised, 40 40 40)) !important; border-radius: calc(10px * var(--scs-k, 1)) !important; box-shadow: none; }
${on} [${CARD}]:is(.gpfocus, .gpfocuswithin):not(#scs) { background: rgb(var(--scs-focused, 58 58 58)) !important; }
${on} [${CARD}].gpfocus:not(#scs) { box-shadow: inset 0 0 0 2px var(--scs-accent) !important; }
${on} [${LIST}="clear"]:not(#scs):not(#scs) { background: ${page} !important; border-color: transparent !important; box-shadow: none !important; }
${on} [${LIST}="clear"]:not(#scs):not(#scs)::before, ${on} [${LIST}="clear"]:not(#scs):not(#scs)::after { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
${on} [${LIST}="card"]:not(#scs):not(#scs) { background: rgb(var(--scs-raised, 40 40 40)) !important; border-radius: var(--scs-corner) !important; border-color: transparent !important; box-shadow: none !important; }
${on} [${FLOAT}]:not(#scs):not(#scs):not(#scs):not(#scs) { background: transparent !important; box-shadow: none !important; isolation: isolate; transform-origin: 0 0 !important; translate: var(--scs-setmove) !important; scale: var(--scs-setsize) !important; clip-path: var(--scs-setclip) !important; }
${on} [${FLOAT}]:not(#scs):not(#scs):not(#scs):not(#scs)::before { content: "" !important; display: block !important; position: absolute !important; inset: 0 0 var(--scs-setfoot) 0 !important; width: auto !important; height: auto !important; margin: 0 !important; z-index: -1 !important; pointer-events: none !important; opacity: 1 !important; border: 0 !important; border-radius: var(--scs-corner) !important; background: ${getSettings().liquid ? 'var(--scs-soft)' : 'rgb(var(--scs-raised, 40 40 40))'} !important; box-shadow: ${getSettings().liquid ? 'var(--scs-soft-rim)' : 'none'} !important; }
/* Steam leaves room above the first page for its top line, which isn't there: as much as below the last one is enough. */
${on} [${FLOAT}] > div:not(#scs) { background: transparent !important; scrollbar-width: none !important; padding-top: 16px !important; -webkit-mask: linear-gradient(transparent 2px, #000 18px, #000 calc(100% - 26px), transparent calc(100% - 4px)) !important; }
/* Only words, under a heading: that stands still and isn't faded, and Steam's larger open page would reach past the edge. */
${on} [${FLOAT}="words"] > div:first-child:not(#scs):not(#scs) { padding-top: 0 !important; -webkit-mask: none !important; }
${on} [${FLOAT}="words"] [${ROW}]:not(#scs):not(#scs) { transform: none !important; scale: none !important; }
${on} [${ROW}]:not(#scs):not(#scs) { background: transparent !important; color: #fff !important; border-radius: calc(10px * var(--scs-k, 1)) !important; clip-path: inset(1px 10px round calc(10px * var(--scs-k, 1))) !important; box-shadow: none !important; animation: none !important; }
${on} [${ROW}]:not(#scs):not(#scs)::before, ${on} [${ROW}]:not(#scs):not(#scs)::after { background: transparent !important; box-shadow: none !important; animation: none !important; }
${on} [${ROW}]:not(#scs):not(#scs) :is(div, span, svg) { color: inherit !important; opacity: 1 !important; }
${on} [${ROW}="on"]:not(#scs):not(#scs) { background: rgba(255,255,255,.14) !important; }
${on} [${ROW}].gpfocus:not(#scs):not(#scs):not(#scs) { background: var(--scs-select) !important; color: var(--scs-on-select) !important; }
${getSettings().liquid ? `${on} [${ROW}].gpfocus:not(#scs):not(#scs):not(#scs) { position: relative; }
${on} [${ROW}].gpfocus:not(#scs):not(#scs):not(#scs)::after { content: "" !important; display: block !important; position: absolute !important; inset: 1px 10px 1px 8px !important; width: auto !important; height: auto !important; margin: 0 !important; opacity: 1 !important; transform: none !important; pointer-events: none; border-radius: calc(10px * var(--scs-k, 1)) !important; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.75) !important; }` : ''}
${on} .DialogButton:not(#scs) { border-radius: calc(8px * var(--scs-k, 1)) !important; }
${on} .DialogButton:not(.gpfocus):not(#scs) { background: rgba(255,255,255,.12) !important; color: #fff !important; }
${getSettings().liquid ? `${on} [${CARD}]:not(#scs):not(#scs) { background: transparent !important; box-shadow: none !important; border-radius: calc(16px * var(--scs-k, 1)) !important; border-color: transparent !important; }
${on} [${CARD}]:is(.gpfocus, .gpfocuswithin):not(#scs):not(#scs) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; }
${on} [${CARD}]:not(#scs)::before, ${on} [${CARD}]:not(#scs)::after { border-color: transparent !important; box-shadow: none !important; }
${on} [${LIST}="card"]:not(#scs):not(#scs):not(#scs) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; }
${on} [${PAD}="key"]:not(#scs):not(#scs) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border-color: transparent !important; border-radius: calc(12px * var(--scs-k, 1)) !important; }
${on} [${PAD}="line"]:not(#scs):not(#scs) { border-radius: calc(10px * var(--scs-k, 1)) !important; }
${on} [${PAD}]:is(.gpfocus):not(#scs):not(#scs):not(#scs) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; color: #fff !important; outline: none !important; animation: none !important; }
${on} [${PAD}="lit"]:not(#scs):not(#scs) { color: #fff !important; filter: drop-shadow(0 0 6px rgba(255,255,255,.55)); }
${on} [${PAD}="drawing"]:not(#scs):not(#scs) { filter: brightness(2.1) contrast(1.15); mix-blend-mode: screen; }
/* The button below Steam's introductions stands on a row of its own. */
${on} .FullModalOverlay :not([data-scs-dialog]) > ${classesOf('dialog')?.('Field') ?? '.scs-none'}:not(#scs):not(#scs) { background: transparent !important; box-shadow: none !important; }
${on} [${SEP}]:not(#scs) { visibility: hidden !important; }
${on} :is(.DialogButton, button.DialogButton):not(#scs):not(#scs) { border-radius: calc(12px * var(--scs-k, 1)) !important; border-color: transparent !important; }
${on} .DialogButton:not(.gpfocus):not(#scs):not(#scs) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; }
/* What Steam kept from its desktop windows, such as on the page of notifications: a few choices side by side, and lists that open. */
${on} [role="radiogroup"] > [role="radio"]:not(#scs):not(#scs), ${on} [role="combobox"]:not(#scs):not(#scs) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border-color: transparent !important; border-radius: calc(12px * var(--scs-k, 1)) !important; color: #fff !important; text-shadow: none !important; overflow: hidden; }
${on} [role="radiogroup"] > [role="radio"]:not(#scs):not(#scs)::before, ${on} [role="radiogroup"] > [role="radio"]:not(#scs):not(#scs)::after { background: none !important; box-shadow: none !important; }
${on} [role="radiogroup"] > [role="radio"][aria-checked="true"]:not(#scs):not(#scs) { background: rgba(255,255,255,.92) !important; color: #15171f !important; }
${on} :is([role="radiogroup"] > [role="radio"], [role="combobox"]):is(.gpfocus, .gpfocuswithin):not(#scs):not(#scs):not(#scs) { box-shadow: var(--scs-select-rim), 0 0 0 2px #fff !important; }
${on} [role="listbox"]:not(#scs):not(#scs) { box-sizing: border-box; padding: 6px !important; background: var(--scs-sheen,) rgb(var(--scs-page, 28 28 28) / .86) !important; backdrop-filter: var(--scs-blur); border: 0 !important; border-radius: calc(18px * var(--scs-k, 1)) !important; box-shadow: var(--scs-rim) !important; }
${on} [role="listbox"] [role="option"]:not(#scs):not(#scs) { background: transparent !important; border-radius: calc(12px * var(--scs-k, 1)) !important; color: #fff !important; }
${on} [role="listbox"] [role="option"]:not(#scs):not(#scs) span { color: #fff !important; }
${on} [role="listbox"] [role="option"]:is([data-focused="true"], .gpfocus):not(#scs):not(#scs) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; }
${on} [role="listbox"] [role="checkbox"]:not(#scs):not(#scs), ${on} [role="listbox"] [role="checkbox"]:not(#scs):not(#scs) > div { background: transparent !important; border: 0 !important; border-radius: calc(6px * var(--scs-k, 1)) !important; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.6) !important; }
${on} [role="listbox"] [role="checkbox"][aria-checked="true"]:not(#scs):not(#scs) { background: #fff !important; } ${on} [role="listbox"] [role="checkbox"][aria-checked="true"]:not(#scs):not(#scs) * { color: #15171f !important; }` : ''}
`;
}
