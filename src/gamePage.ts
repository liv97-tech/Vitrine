import { barClearCss } from './barClear';
import { every, later, observe } from './guard';
import { opaque } from './flatten';
import { getSettings } from './settings';
import { currentPath, gameById } from './steam';
import { featsOf } from './hubData';
import { sideFor } from './heroSpot';
import { dressTabs, forgetTabs, gameTabsCss, TABMARKS } from './gameTabs';

/*
 * Steam's page of a game, in glass: its artwork, blurred, lies behind the whole page instead of plain colour, the big picture fades into
 * it, and the line with Install or Play becomes a floating panel. Found by shape, since the names change with every Steam.
 */
const PAGE = 'data-scs-gamepage';
const HERO = 'data-scs-gamehero';
const FRAME = 'data-scs-gameframe'; // the box right around the artwork
const TOP = 'data-scs-gametop'; // the part of the page above the line with Play, as tall as the screen leaves
const LOGO = 'data-scs-gamelogo'; // the box the logo has its place in
const ROW = 'data-scs-gamerow'; // the line in it: Play, the round buttons
const FACTS = 'data-scs-gamefacts'; // last played and play time, or what a download says: above that line
const HOLD = 'data-scs-gamehold'; // Steam's boxes right around Play, with corners and a colour of their own
const STRIP = 'data-scs-gamestrip'; // the line with Activity, Your stuff and so on, which stays at the top while the page scrolls
const TABS = 'data-scs-gametabs'; // the box right around those words
const UPTOP = 'data-scs-gameuptop'; // "Scroll to top" at the bottom
const FACT = 'data-scs-gamefact'; // a name and its value, one after the other
const FEATS = 'data-scs-gamefeats'; // "7 of 54 achievements", ours
const BAR = 'data-scs-gamebar';
const FLAT = 'data-scs-gameflat';
const PRESS = 'data-scs-gamepress'; // "main" for Play or Install, "side" for the others
const STATE = 'data-scs-gamestate'; // the line about Steam Cloud, which Steam draws a rule through on both sides
const ALL = [PAGE, HERO, FRAME, TOP, LOGO, ROW, STRIP, TABS, UPTOP, FACTS, FACT, HOLD, FEATS, BAR, FLAT, PRESS, STATE, ...TABMARKS];
const BUTTON = 'button, .DialogButton, [role="button"]';
const NOT = '#header, #Footer, .scs-layer, .scs-home, [data-scs-dialog], [data-scs-menu], [data-scs-quick]';

