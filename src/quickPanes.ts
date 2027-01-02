import { CURVE, MOVE } from './motion';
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

function heroOf(doc: Document): string {
  const heroes = doc.querySelectorAll<HTMLImageElement>('.scs-home img.scs-hero.scs-ready'), hero = heroes[heroes.length - 1];
  return hero?.getClientRects().length ? hero.currentSrc || hero.src : '';
}
let ahead = 0;
/** How bright Home's picture is gets known once the selection rests on a game, so that the panel doesn't have to find out while it opens. */
export function lookAhead() {
  window.clearTimeout(ahead);
  ahead = later(window, 'quick', () => { const doc = mainDoc(), url = doc ? heroOf(doc) : ''; if (url) toneAt(url).catch(() => { /* then when it opens */ }); }, 450) as any;
}

let dim = ''; // the class of Steam's dark layer, as last found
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
    const url = heroOf(doc);
    paint(url ? knownTone(url) ?? 110 : CALM);
    if (url && knownTone(url) === undefined) toneAt(url).then((t) => { if (doc.body.hasAttribute('data-scs-side')) paint(t); }).catch((e) => report('Quick Access glass', String(e)));
  }
  layPanes();
  const look = () => {
    const win = doc.defaultView as any;
    if (!win || !doc.body.hasAttribute('data-scs-side')) return;
    // Found once, its name is enough; going through the whole page again several times at every opening held up the first pictures.
    const known = dim && Array.from(doc.getElementsByClassName(dim)).some((x) => x.clientWidth >= win.innerWidth * 0.98 && x.clientHeight >= win.innerHeight * 0.9);
    const found = known ? undefined : Array.from(doc.querySelectorAll<HTMLElement>('div')).find((x) => {
      if (x.childElementCount > 1 || x.textContent || !x.className) return false;
      const b = x.getBoundingClientRect();
      if (b.width < win.innerWidth * 0.98 || b.height < win.innerHeight * 0.9 || x.closest('.scs-layer, .scs-home') || x.querySelector('svg, img, button, input')) return false;
      const s = win.getComputedStyle(x);
      return /^rgba\(0, 0, 0, 0\.[4-9]/.test(s.backgroundColor) && s.backdropFilter !== 'none';
    });
    if (found) dim = found.classList[0];
    if (!found && !known) return;
    const at = `body[data-scs-side] .${win.CSS.escape(dim)}:not(:has(svg, img, button, input)):not(#scs):not(#scs)`;
    const css = `${at} { background: rgba(8,8,14,var(--scs-qp, .3)) !important; backdrop-filter: none !important; }
body[data-scs-side] .scs-one-qam, body[data-scs-side][data-scs-chat] .scs-onebar .scs-dock { opacity: 0; }
#${PANES} > div, #${PANES}-gone > div { position: fixed; z-index: 99999; pointer-events: none; box-sizing: border-box; background: var(--scs-sheen,) linear-gradient(rgba(12,12,20,var(--scs-qs, 0)), rgba(12,12,20,var(--scs-qs, 0))), rgb(var(--scs-page, 28 28 28) / ${pillAlpha(getSettings().barClear)}); backdrop-filter: var(--scs-lens, blur(24px)); box-shadow: var(--scs-pill-rim); ${getSettings().animations ? `transition: right ${MOVE} ${CURVE}, width ${MOVE} ${CURVE}, top .18s ease-out, height .18s ease-out; animation: scs-pane-in .2s ease-out;` : ''} }
@keyframes scs-pane-in { from { opacity: 0; } }`;
    const style = doc.getElementById(DIM) ?? doc.head.appendChild(Object.assign(doc.createElement('style'), { id: DIM }));
    if (style.textContent !== css) style.textContent = css;
  };
  if (on) { look(); [40, 120, 300].forEach((ms) => later(window, 'quick', look, ms)); }
}
/** Takes that back when the plugin goes. */
export function unbrighten() {
  try { const doc = mainDoc()!; doc.getElementById(DIM)?.remove(); doc.getElementById(PANES)?.remove(); doc.getElementById(`${PANES}-gone`)?.remove(); ['data-scs-side', 'data-scs-chat'].forEach((a) => doc.body.removeAttribute(a)); } catch { /* gone already */ }
}

