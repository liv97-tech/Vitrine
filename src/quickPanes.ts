import { Router } from '@decky/ui';
import { pillAlpha } from './barClear';
import { later } from './guard';
import { px } from './quickMarks';
import { report } from './report';
import { getSettings } from './settings';
import { currentPath, runningIds } from './steam';
import { CALM, knownTone, shades, toneAt } from './tone';

/* What Quick Access does to the page below it: no more darkness over it, and the panes of glass the card stands on. */
const DIM = 'scs-dim';
const PANES = 'scs-panes';
export const mainDoc = (): Document | undefined => { try { return (Router.WindowStore?.GamepadUIMainWindowInstance as any)?.BrowserWindow?.document; } catch { return undefined; } };

/**
 * Steam lays 70% black over the page while Quick Access is open, and the glass would show nothing but that. It is known by what it is:
 * with nothing in it, as large as the screen, dark and see-through. Only while Quick Access is open, as Steam uses the same for its questions.
 */
export function brighten(open: boolean) {
  const doc = mainDoc();
  if (!doc?.body) return;
  const on = open && getSettings().liquid && getSettings().floatQuick;
  doc.body.toggleAttribute('data-scs-side', on);
  // The glass follows what lies behind it: the selected game's picture on Home, and elsewhere our own dark page.
  const paint = (tone: number) => {
    const s = shades(tone), page = doc.documentElement.style;
    page.setProperty('--scs-qp', String(s.page)); page.setProperty('--scs-qs', String(s.behind));
    report('Quick Access glass', `brightness ${Math.round(tone)}, shades ${s.page} ${s.behind}`);
  };
  if (on) {
    const heroes = doc.querySelectorAll<HTMLImageElement>('.scs-home img.scs-hero.scs-ready'), hero = heroes[heroes.length - 1], url = hero?.getClientRects().length ? hero.currentSrc || hero.src : '';
    paint(url ? knownTone(url) ?? 110 : CALM);
    if (url && knownTone(url) === undefined) toneAt(url).then((t) => { if (doc.body.hasAttribute('data-scs-side')) paint(t); }).catch((e) => report('Quick Access glass', String(e)));
  }
  layPanes();
  const look = () => {
    const win = doc.defaultView as any;
    if (!win || !doc.body.hasAttribute('data-scs-side')) return;
    const dark = Array.from(doc.querySelectorAll<HTMLElement>('div')).find((x) => {
      if (x.childElementCount > 1 || x.textContent || !x.className) return false;
      const b = x.getBoundingClientRect();
      if (b.width < win.innerWidth * 0.98 || b.height < win.innerHeight * 0.9 || x.closest('.scs-layer, .scs-home') || x.querySelector('svg, img, button, input')) return false;
      const s = win.getComputedStyle(x);
      return /^rgba\(0, 0, 0, 0\.[4-9]/.test(s.backgroundColor) && s.backdropFilter !== 'none';
    });
    if (!dark) return;
    const at = `body[data-scs-side] .${win.CSS.escape(dark.classList[0])}:not(:has(svg, img, button, input)):not(#scs):not(#scs)`;
    const css = `${at} { background: rgba(8,8,14,var(--scs-qp, .3)) !important; backdrop-filter: none !important; }
body[data-scs-side] .scs-one-qam { opacity: 0; }
#${PANES} > div { position: fixed; z-index: 99999; pointer-events: none; box-sizing: border-box; background: var(--scs-sheen,) linear-gradient(rgba(12,12,20,var(--scs-qs, 0)), rgba(12,12,20,var(--scs-qs, 0))), rgb(var(--scs-page, 28 28 28) / ${pillAlpha(getSettings().barClear)}); backdrop-filter: var(--scs-lens, blur(24px)); box-shadow: var(--scs-pill-rim); ${getSettings().animations ? 'transition: top .14s ease-out, height .14s ease-out; animation: scs-pane-in .15s ease-out;' : ''} }
@keyframes scs-pane-in { from { opacity: 0; } }`;
    const style = doc.getElementById(DIM) ?? doc.head.appendChild(Object.assign(doc.createElement('style'), { id: DIM }));
    if (style.textContent !== css) style.textContent = css;
  };
  if (on) { look(); [40, 120, 300].forEach((ms) => later(window, 'quick', look, ms)); }
}
/** Takes that back when the plugin goes. */
export function unbrighten() {
  try { const doc = mainDoc()!; doc.getElementById(DIM)?.remove(); doc.getElementById(PANES)?.remove(); doc.body.removeAttribute('data-scs-side'); } catch { /* gone already */ }
}

/** The game itself is what you see, not one of Steam's pages. */
export const overGame = () => { try { return runningIds().length > 0 && currentPath().startsWith('/apprunning'); } catch { return runningIds().length > 0; } };

/**
 * The panel is a window of its own and can't blur what lies below it. So the page itself has two panes of blurred glass, exactly under
 * the bar with the icons and the page. They stay where they were last time, so that they are right from the first moment.
 */
interface Pane { right: number; top: number; width: number; height: number; round: string }
let panes: Pane[] = [];
export const anyPanes = () => panes.length > 0;
/** With `next`, in a new place. */
export function layPanes(next?: Pane[]) {
  if (next) panes = next;
  const doc = mainDoc();
  if (!doc?.body) return;
  let box = doc.getElementById(PANES);
  if (!doc.body.hasAttribute('data-scs-side') || overGame()) { box?.remove(); return; }
  if (!box) box = doc.body.appendChild(Object.assign(doc.createElement('div'), { id: PANES }));
  while (box.children.length > panes.length) box.lastElementChild!.remove();
  while (box.children.length < panes.length) box.appendChild(doc.createElement('div'));
  panes.forEach((p, i) => { const css = `right:${px(p.right)};top:${px(p.top)};width:${px(p.width)};height:${px(p.height)};border-radius:${p.round}`; const el = box!.children[i] as HTMLElement; if (el.dataset.at !== css) { el.dataset.at = css; el.style.cssText = css; } });
}
