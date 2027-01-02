import { changes, every } from './guard';
import { report } from './report';
import { onPower, powerNow } from './power';
import { getSettings, onSettings } from './settings';
import { currentPath } from './steam';

/*
 * Keeps Home cool. Whatever moves there makes Steam draw the whole screen again, and at 4K every blur in it is worked out anew each
 * time, also one that can't be seen.
 *  - Steam keeps blurs as large as the screen around with no opacity, for its menus and questions. They have none until they are shown.
 *  - After a while without a hand on the controller, the slow movements rest as well, unless they are to keep moving: that is for Home only.
 *  - And for as long as there is a reason to hold back (power.ts).
 */
/*
 * The zoom and the glow move in small steps, and each step has the whole screen drawn. So they take them at the same moments: one beat for
 * both, 15 in a second. Their lengths are whole numbers of it, and `inTime` puts them on it, also after they have rested.
 */
const BEAT = 1000 / 15;
export const ZOOM_STEPS = 82, ZOOM = Math.round(BEAT * 4 * ZOOM_STEPS * 100) / 100, PULSE_STEPS = 7, PULSE = Math.round(BEAT * 4 * PULSE_STEPS * 100) / 100;
/** How far to move a start so that it falls on the beat. */
export const offBeat = (start: number) => Math.round(start / BEAT) * BEAT - start;
function inTime(doc: Document) {
  (doc as any).getAnimations?.().forEach((a: any) => {
    if (!/^scs-(breathe|pulse)$/.test(a.animationName ?? '') || a.playState !== 'running' || a.pending || a.startTime === null) return;
    const by = offBeat(a.startTime + (a.effect?.getTiming?.().delay ?? 0));
    if (Math.abs(by) > 2) a.startTime += by;
  });
}
const HIDDEN = 'data-scs-unseen', IDLE = 'data-scs-idle';
const AFTER = 15_000;
/** With a battery nothing moves by itself at all: on Home that alone took as much power as all the rest. */
const CALM = 'data-scs-calm';

export function watchRest(doc: Document): () => void {
  const win = doc.defaultView as any;
  const held = new Map<Element, MutationObserver>();
  const free = (el: Element) => { el.removeAttribute(HIDDEN); held.get(el)?.disconnect(); held.delete(el); };
  const blurs = (el: Element, p?: string) => { const s = win.getComputedStyle(el, p); return (!p || !/^(none|normal)$/.test(s.content)) && !!s.backdropFilter && s.backdropFilter !== 'none'; };
  const unseen = (el: Element) => { for (let e: Element | null = el; e && e !== doc.body; e = e.parentElement) if (Number(win.getComputedStyle(e).opacity) === 0) return e; return null; };
  const other = changes(doc, 3);
  const look = () => {
    if (doc.visibilityState === 'hidden' || doc.body.hasAttribute(IDLE)) return; // nothing is drawn, or nothing has changed
    held.forEach((_, el) => { if (!el.isConnected || !unseen(el)) free(el); });
    if (!other()) return;
    const wide = win.innerWidth * 0.25;
    doc.querySelectorAll('div').forEach((el) => {
      if (el.getBoundingClientRect().width < wide || held.has(el) || el.closest('[class*="scs-"]') || !(blurs(el) || blurs(el, '::before') || blurs(el, '::after'))) return;
      const by = unseen(el);
      if (!by) return;
      // Anything that could bring it into sight gives it back at once, before it is drawn again.
      const seen = new win.MutationObserver(() => free(el));
      for (let e: Element | null = el; e; e = e === by ? null : e.parentElement) seen.observe(e, { attributes: true, attributeFilter: ['class', 'style'] });
      held.set(el, seen);
      el.setAttribute(HIDDEN, '');
    });
    report('Unseen blurs at rest', String(held.size));
  };
  const timer = every(win, 'home', look, 3000);
  look();
  let last = Date.now();
  const moves = () => getSettings().power === 'full' || (getSettings().keepMoving && currentPath(doc).startsWith('/library/home'));
  const settle = () => {
    const { rest, calm } = powerNow(), idle = rest || (Date.now() - last > AFTER && !moves());
    if (doc.body.hasAttribute(CALM) !== calm) doc.body.toggleAttribute(CALM, calm);
    if (doc.body.hasAttribute(IDLE) !== idle) doc.body.toggleAttribute(IDLE, idle);
    if (!idle) inTime(doc);
  };
  settle();
  const begun = (e: AnimationEvent) => { if (/^scs-(breathe|pulse)$/.test(e.animationName)) inTime(doc); };
  doc.addEventListener('animationstart', begun, true);
  const changed = onSettings(() => { settle(); look(); }), held2 = onPower(settle);
  const used = () => { last = Date.now(); if (doc.body.hasAttribute(IDLE)) settle(); };
  const HEARD = ['vgp_onbuttondown', 'vgp_ondirection', 'vgp_onfocus', 'mousemove', 'keydown', 'touchstart'];
  HEARD.forEach((n) => doc.addEventListener(n, used, { capture: true, passive: true }));
  const idle = every(win, 'home', settle, 5000);
  return () => {
    clearInterval(timer); clearInterval(idle); win.clearInterval(timer); win.clearInterval(idle);
    HEARD.forEach((n) => doc.removeEventListener(n, used, true));
    [...held.keys()].forEach(free); doc.body.removeAttribute(IDLE); doc.body.removeAttribute(CALM); changed(); held2(); doc.removeEventListener('animationstart', begun, true);
  };
}

/** A soft wave in small steps: as smooth to the eye when little changes at a time, for a quarter of the drawing. */
export const inSteps = (name: string, css: (k: number) => string, perPart: number) => {
  const at = [0, 0.146, 0.5, 0.854, 1]; // slow at both ends
  return `@keyframes ${name} { ${at.map((k, i) => `${i * 25}% { ${css(k)}; animation-timing-function: steps(${perPart}); }`).join(' ')} }`;
};
export const restCss = `
body[${CALM}] .scs-hero.scs-ready:not(#scs):not(#scs) { animation: scs-in .2s ease-out !important; will-change: auto; }
body[${CALM}] :is(.scs-halo-box, .scs-glow-box):not(#scs):not(#scs) { animation: none !important; will-change: auto; }
[${HIDDEN}]:not(#scs):not(#scs):not(#scs):not(#scs), [${HIDDEN}]:not(#scs):not(#scs):not(#scs):not(#scs)::before, [${HIDDEN}]:not(#scs):not(#scs):not(#scs):not(#scs)::after { backdrop-filter: none !important; }
body:is([${IDLE}], [data-scs-side], :has(.scs-clock)) .scs-hero.scs-ready:not(#scs):not(#scs) { animation-play-state: running, paused !important; }
body:is([${IDLE}], [data-scs-side], :has(.scs-clock)) :is(.scs-halo-box, .scs-glow-box):not(#scs):not(#scs) { animation-play-state: paused !important; }`;
