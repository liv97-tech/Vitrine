import { quickRoots } from './flatten';
import { every, isOff } from './guard';
import { fontCss } from './look';
import { run } from './menuWindow';
import { mainDoc } from './quickPanes';
import { getSettings } from './settings';

/** Steam's notifications have a window of their own, out of reach from here, so this is sent into it as text: it must not use anything outside itself.
 *  They get the round, dark glass of the menus; size, words and timing stay Steam's. */
function dressToasts(on: boolean, font: string, vars: string) {
  const w = window as any, KEY = '__scsToasts', MARK = 'data-scs-toast', ID = 'scs-toast-css', BAR = 'data-scs-toastbar';
  if (w[KEY]) { w[KEY].disconnect(); delete w[KEY]; }
  document.getElementById(ID)?.remove();
  document.querySelectorAll(`[${MARK}]`).forEach((x) => x.removeAttribute(MARK));
  if (!on) return;
  const at = `[${MARK}]:not(#scs)`;
  document.head.appendChild(Object.assign(document.createElement('style'), { id: ID, textContent: `${font}
:root { ${vars} }
/* Ends where the button hints below it end, with room between the two. Its window can't be moved, so it gives up a little of its width. */
${at} { translate: -12px -12px; width: 277px !important; min-width: 0 !important; box-sizing: border-box !important; border-radius: calc(14px * var(--scs-k, 1)) !important; border-color: transparent !important; outline: none !important; overflow: hidden !important;
  background: linear-gradient(rgba(255,255,255,.1), rgba(255,255,255,.03)), rgb(var(--scs-page, 30 27 36) / .94) !important;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), inset 0 1px 0 rgba(255,255,255,.28), 0 6px 18px rgba(0,0,0,.35) !important; }
[${BAR}="track"]:not(#scs) { background: rgba(255,255,255,.2) !important; } [${BAR}="fill"]:not(#scs) { background: rgba(255,255,255,.94) !important; }
/* An achievement: its picture round and clear of the edge; unlocked, the medal turns gold and light runs over it once. */
[${MARK}="won"]:not(#scs) img, [${MARK}="step"]:not(#scs) img { scale: .78; border-radius: calc(10px * var(--scs-k, 1)); }
[${MARK}="won"]:not(#scs) { position: relative; box-shadow: inset 0 0 0 1px rgba(255,214,130,.38), inset 0 1px 0 rgba(255,236,190,.6), 0 0 16px rgba(255,196,92,.38) !important; }
[${MARK}="won"]:not(#scs) svg { color: #ffd584 !important; filter: drop-shadow(0 0 4px rgba(255,196,92,.8)); }
[${MARK}="won"]:not(#scs)::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 38%, rgba(255,240,205,.42) 50%, transparent 62%) no-repeat; background-size: 220% 100%; background-position: 160% 0; animation: scs-won 1.1s ease-in-out .45s both; }
[${MARK}="won"]:not(#scs) img { animation: scs-won-in .5s cubic-bezier(.2,1.5,.4,1) .15s backwards; }
@keyframes scs-won { from { background-position: 160% 0; } to { background-position: -60% 0; } }
@keyframes scs-won-in { from { scale: .4; opacity: 0; } }` }));
  const look = () => {
    // The outermost box with a surface, about as wide as the window.
    document.body.querySelectorAll('div').forEach((x) => {
      if (x.closest(`[${MARK}]`)) return;
      const b = x.getBoundingClientRect();
      if (b.width < innerWidth * 0.6 || b.height < 24 || b.height > 200) return;
      const c = (getComputedStyle(x).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      if (c.length < 3 || (c[3] ?? 1) <= 0.5) return;
      // Steam's blue bar, for one that is still under way
      const fill = Array.from(x.querySelectorAll('div')).find((y) => !y.childElementCount && y.offsetHeight < 14 && getComputedStyle(y).backgroundColor === 'rgb(26, 159, 255)');
      fill?.setAttribute(BAR, 'fill'); fill?.parentElement?.setAttribute(BAR, 'track');
      const medal = x.querySelector('svg path[d^="M30 30.05H26L24 34.05"]'); // the sign Steam gives achievements
      x.setAttribute(MARK, medal && x.querySelector('img') ? (fill ? 'step' : 'won') : '');
    });
  };
  w[KEY] = new MutationObserver(look);
  w[KEY].observe(document.body, { childList: true, subtree: true });
  look();
}

export function watchToasts(): () => void {
  let title = '', busy = false, stopped = false;
  let sent = '';
  /** The colour and the corners of everything else. */
  const looks = (): [string, string] => {
    const root = mainDoc()?.documentElement, s = root?.ownerDocument.defaultView?.getComputedStyle(root);
    return [getSettings().font ? fontCss : '', ['--scs-page', '--scs-k'].flatMap((n) => { const v = s?.getPropertyValue(n).trim(); return v ? [`${n}: ${v};`] : []; }).join(' ')];
  };
  const send = (to: string, on: boolean) => { const [font, vars] = looks(); sent = font + vars; return run(to, `(${dressToasts.toString()})(${on}, ${JSON.stringify(font)}, ${JSON.stringify(vars)})`); };
  const check = async () => {
    const uid = [...quickRoots.values()].map((d) => /uid\d+/.exec(d.title)?.[0]).find(Boolean);
    if (busy || stopped || !uid || !getSettings().liquid || isOff('dialogs')) return;
    busy = true;
    try {
      const to = `notificationtoasts_${uid}`, there = await run(to, '!!window.__scsToasts');
      if (there.success && (there.result !== true || sent !== looks().join('')) && !stopped) await send(to, true);
      if (there.success) title = to;
    } finally { busy = false; }
  };
  const timer = every(window, 'dialogs', check, 2500);
  check();
  return () => { stopped = true; window.clearInterval(timer); if (title) send(title, false); };
}