/** The game itself is what you see, not one of Steam's pages. */
export const overGame = () => { try { return runningIds().length > 0 && currentPath().startsWith('/apprunning'); } catch { return runningIds().length > 0; } };

/**
 * The panel is a window of its own and can't blur what lies below it. So the page itself has two panes of blurred glass, exactly under
 * the bar with the icons and the page. They stay where they were last time, so that they are right from the first moment.
 */
export interface Pane { right: number; top: number; width: number; height: number; round: string }
let panes: Pane[] = [], round = -1;
/** The glass goes together with what stands on it. */
function fadeAway(box: HTMLElement) {
  if (box.dataset.gone) return;
  if (!getSettings().animations || overGame()) { box.remove(); return; }
  box.dataset.gone = '1';
  box.id = `${PANES}-gone`;
  Array.from(box.children).forEach((x) => x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-out', fill: 'forwards' }));
  window.setTimeout(() => box.remove(), 135);
}
/** Out of sight at once, until they are laid anew. */
export function liftPanes() { try { mainDoc()?.getElementById(PANES)?.remove(); } catch { /* none there */ } }
export const anyPanes = () => panes.length > 0;
/** With the games at the top of Home the panels stand below them: where that is, in the page. 0 everywhere else. */
export function belowGames(broad = false): number {
  const doc = mainDoc(), row = doc?.querySelector('.scs-above .scs-row');
  if (!row || overGame() || !/^\/library(\/home)?\/?$/.test(currentPath(doc!))) return 0;
  // The selected one is taller, which only matters once it stands above the panel; with a chat that is much wider.
  const wide = doc!.documentElement.clientWidth, ends = Array.from(row.querySelectorAll('.scs-tile')).map((x) => ({ b: x.getBoundingClientRect(), on: x.classList.contains('scs-sel') })).filter(({ b, on }) => b.height > 20 && b.left < wide && (!on || b.right > wide * (broad ? 0.4 : 0.72))).map(({ b }) => b.bottom);
  return ends.length ? Math.max(...ends) : 0;
}

/**
 * With `next`, in a new place; "now" at once, without moving there, "grow" to a quite different size. Steam is busy for a good tenth of a second
 * while it builds a chat, and only what the graphics card does by itself goes on then: so the glass has its new size at once and is only scaled.
 */
export function layPanes(next?: Pane[], how?: 'now' | 'grow') {
  if (next) panes = next;
  const doc = mainDoc();
  if (!doc?.body) return;
  let box = doc.getElementById(PANES);
  if (!doc.body.hasAttribute('data-scs-side') || overGame()) { if (box) fadeAway(box); return; }
  if (!box) box = doc.body.appendChild(Object.assign(doc.createElement('div'), { id: PANES }));
  if (round !== getSettings().corner) { round = getSettings().corner; box.replaceChildren(); } // the blur would keep its old corners
  while (box.children.length > panes.length) box.lastElementChild!.remove();
  while (box.children.length < panes.length) box.appendChild(doc.createElement('div'));
  const grow = how === 'grow' && getSettings().animations;
  panes.forEach((p, i) => { const css = `right:${px(p.right)};top:${px(p.top)};width:${px(p.width)};height:${px(p.height)};border-radius:${p.round}`; const el = box!.children[i] as HTMLElement; if (el.dataset.at !== css) {
    const a = grow && el.dataset.at ? el.getBoundingClientRect() : null;
    el.dataset.at = css; el.style.cssText = css + (how ? ';transition:none' : '');
    if (!a?.width) return;
    const b = el.getBoundingClientRect();
    el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 280, easing: CURVE });
  } });
}
