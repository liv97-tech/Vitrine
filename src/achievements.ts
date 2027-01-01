import { every, later } from './guard';
import { getSettings } from './settings';
import { currentPath } from './steam';

/** Steam's page with a game's achievements: the top on glass, the bar in white, round pictures, and a list that fades out above the button hints. */
const MARK = 'data-scs-ach';

export function watchAchievements(doc: Document): () => void {
  const win = doc.defaultView as any;
  const clear = () => doc.querySelectorAll(`[${MARK}]`).forEach((x) => x.removeAttribute(MARK));
  let on = false, since = 0, of = '';
  const look = () => {
    if (!getSettings().liquid || !/^\/library\/app\/\d+\/achievements\b/.test(currentPath(doc))) { if (on) { clear(); on = false; } return; }
    if (of !== currentPath(doc)) { of = currentPath(doc); on = false; } // straight from one game to another
    // Steam brings the page in pieces, so all of it is looked at for the first seconds, and longer while the search box is missing.
    const there = on && Date.now() - since > 3000 && doc.querySelector(`[${MARK}="search"] input`) ? doc.querySelector(`[${MARK}="list"]`) : null;
    if (there) { // the list makes its rows while it scrolls, some with a bar of their own
      there.querySelectorAll<HTMLElement>(`div:empty:not([${MARK}])`).forEach((x) => {
        if (x.offsetWidth < 40 || x.offsetHeight > 14 || !x.offsetHeight) return;
        if (win.getComputedStyle(x, '::after').backgroundColor === 'rgb(26, 159, 255)') x.setAttribute(MARK, 'bar');
      });
      return;
    }
    clear(); if (!on) since = Date.now(); on = true;
    const { innerWidth: w, innerHeight: h } = win, is = (x: Element | null | undefined, what: string) => x?.setAttribute(MARK, what);
    const list = Array.from(doc.body.querySelectorAll<HTMLElement>('div')).find((x) => x.clientWidth > w * 0.95 && x.clientHeight > h * 0.35 && !!x.querySelector('input') && !!x.querySelector('img')
      && !x.closest('.scs-layer, #header, #Footer') && /auto|scroll/.test(win.getComputedStyle(x).overflowY));
    if (!list) return;
    is(list, 'list');
    const inside = Array.from(list.querySelectorAll<HTMLElement>('div'));
    const head = inside.find((x) => { const b = x.getBoundingClientRect(); return b.width > w * 0.9 && b.height > h * 0.15 && b.height < h * 0.45 && !!x.querySelector('img') && !x.querySelector('input'); });
    is(head, 'head');
    head?.querySelectorAll<HTMLElement>('div, button, a').forEach((x) => {
      const b = x.getBoundingClientRect(), c = win.getComputedStyle(x).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
      if (c.length < 3 || c[3] === 0) return;
      if (b.height > h * 0.03 && b.width < w * 0.3 && c[0] === 26 && c[1] === 159) { is(x, 'search'); return; } // Steam's blue button
      if (b.height < h * 0.025) { if (b.height > 4 && b.width > 4) is(x, x.childElementCount ? 'track' : 'fill'); } else if (b.width > w * 0.4) is(x, 'plain'); else if (x.querySelector('img')) is(x, 'cover');
    });
    const box = inside.filter((x) => !!x.querySelector('input') && x.getBoundingClientRect().height < h * 0.08 && !/, 0\)$/.test(win.getComputedStyle(x).backgroundColor)).pop();
    is(box, 'search');
    // Buttons with a surface and Steam's square corners, such as "Compare to friends".
    inside.forEach((x) => {
      const b = x.getBoundingClientRect(), st = win.getComputedStyle(x);
      if (x.hasAttribute(MARK) || b.height < h * 0.035 || b.height > h * 0.08 || b.width < w * 0.05 || b.width > w * 0.3 || x.closest(`[${MARK}="search"]`)) return;
      if (parseFloat(st.borderTopLeftRadius) <= 4 && !/, 0\)$/.test(st.backgroundColor)) is(x, 'search');
    });
  };
  const timer = every(window, 'gamepage', look, 250);
  later(window, 'gamepage', look, 0);
  return () => { window.clearInterval(timer); clear(); };
}

export const achievementsCss = () => {
  if (!getSettings().liquid) return '';
  const at = (n: string) => `[${MARK}="${n}"]:not(#scs):not(#scs)`, u = (n: number) => `calc(100vh / 720 * ${n})`;
  return `
${at('list')}:not(#scs):not(#scs) { background: linear-gradient(rgb(14 15 22 / .3) ${u(130)}, rgb(14 15 22 / .74) ${u(270)}, rgb(14 15 22 / .74) calc(100% - ${u(90)}), rgb(14 15 22 / .4)) !important; }
/* No mask on the list: glass inside it couldn't blur the artwork then. The hints get a shade instead. */
body:has(${at('list')}) #Footer:not(#scs) { background: linear-gradient(transparent, rgb(14 15 22 / .92) 45%) !important; box-shadow: 0 ${u(-14)} ${u(24)} ${u(4)} rgb(14 15 22 / .55) !important; }
${at('head')} { position: relative; isolation: isolate; }
${at('head')}::before { content: ""; position: absolute; z-index: -1; inset: ${u(-12)} ${u(-4)}; border-radius: calc(24px * var(--scs-k, 1)); background: var(--scs-pill-sheen,) rgb(var(--scs-page, 28 28 28) / .5); backdrop-filter: var(--scs-lens, blur(24px)); box-shadow: var(--scs-pill-rim); }
${at('head')} > * { padding: 0 ${u(10)}; box-sizing: border-box; }
${at('plain')} { background: transparent !important; }
${at('track')} { background: rgba(255,255,255,.18) !important; }
${at('fill')} { background: rgba(255,255,255,.92) !important; border-radius: 99px; }
${at('bar')} { background: rgba(255,255,255,.18) !important; }
${at('bar')}::after { background: rgba(255,255,255,.92) !important; }
${at('cover')} { background: transparent !important; border-radius: calc(14px * var(--scs-k, 1)); overflow: hidden; }
${at('search')} { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; border-radius: calc(12px * var(--scs-k, 1)) !important; }
${at('search')} input:not(#scs):not(#scs):not(#scs) { background: none !important; box-shadow: none !important; border-color: transparent !important; }
${at('list')} img { border-radius: calc(12px * var(--scs-k, 1)); }`;
};
