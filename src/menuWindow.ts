import { resting } from './guard';
import { executeInTab } from '@decky/api';
import { colorCss } from './colors';
import { cornerCss, roundWindow } from './corners';
import { floatMenu, menuCardCss } from './menuCard';
import { report } from './report';
import { getSettings, onSettings } from './settings';
import { quickRoots } from './flatten';
import { onAnyMenu, runningIds } from './steam';

/*
 * The Steam button menu, whatever its parts are called. Steam may keep it in a window that plugins can't get hold of from
 * where they run, so this is one function that needs nothing around it: it can also be sent into that window as text.
 */

interface Options { css: string; game: boolean; own: boolean }

/** Must stay self-contained: no imports, no outside names. `known` limits it to rows with the menu's own words. */
export function dressMenu(doc: Document, options: Options, known?: ((text: string) => boolean) | null,
  round?: (doc: Document, root: Element, side: 'left' | 'right') => void,
  float?: ((doc: Document, shell: HTMLElement, rows: Element[], alone: boolean) => string) | null) {
  const win = doc.defaultView as any;
  const ROW = 'data-scs-row', BAR = 'data-scs-bar', FLAT = 'data-scs-flat', SELECTED = 'data-scs-selected', DOT = 'data-scs-dot';
  const numbers = (color: string) => (color.match(/[\d.]+/g) || []).map(Number);
  const alpha = (color: string) => { const n = numbers(color); return n.length < 3 ? 0 : n.length > 3 ? n[3] : 1; };
  const filled = (el: Element, least: number) => {
    const s = win.getComputedStyle(el);
    return !s.backgroundImage.includes('url(') && (s.backgroundImage !== 'none' || alpha(s.backgroundColor) > least);
  };
  const set = (el: Element, name: string, value = '') => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
  let style: HTMLStyleElement | null = null;
  if (options.css) {
    style = doc.createElement('style');
    style.id = 'scarlett-menu';
    style.textContent = options.css;
    doc.head.appendChild(style);
  }
  let count = 0;
  let about = options.game ? 'full height, a game is running' : 'full height';

  /** Rows are lines with one icon and a short text, several of them, alike and in one column. */
  const rows = () => {
    const h = win.innerHeight;
    const columns = new Map<string, Element[]>();
    doc.querySelectorAll('svg').forEach((svg) => {
      let el: Element | null = svg.parentElement;
      while (el && el !== doc.body && !(el.textContent || '').trim()) el = el.parentElement;
      if (!el || el === doc.body || el.closest('.scs-home, .scs-layer, .scs-curtain')) return;
      const text = (el.textContent || '').trim();
      if (text.length > 40 || (known && !known(text))) return;
      while (el.parentElement && el.parentElement !== doc.body && (el.parentElement.textContent || '').trim() === text
        && el.parentElement.getBoundingClientRect().height < h * 0.13) el = el.parentElement;
      // The part that takes the focus is the row; what is around it only holds it in place.
      const inner: Element | null = el.matches('.Focusable, .gpfocus') ? null : el.querySelector('.Focusable, .gpfocus');
      if (inner && inner.getBoundingClientRect().height > el.getBoundingClientRect().height * 0.6) el = inner;
      const box = el.getBoundingClientRect();
      if (box.width < 80 || box.height < 20 || box.height > h * 0.13) return;
      const key = Math.round(box.left / 6) + ' ' + Math.round(box.width / 12);
      const column = columns.get(key) || [];
      if (!column.includes(el)) column.push(el);
      columns.set(key, column);
    });
    const best = [...columns.values()].sort((a, b) => b.length - a.length)[0] || [];
    // The menu says everything once. A column of the same words, such as "In library" under every search result, is something else.
    const said = known ? new Set(best.map((el) => (el.textContent || '').trim())).size : best.length;
    return said >= 5 ? best : [];
  };

  const paint = () => {
    const found = rows();
    if (!found.length) return;
    let list: Element = found[0];
    while (list.parentElement && !found.every((r) => list.contains(r))) list = list.parentElement;
    // The running game sits in the same list, with a picture for an icon.
    const like = found[0].getBoundingClientRect();
    const all = found.concat(Array.from(list.querySelectorAll('.gpfocus, .Focusable')).filter((el) => {
      const box = el.getBoundingClientRect();
      return !found.some((r) => r.contains(el) || el.contains(r)) && Math.abs(box.left - like.left) < 8 && Math.abs(box.width - like.width) < 16 && box.height < like.height * 1.8;
    }));
    // The list in Settings has many of the menu's words too. Steam names its rows after their pages, in every language.
    if (!options.own && all.some((el) => /\/settings\//.test(el.id) || el.closest('[data-scs-setlist]'))) return;
    count = found.length;
    all.forEach((el) => {
      // The mark beside the current page is placed against its row, so the row must stay its frame.
      if (!el.hasAttribute(ROW)) set(el, ROW, win.getComputedStyle(el).position === 'static' ? 'static' : 'placed');
      el.querySelectorAll('div, span').forEach((x) => { // the mark beside the page you are on
        const box = x.getBoundingClientRect();
        if (box.width > 1 && box.width < 14 && box.height > 3 && !x.firstElementChild && !x.textContent && filled(x, 0.3)) set(x, DOT);
      });
    });
    set(list, BAR);
    // Where that mark has already come loose it is as tall as the list: a bar nobody asked for.
    const edge = list.parentElement && list.parentElement !== doc.body ? list.parentElement : list;
    edge.querySelectorAll('div, span').forEach((x) => {
      const box = x.getBoundingClientRect();
      if (box.width > 1 && box.width < 14 && box.height > like.height * 1.5 && !(x.textContent || '').trim() && filled(x, 0.3)) set(x, DOT, 'long');
    });
    const wide = Math.max(win.innerWidth, win.screen ? win.screen.width : 0);
    for (let el: Element | null = list.parentElement; el && el !== doc.body; el = el.parentElement) {
      const box = el.getBoundingClientRect();
      if (box.width > wide * 0.45) break;
      if (filled(el, 0.35)) set(el, FLAT, 'own extra');
    }
    // With a game running the menu fills the screen, so there is no free side to round.
    if (round && !options.game) {
      let shell: Element = list;
      while (shell.parentElement && shell.parentElement !== doc.body && shell.parentElement.getBoundingClientRect().width < wide * 0.45) shell = shell.parentElement;
      round(doc, options.own ? doc.body : shell, 'right');
      if (float) {
        // The largest box around the rows that has a size of its own; some of Steam's only hold others in place.
        const least = list.getBoundingClientRect();
        let card: Element = list;
        for (let el: Element = list; el !== shell && el.parentElement; el = el.parentElement) {
          const b = el.parentElement.getBoundingClientRect();
          if (b.width >= least.width - 2 && b.height >= least.height * 0.9) card = el.parentElement;
        }
        about = float(doc, card as HTMLElement, all, options.own);
      }
    }
    if (!options.own || !options.game) return;
    // What Steam offers here and where, for the Help list: this menu is to get a layout of its own.
    const named = Array.from(doc.querySelectorAll('.Focusable, button, [tabindex]')).filter((el) => {
      const b = el.getBoundingClientRect();
      return b.width > 8 && b.height > 8 && !el.querySelector('.Focusable, button, [tabindex]');
    }).slice(0, 24).map((el) => {
      const b = el.getBoundingClientRect();
      const what = (el.textContent || '').trim().replace(/[|\s]+/g, ' ').slice(0, 14) || (el.querySelector('img') ? '(picture)' : el.querySelector('svg') ? '(icon)' : '(?)');
      return what + ' ' + [b.left, b.top, b.width, b.height].map(Math.round).join(',');
    });
    about = 'game, window ' + win.innerWidth + 'x' + win.innerHeight + ': ' + named.join('; ');
    // With a game running, the rest of the window belongs to the menu as well.
    const sweep = (el: Element, depth: number) => {
      if (/^(img|video|canvas|iframe|svg|button)$/i.test(el.tagName) || el.hasAttribute(ROW) || el.classList.contains('scs-layer')) return;
      const box = el.getBoundingClientRect();
      const bar = box.width > win.innerWidth * 0.9 && box.height > win.innerHeight * 0.03;
      const large = bar || (box.width > win.innerWidth * 0.12 && box.height > win.innerHeight * 0.25);
      if (large && filled(el, 0.35)) set(el, FLAT, 'own extra');
      if (depth < 14 && (large || box.width * box.height < 1)) Array.from(el.children).forEach((x) => sweep(x, depth + 1));
    };
    Array.from(doc.body.children).forEach((el) => sweep(el, 0));
  };

  /**
   * Steam moves or fades the entries out while the box around them stays. The card follows whatever can still be seen of them,
   * so it never stands there empty. It is looked at frame by frame only while something is going on.
   */
  let frame = 0, pause = 0, calm = 0, shown = '';
  const track = () => {
    frame = 0;
    const card = doc.querySelector('[data-scs-panel]') as HTMLElement | null;
    if (!card) return;
    const edge = card.getBoundingClientRect();
    let best = 0;
    Array.from(card.querySelectorAll('[' + ROW + '], svg')).slice(0, 40).forEach((x) => {
      if (best > 0.97) return;
      const b = x.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) return;
      let part = Math.max(0, Math.min(1, (Math.min(b.right, edge.right) - Math.max(b.left, edge.left)) / b.width));
      for (let p: Element | null = x; p && p !== card && part > best; p = p.parentElement) {
        const s = win.getComputedStyle(p);
        part = s.visibility === 'hidden' ? 0 : part * Number(s.opacity);
      }
      best = Math.max(best, part);
    });
    const now = best > 0.97 ? '1' : best < 0.05 ? '0' : best.toFixed(2);
    if (card.style.getPropertyValue('--scs-fade') !== now) card.style.setProperty('--scs-fade', now);
    calm = now === shown ? calm + 1 : 0;
    shown = now;
    if (calm < 40) frame = win.requestAnimationFrame(track);
    else if (now !== '1') pause = win.setTimeout(track, 300); // closed: a look now and then is enough
  };
  const follow = () => {
    if (!float) return;
    calm = 0;
    win.clearTimeout(pause);
    if (!frame) frame = win.requestAnimationFrame(track);
  };

  /** Anything else in this window that Steam fills to show it is selected, such as Resume game. */
  const focus = (el: Element) => {
    if (!options.own || !el.isConnected || !el.classList.contains('gpfocus') || el.closest('[' + ROW + ']')) return;
    const box = el.getBoundingClientRect();
    if (box.height < win.innerHeight * 0.13 && filled(el, 0.5)) set(el, SELECTED);
  };

  let timer = 0;
  const soon = () => { if (!timer) timer = win.setTimeout(() => { timer = 0; paint(); }, 50); };
  const observer = new win.MutationObserver((changes: MutationRecord[]) => {
    let grown = false;
    changes.forEach((change) => {
      if (change.type === 'childList') { grown = true; return; }
      if (change.attributeName === 'style') return;
      const el = change.target as Element;
      if (el.classList.contains('gpfocus')) { focus(el); win.setTimeout(() => focus(el), 200); }
    });
    // Built anew: dressed before it is drawn for the first time.
    if (grown && float && !options.game && !doc.querySelector('[data-scs-panel]')) paint();
    if (grown) soon();
    if (changes.some((c) => !(c.type === 'attributes' && c.attributeName === 'style' && (c.target as Element).hasAttribute('data-scs-panel')))) follow();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: float ? ['class', 'style'] : ['class'] });
  // Steam also slides the menu in and out without adding anything.
  win.addEventListener('focus', soon);
  ['focus', 'blur'].forEach((name) => win.addEventListener(name, follow));
  win.addEventListener('resize', soon);
  paint();
  doc.querySelectorAll('.gpfocus').forEach(focus);
  return {
    rows: () => count,
    about: () => about,
    stop: () => {
      observer.disconnect();
      win.clearTimeout(timer);
      win.clearTimeout(pause);
      win.cancelAnimationFrame(frame);
      ['focus', 'blur'].forEach((name) => win.removeEventListener(name, follow));
      win.removeEventListener('focus', soon);
      win.removeEventListener('resize', soon);
      if (style) style.remove();
      [ROW, BAR, DOT].concat(options.own ? [FLAT, SELECTED] : []).forEach((name) => doc.querySelectorAll('[' + name + ']').forEach((el) => el.removeAttribute(name)));
      doc.querySelectorAll<HTMLElement>('[data-scs-panel]').forEach((el) => { el.removeAttribute('data-scs-panel'); ['--scs-card', '--scs-move', '--scs-size', '--scs-fade'].forEach((v) => el.style.removeProperty(v)); });
      doc.querySelectorAll('[data-scs-behind]').forEach((el) => el.removeAttribute('data-scs-behind'));
      if (options.own) { doc.querySelectorAll('[data-scs-corner]').forEach((el) => el.removeAttribute('data-scs-corner')); doc.documentElement.removeAttribute('data-scs-clear'); }
    },
  };
}

export const menuCss = () => `
[data-scs-bar]:not(#scs), [data-scs-flat~="own"]:not(#scs):not(#scs) { background: var(--scs-menu) !important; border-image: none !important; }
[data-scs-flat~="own"] [data-scs-flat~="own"]:not(#scs):not(#scs), [data-scs-flat~="own"] [data-scs-bar]:not(#scs):not(#scs), [data-scs-bar]:not(#scs):not(#scs) [data-scs-flat~="own"] { background: transparent !important; }
[data-scs-flat~="extra"]:not(#scs):not(#scs)::before, [data-scs-flat~="extra"]:not(#scs):not(#scs)::after { background: none !important; box-shadow: none !important; }
[data-scs-row]:not(#scs):not(#scs) { background: transparent !important; color: #fff !important; border-radius: calc(8px * var(--scs-k, 1)) !important; animation: none !important;
  mix-blend-mode: normal !important; box-shadow: none !important; transform: none !important; }
[data-scs-row]:not(#scs):not(#scs)::before, [data-scs-row]:not(#scs):not(#scs)::after { animation: none !important; }
[data-scs-row]:not(#scs):not(#scs) :is(div, span, svg) { color: inherit !important; mix-blend-mode: normal !important; animation: none !important; }
[data-scs-row]:is(.gpfocus, :has(.gpfocus)):not(#scs):not(#scs), .gpfocus > [data-scs-row]:not(#scs):not(#scs),
[data-scs-selected].gpfocus:not(#scs):not(#scs) { background: var(--scs-select) !important; color: var(--scs-on-select) !important; animation: none !important; box-shadow: var(--scs-select-rim) !important; }
[data-scs-row] .gpfocus:not(#scs):not(#scs), .gpfocus:not(#scs):not(#scs):has(> [data-scs-row]) { background: transparent !important; animation: none !important; }
[data-scs-selected].gpfocus:not(#scs):not(#scs) :is(div, span, svg) { color: var(--scs-on-select) !important; }
[data-scs-bar]:not(#scs)::before, [data-scs-bar]:not(#scs)::after { background: none !important; box-shadow: none !important; }
[data-scs-bar]:not(#scs) { scrollbar-width: none !important; } [data-scs-bar]:not(#scs)::-webkit-scrollbar { display: none !important; }
[data-scs-row="static"]:not(#scs) { position: relative !important; }
[data-scs-dot="long"]:not(#scs):not(#scs):not(#scs) { display: none !important; }
[data-scs-dot]:not(#scs):not(#scs) { background: var(--scs-accent) !important; box-shadow: none !important; }
[data-scs-row]:is(.gpfocus, :has(.gpfocus)) [data-scs-dot]:not(#scs):not(#scs) { background: var(--scs-on-select) !important; }
`;

// ---- the window itself, through Decky ----

const NAME = '__scarlettShellMenu';
const clear = `if (window.${NAME}) { window.${NAME}.stop(); delete window.${NAME}; }`;

/** The menu's window has a number in its title that Quick Access shares, when that is known. */
/** Those of the windows that are there now: Steam's own, and a game's overlay. */
const present = () => [...new Set([...quickRoots.values()].map((d) => /uid\d+/.exec(d.title)?.[0]).filter(Boolean).map((uid) => `MainMenu_${uid}`))];
export function titles(): string[] {
  const shared = present();
  return [...new Set([...shared, ...Array.from({ length: 10 }, (_, i) => `MainMenu_uid${i}`), 'MainMenu'])];
}

export async function run(title: string, code: string): Promise<{ success: boolean; result: any }> {
  // A window that is just being opened may never answer. Whoever asked must be able to ask again.
  let timer = 0;
  const late = new Promise<{ success: boolean; result: any }>((done) => { timer = window.setTimeout(() => done({ success: false, result: 'no answer' }), 4000); });
  try { return await Promise.race([executeInTab(title, false, code) as Promise<any>, late]); } catch (e) { return { success: false, result: e }; } finally { window.clearTimeout(timer); }
}

/** Keeps the menu's window dressed: after Steam opens it anew, when a game starts or ends, and when a colour changes. */
export function keepMenuDressed(): () => void {
  const dressed = new Map<string, string>(); // by window: what it was given
  let busy = false;
  let stopped = false;
  const check = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const s = getSettings();
      const options: Options = { css: colorCss() + menuCss() + cornerCss() + (s.floatMenu ? menuCardCss() : ''), game: runningIds().length > 0, own: true };
      const wanted = s.steamMenu ? JSON.stringify(options) : '';
      const code = `(() => { ${clear} ${wanted ? `const put = ${dressMenu.toString()}; window.${NAME} = put(document, ${wanted}, null, ${roundWindow.toString()}, ${s.floatMenu ? floatMenu.toString() : 'null'});` : ''} return true; })()`;
      const known = present(), told: string[] = [];
      for (const name of new Set([...known, ...dressed.keys(), ...titles()])) {
        if (told.length && !known.includes(name)) break; // the others are only guesses
        if (dressed.has(name)) {
          const there = await run(name, `window.${NAME} ? window.${NAME}.rows() + '|' + window.${NAME}.about() : '-1|'`);
          if (!there.success) { dressed.delete(name); continue; }
          const [count, about] = String(there.result).split('|');
          if (Number(count) >= 0 && dressed.get(name) === wanted) { told.push(`${name}, ${count} rows, ${about}`); continue; }
        }
        if (!(await run(name, code)).success) continue;
        dressed.set(name, wanted); told.push(name);
      }
      if (told.length) { report('Steam menu window', told.join(' · ')); return; }
      report('Steam menu window', 'not found');
    } finally { busy = false; }
  };
  let beat = 0;
  const timer = setInterval(() => { if (resting() && ++beat % 8) return; check(); }, 4000);
  const off = onSettings(() => { check(); });
  // Steam may have made the window anew since it was last open.
  const offMenu = onAnyMenu(() => { check(); });
  check();
  return () => {
    stopped = true;
    offMenu();
    clearInterval(timer);
    off();
    dressed.forEach((_, name) => run(name, `(() => { ${clear} return true; })()`));
  };
}

/** Of its own, as the browser would otherwise look at every box of every page when the selection moves (rareCss.ts). */
export const rowFocusCss = '[data-scs-row]:is(.gpfocus, :has(.gpfocus)):not(#scs):not(#scs) :is(div, span) { opacity: 1 !important; }';
