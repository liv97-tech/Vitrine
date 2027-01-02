/*
 * What stands below a game's picture: Activity, Your stuff, Community and Game Info. Steam draws its boxes in plain grey there, each with
 * a name of its own that changes with every Steam, so they are found by what they look like: a solid colour means a card, a button or a bar.
 */
export const REGION = 'data-scs-gameregion'; // the box that holds the line with those words and everything below it
const CARD = 'data-scs-gamecard'; // "picture" where a picture fills it
const PANEL = 'data-scs-gamepanel'; // what belongs to one heading, such as Achievements
const PILL = 'data-scs-gamepill';
const SIGN = 'data-scs-gamesign'; // a title lying on a picture
const METER = 'data-scs-gamemeter';
const FILL = 'data-scs-gamefill';
const DIM = 'data-scs-gamedim'; // small grey text, which can't be read on a picture
export const TABMARKS = [REGION, CARD, PANEL, PILL, SIGN, METER, FILL, DIM];

let seen = new WeakMap<Element, string>();
/** The marks are gone, so everything is to be looked at again. */
export const forgetTabs = () => { seen = new WeakMap(); };
const colorOf = (s: string) => { const n = (s.match(/[\d.]+/g) ?? []).map(Number); return n.length < 3 ? [0, 0, 0, 0] : [n[0], n[1], n[2], n[3] ?? 1]; };

export function dressTabs(win: any, region: Element, flat: string, put: (el: Element, name: string, value?: string) => void) {
  const w = win.innerWidth, h = win.innerHeight;
  put(region, REGION);
  Array.from(region.querySelectorAll('div, button, a, span, p, b, h3, h4')).slice(0, 4000).forEach((x) => {
    const name = `${x.className} ${x.hasAttribute(flat)} ${x.childElementCount}`;
    if (seen.get(x) === name || x.closest('[role="tablist"]')) return;
    const b = x.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return;
    seen.set(x, name);
    const s = win.getComputedStyle(x), [red, green, blue, a] = colorOf(s.backgroundColor);
    if (Array.from(x.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim())) {
      const c = colorOf(s.color), most = Math.max(c[0], c[1], c[2]);
      if (c[3] > 0.3 && (most < 200 || c[3] < 0.66) && most - Math.min(c[0], c[1], c[2]) < 45 && !x.closest('.DialogButton')) put(x, DIM);
    }
    if (x.hasAttribute(flat)) {
      if (x.previousElementSibling?.tagName === 'H2') put(x, PANEL);
      else if (x.querySelector('img, svg') && !x.querySelector(`[${flat}]`) && b.height > h * 0.1 && b.height < h * 0.5 && !x.parentElement?.closest(`[${PANEL}]`)) put(x, CARD);
      return;
    }
    if (a > 0.02 && a < 0.95 && parseFloat(s.transitionDuration) > 0) seen.delete(x); // still on its way to a colour
    if (a < 0.3 || b.width < 20 || b.height < 6 || Math.max(red, green, blue) > 120 && !x.parentElement?.hasAttribute(METER) || x.matches('.DialogButton')) return;
    if (x.parentElement?.hasAttribute(METER)) { put(x, FILL); return; }
    if (b.height < 16 && b.width > w * 0.1) { put(x, METER); return; }
    if (a < 0.95) { if (s.position === 'absolute' && x.textContent?.trim() && x.closest(`[${CARD}]`)) put(x, SIGN); return; }
    if (x.matches('button, a, .Focusable') && b.height < h * 0.08 && b.width < w * 0.35 && !x.querySelector('img')) { put(x, PILL); return; }
    if (b.width < 40 || b.height < 40) { if (x.matches('.Focusable')) seen.delete(x); return; }
    const filled = Array.from(x.querySelectorAll('img')).some((i) => { const q = i.getBoundingClientRect(); return q.width > b.width * 0.9 && q.height > b.height * 0.9; });
    put(x, CARD, filled ? 'picture' : '');
  });
}

export function gameTabsCss(u: (n: number) => string): string {
  const at = (n: string) => `[${REGION}] [${n}][${n}]:not(#scs):not(#scs):not(#scs)`;
  const round = 'calc(12px * var(--scs-k, 1))', pill = 'min(99px, var(--scs-pill-r, 99px))';
  return `
${at(CARD)} { background: rgba(255,255,255,.08) !important; border-color: transparent !important; border-radius: ${round} !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07) !important; }
${at(CARD)}[${CARD}="picture"] { overflow: clip !important; }
${at(CARD)} img { border-radius: calc(8px * var(--scs-k, 1)); }
${at(PANEL)} { background: rgba(255,255,255,.06) !important; border-radius: calc(16px * var(--scs-k, 1)) !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,.06) !important; }
${at(PILL)} { background: rgba(255,255,255,.1) !important; border-color: transparent !important; border-radius: ${pill} !important; color: #fff !important; }
${at(PILL)} * { color: #fff !important; }
${at(PILL)}:is(.gpfocus, :hover) { background: rgba(255,255,255,.3) !important; }
${at(PILL)}.gpfocus { box-shadow: var(--scs-select-rim) !important; outline: none !important; }
${at(SIGN)} { background: rgba(10,12,22,.6) !important; border-radius: calc(8px * var(--scs-k, 1)) !important; left: 6px !important; bottom: 8px !important; max-width: calc(100% - 12px); box-sizing: border-box; }
${at(CARD)}.gpfocus { background: rgba(255,255,255,.16) !important; }
${at(METER)} { background: rgba(255,255,255,.14) !important; border-radius: 99px !important; }
${at(FILL)} { background: #fff !important; border-radius: 99px !important; }
${at(DIM)} { color: rgba(255,255,255,.68) !important; }
[${REGION}] textarea:not(#scs):not(#scs):not(#scs) { min-height: ${u(38)} !important; box-sizing: border-box !important; padding: ${u(10)} ${u(18)} !important; line-height: ${u(18)} !important; font-size: ${u(13.5)} !important; font-style: normal !important; border: 0 !important; border-radius: ${u(19)} !important; }
[${REGION}] textarea:not(#scs):not(#scs):not(#scs)::placeholder { color: rgba(255,255,255,.68) !important; font-style: normal !important; opacity: 1 !important; }
`;
}