export function watchGamePage(doc: Document): () => void {
  const win = doc.defaultView as any;
  const marked = new Set<Element>();
  const put = (el: Element, name: string, value = '') => { marked.add(el); if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
  const clear = () => { marked.forEach((el) => { ALL.forEach((a) => el.removeAttribute(a)); (el as HTMLElement).style.removeProperty('--scs-gameart'); (el as HTMLElement).style.removeProperty('--scs-gamerow'); (el as HTMLElement).style.removeProperty('--scs-gameside'); }); marked.clear(); forgetTabs(); };
  const on = () => /^\/library\/app\/\d+/.test(currentPath(doc)) && getSettings().gamePage;

  // Steam stops scrolling a little early, as the picture is taller now: the line with Play then peeks in at the top.
  let stood = { top: 0, since: 0 };
  const settle = (region: Element, h: number) => {
    const top = Math.round(region.getBoundingClientRect().top), now = Date.now();
    if (top !== stood.top) stood = { top, since: now };
    if (top < 2 || top > h * 0.75 || now - stood.since < 300 || !region.querySelector('.gpfocus')) return;
    for (let x = region.parentElement; x; x = x.parentElement) {
      if (x.scrollHeight < x.clientHeight + 4 || !/auto|scroll/.test(win.getComputedStyle(x).overflowY)) continue;
      if (x.scrollTop + x.clientHeight < x.scrollHeight - 2) x.scrollBy({ top, behavior: getSettings().animations ? 'smooth' : 'auto' });
      return;
    }
  };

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
    if (page.style.getPropertyValue('--scs-gameart') !== art) {
      page.style.setProperty('--scs-gameart', art);
      const on = page, set = (x: number | null) => { if (x !== null && on.style.getPropertyValue('--scs-gameart') === art) on.style.setProperty('--scs-gameside', `${Math.round(x * 100)}%`); }, side = sideFor(hero.currentSrc || hero.src);
      if (typeof side === 'number') set(side); else { on.style.removeProperty('--scs-gameside'); void side.then(set); }
    }
    // Only what has no place of its own yet gets one, or Steam's layout would come apart.
    const still = (x: Element) => x.getAttribute(PAGE) || x.getAttribute(BAR) || x.getAttribute(STRIP) || (win.getComputedStyle(x).position === 'static' ? 'still' : 'own');
    put(page, PAGE, still(page)); put(hero, HERO);
    // For games from elsewhere Steam puts one more box around the picture, with its blurred copies beside that.
    const first = hero.parentElement!, outer = first.parentElement, frame = outer && outer !== page && page.contains(outer) && outer.querySelector(':scope > canvas, :scope > img') ? outer : first, fb = frame.getBoundingClientRect(), hb = hero.getBoundingClientRect();
    doc.querySelectorAll(`[${FRAME}]`).forEach((x) => { if (x !== frame) x.removeAttribute(FRAME); });
    if (frame !== page && Math.abs(fb.width - hb.width) < 4 && Math.abs(fb.top - hb.top) < 4 && !frame.querySelector(BUTTON)) put(frame, FRAME);

    // The words below the picture first: buttons under them are never Play.
    let region: Element | null = null;
    page.querySelectorAll('[role="tablist"]').forEach((list) => {
      const tabs = Array.from(list.querySelectorAll('[role="tab"]')), b = list.getBoundingClientRect();
      if (tabs.length < 2 || (b.width < w * 0.3 && !list.closest(`[${STRIP}]`)) || b.height > h * 0.14 || b.height < 10) return;
      let strip: Element = list, near: Element = tabs[0].parentElement!;
      while (strip.parentElement && strip.parentElement !== page && strip.parentElement.getBoundingClientRect().height < h * 0.14) strip = strip.parentElement;
      while (near !== list && !tabs.every((x) => near.contains(x))) near = near.parentElement!;
      if (strip === list || near === list || strip.getBoundingClientRect().width < w * 0.8) return;
      put(strip, STRIP, still(strip)); put(near, TABS);
      region = strip.parentElement === page ? null : strip.parentElement;
    });
    // The line with the large button in it.
    const big = Array.from(page.querySelectorAll(BUTTON)).find((x) => { const b = x.getBoundingClientRect(); return !region?.contains(x) && b.width > w * 0.08 && b.width < w * 0.35 && b.height > h * 0.03 && b.height < h * 0.12 && b.top - hb.top > h * 0.08; });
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
      // The line itself: the nearest box that holds the large button and the others. What has no button in it tells something.
      let row: Element | null = big!.parentElement;
      while (row && row !== bar && !(row.childElementCount > 1 && row.getBoundingClientRect().width > w * 0.8)) row = row.parentElement;
      if (row && row.contains(big!) && row.childElementCount > 1) {
        put(row, ROW);
        for (let x = big!.parentElement; x && x !== row; x = x.parentElement) put(x, HOLD);
        const told = Array.from(row.children).filter((x) => !x.contains(big!) && !x.querySelector(BUTTON) && !x.matches(BUTTON) && x.textContent?.trim());
        row.querySelectorAll(`:scope > [${FACTS}]`).forEach((x) => { if (!told.includes(x)) x.removeAttribute(FACTS); });
        const id = Number(currentPath(doc).match(/\/app\/(\d+)/)?.[1]), game = id ? gameById(id) : null;
        told.slice(0, 1).forEach((x) => {
          put(x, FACTS);
          x.querySelectorAll('div').forEach((y) => { if (y.childElementCount === 2 && Array.from(y.children).every((z) => !z.childElementCount && z.textContent?.trim())) put(y, FACT); });
          if (game) featsOf(game).then((a) => { if (x.isConnected && Number(currentPath(doc).match(/\/app\/(\d+)/)?.[1]) === id) { if (a) put(x, FEATS, `${a.done} of ${a.total} achievements`); else x.removeAttribute(FEATS); } });
        });
      }
    }
    // Steam's own top part is less than half the screen; a theme (Clean Gameview) used to stretch it. Everything around the artwork that doesn't hold that line.
    let top: HTMLElement | null = null;
    if (bar) for (let x: HTMLElement | null = frame; x && x !== page && !x.contains(bar); x = x.parentElement) top = x;
    const high = bar ? `${(bar as HTMLElement).offsetHeight}px` : '';
    if (top && top !== frame) {
      if (page.style.getPropertyValue('--scs-gamerow') !== high) page.style.setProperty('--scs-gamerow', high);
      for (let x: HTMLElement | null = frame.parentElement; x && x !== top.parentElement; x = x.parentElement) put(x, TOP);
      const logo = Array.from(top.querySelectorAll('img')).find((x) => !frame.contains(x) && x.getBoundingClientRect().width > 20);
      for (let x = logo?.parentElement ?? null; x && x !== frame.parentElement; x = x.parentElement) if (x.parentElement === frame.parentElement) put(x, LOGO);
    }
    page.querySelectorAll('div').forEach((x) => {
      if (x.hasAttribute(STATE) || !x.childElementCount) return;
      const b = x.getBoundingClientRect();
      if (b.width < w * 0.88 || b.height < 10 || b.height > h * 0.08 || x === bar || bar?.contains(x)) return;
      const rule = (p: string) => { const s = win.getComputedStyle(x, p); return s.content !== 'none' && parseFloat(s.height) <= 3 && opaque(s.backgroundColor); };
      if (rule('::before') && rule('::after')) put(x, STATE);
    });
    page.querySelectorAll('div').forEach((x) => {
      if (x.childElementCount || !x.textContent?.trim() || x.hasAttribute(UPTOP)) return;
      const line = x.parentElement?.parentElement;
      if (!line || win.getComputedStyle(line).position !== 'fixed') return;
      const b = line.getBoundingClientRect();
      if (b.width > w * 0.9 && b.height < h * 0.1 && b.top > h * 0.85) put(x, UPTOP);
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
    if (region) { dressTabs(win, region, FLAT, put); settle(region, h); }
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
  const SIDE = 54, u = (n: number) => `calc(100vh / 720 * ${n})`; // as far from the edge as what stands on Home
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
${at(TOP)} { height: calc(100vh - var(--scs-gamerow, 80px) - 41px) !important; min-height: 0 !important; max-height: none !important; }
/* Like Home: the logo at the bottom left, one line that tells something, then Play and the round buttons. */
${at(FRAME)}::after { content: "" !important; position: absolute !important; inset: 0 !important; z-index: 1; pointer-events: none; height: 100vh !important; background: linear-gradient(72deg, rgb(var(--scs-page, 28 28 28) / .82), transparent 50%), linear-gradient(transparent 66%, rgb(var(--scs-page, 28 28 28) / .5)) !important; }
${at(FRAME)} > img, ${at(FRAME)} > div > img { object-position: var(--scs-gameside, 30%) 0 !important; }
${at(LOGO)} { top: auto !important; right: auto !important; left: ${u(SIDE)} !important; bottom: ${u(54)} !important; width: 34vw !important; height: 17vh !important; z-index: 2; }
${at(LOGO)} div { position: static !important; }
${at(LOGO)} img { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; margin: 0 !important; object-fit: contain !important; object-position: left bottom !important; filter: drop-shadow(0 6px 18px rgba(0,0,0,.55)); }
${at(BAR)} { isolation: isolate; background: transparent !important; padding-inline: ${u(SIDE)} !important; }
${at(BAR)}::before { content: none !important; }
${at(BAR)}::after { content: "More about this game" !important; display: block !important; position: absolute !important; inset: auto 0 ${u(-26)} !important; width: auto !important; height: auto !important; background: none !important; border: 0 !important; box-shadow: none !important; text-align: center; color: #fff; opacity: .75 !important; font-size: ${u(12.5)}; line-height: 1.2; text-shadow: 0 1px 6px rgba(0,0,0,.5); pointer-events: none; }
/* A V below it, going up and down for a while. */
${at(ROW)}::after { content: "" !important; display: block !important; position: absolute !important; left: 50% !important; bottom: ${u(-42)} !important; width: ${u(20)} !important; height: ${u(10)} !important; margin-left: ${u(-10)} !important; pointer-events: none; opacity: .85 !important; background: url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 10' fill='none' stroke='#fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M3 2l7 6 7-6'/></svg>")}") center / contain no-repeat !important; ${getSettings().animations ? 'animation: scs-more .8s cubic-bezier(.45,0,.55,1) 50 alternate !important;' : ''} }
@keyframes scs-more { from { transform: translateY(-15%); } to { transform: translateY(45%); } }
/* The words that change what is shown below: a glass pill that floats, LB and RB beside it. */
${at(STRIP)}[${STRIP}="still"] { position: relative; }
${at(STRIP)}, ${at(STRIP)} > * { background: transparent !important; backdrop-filter: none !important; box-shadow: none !important; border-color: transparent !important; }
${at(STRIP)}::before { content: "" !important; display: block !important; position: absolute !important; inset: 0 0 auto !important; width: auto !important; height: 150% !important; z-index: -1; pointer-events: none; opacity: 1 !important; border: 0 !important; background: linear-gradient(rgb(var(--scs-page, 28 28 28) / .6), rgb(var(--scs-page, 28 28 28) / .2)) !important; backdrop-filter: blur(14px) !important; -webkit-mask: linear-gradient(#000 45%, transparent) !important; mask: linear-gradient(#000 45%, transparent) !important; }
${at(STRIP)}::after { content: none !important; }
${getSettings().hideTop ? `${at(STRIP)} { padding-top: 0 !important; }` : ''}
${at(STRIP)} > div { justify-content: center !important; gap: ${u(10)}; padding-top: ${u(14)} !important; }
${at(STRIP)} [role="tablist"] { flex: none !important; width: max-content !important; }
${barClearCss(getSettings().barClear, at(TABS))}
${at(TABS)} { overflow: visible !important; align-self: center !important; height: ${u(38)} !important; min-height: 0 !important; display: flex !important; align-items: center !important; gap: ${u(2)}; padding: 0 ${u(3)} !important; box-sizing: border-box !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; background: var(--scs-sheen,) var(--scs-pill) !important; backdrop-filter: var(--scs-pill-blur) !important; box-shadow: var(--scs-pill-rim), 0 ${u(5)} ${u(18)} rgba(0,0,0,var(--scs-pill-shade)) !important; }
${at(TABS)} > :empty { display: none !important; }
${at(TABS)} [role="tab"] { height: ${u(32)} !important; box-sizing: border-box !important; padding-block: 0 !important; align-items: center !important; margin: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
${at(TABS)} [role="tab"]::after { content: none !important; }
${at(TABS)} [role="tab"][aria-selected="true"]:not(.gpfocus) { background: rgba(255,255,255,.16) !important; }
${barClearCss(getSettings().barClear, at(UPTOP))}
${at(UPTOP)} { translate: 0 ${u(-8)}; height: ${u(24)} !important; line-height: ${u(24)} !important; padding: 0 ${u(14)} !important; width: max-content !important; box-sizing: border-box !important; border: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; background: var(--scs-sheen,) var(--scs-pill) !important; backdrop-filter: var(--scs-pill-blur) !important; box-shadow: var(--scs-pill-rim) !important; color: #fff !important; font-size: ${u(12.5)} !important; font-weight: 500 !important; letter-spacing: 0 !important; text-transform: none !important; }
${at(ROW)} { justify-content: flex-start !important; align-items: center !important; }
${at(ROW)} > :empty { flex: none !important; width: 0 !important; margin: 0 !important; }
${at(HOLD)} { background: none !important; border: 0 !important; box-shadow: none !important; overflow: visible !important; border-radius: 0 !important; height: auto !important; }
${at(HOLD)}::before, ${at(HOLD)}::after { content: none !important; }
${at(FACTS)} { position: absolute !important; left: ${u(SIDE)} !important; right: auto !important; bottom: calc(100% - ${u(4)}) !important; width: max-content !important; max-width: 60vw; height: ${u(22)} !important; display: flex !important; align-items: center; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
${at(FACTS)} > *, ${at(FACTS)} > * > :first-child { position: static !important; flex: none !important; width: auto !important; height: auto !important; display: flex !important; align-items: center; gap: ${u(22)}; margin: 0 !important; padding: 0 !important; }
${at(FACTS)} > * > :first-child > * { margin: 0 !important; height: auto !important; }
${at(FACT)} { display: flex !important; flex-direction: row !important; align-items: baseline !important; gap: ${u(6)}; height: auto !important; }
${at(FACT)} > * { width: auto !important; height: auto !important; margin: 0 !important; padding: 0 !important; line-height: 1.3 !important; text-transform: none !important; letter-spacing: 0 !important; font-size: ${u(14)} !important; font-weight: 500 !important; color: #fff !important; white-space: nowrap; text-shadow: 0 1px 6px rgba(0,0,0,.5); }
${at(FACT)} > :first-child { opacity: .65; font-weight: 400 !important; }
${at(FACTS)}${`[${FEATS}]`}::after { content: attr(${FEATS}) !important; display: block !important; position: static !important; width: auto !important; height: auto !important; background: none !important; margin-left: ${u(22)} !important; color: #fff; font-size: ${u(14)}; white-space: nowrap; }
/* Clear of the button hints; and what follows, Steam Cloud's line or the tabs, waits below the first view. */
${at(BAR)} { margin-top: -2vh !important; margin-bottom: 8vh !important; }
${gameTabsCss(u)}
${at(STATE)}::before, ${at(STATE)}::after { background: transparent !important; }
${press('main')} { height: ${u(46)} !important; min-width: ${u(168)}; justify-content: center !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
${press('side')} { width: ${u(46)} !important; height: ${u(46)} !important; min-width: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
${press('main')}, ${press('side')} { border-color: transparent !important; outline: none !important; }
${press('side')}:not(.gpfocus) { background: var(--scs-soft, rgba(255,255,255,.09)) !important; box-shadow: var(--scs-soft-rim, none) !important; color: #fff !important; }
${press('main')}:not(.gpfocus) { background: rgba(255,255,255,.16) !important; box-shadow: none !important; color: #fff !important; }
${press('main')}.gpfocus, ${press('side')}.gpfocus { background: rgba(255,255,255,.34) !important; box-shadow: var(--scs-select-rim) !important; color: #fff !important; animation: none !important; }
${press('main')} *, ${press('main')} svg, ${press('main')} svg *, ${press('side')} svg, ${press('side')} svg * { color: #fff !important; }
${press('main')} > *, ${press('side')} > * { background-color: transparent !important; background-image: none !important; box-shadow: none !important; }
${press('main')}::before, ${press('main')}::after, ${press('side')}::before, ${press('side')}::after { background: transparent !important; box-shadow: none !important; animation: none !important; }
`;
}
