import { later, observe } from './guard';
import { classesOf } from './classes';
import { getSettings } from './settings';

/*
 * Switches that can be told apart from across the room: on is filled and bright with a dark knob, off is hollow with a small grey one.
 * Which is which is read from where the knob is, as the names for it change with every Steam and plugins bring switches of their own.
 */
const SWITCH = 'data-scs-onoff'; // "on" or "off", on the rail
const KNOB = 'data-scs-knob';
const NOT = '.scs-layer, .scs-home, .scs-lib, #header, #Footer';

export function watchSwitches(doc: Document): () => void {
  const win = doc.defaultView as any;
  const known = new Map<Element, Element>(); // rail to knob
  const passed = new WeakSet<Element>(); // looked at once while in sight: not every box that can be ticked is a switch

  const round = (el: Element, h: number) => { const r = win.getComputedStyle(el).borderTopLeftRadius as string; return r.endsWith('%') ? parseFloat(r) >= 45 : parseFloat(r) >= h / 2 - 1.5; };
  /** The knob, if this has the shape of a switch: a small pill about twice as wide as high, with one round thing at an end of it. */
  const knobOf = (rail: Element): Element | null => {
    const b = rail.getBoundingClientRect(), u = win.innerHeight / 720;
    if (b.height < 10 * u || b.height > 40 * u || b.width < b.height * 1.35 || b.width > b.height * 2.8 || rail.textContent?.trim() || rail.querySelector('svg, img, input:not([type="checkbox"])') || !round(rail, b.height)) return null;
    const inside = Array.from(rail.querySelectorAll('*')).filter((x) => { const k = x.getBoundingClientRect(); return k.width > b.height * 0.4 && k.width < b.height * 1.25 && Math.abs(k.width - k.height) < 2.5 * u && round(x, k.height); });
    return inside.length === 1 ? inside[0] : null;
  };
  const read = (rail: Element) => {
    const knob = known.get(rail);
    if (!knob || !rail.isConnected || !rail.contains(knob)) { forget(rail); return; }
    const b = rail.getBoundingClientRect(), k = knob.getBoundingClientRect();
    if (!b.width || !k.width) return;
    const off = (k.left + k.width / 2 - b.left - b.width / 2) / b.width;
    if (Math.abs(off) < 0.06) return; // on its way
    const now = off > 0 ? 'on' : 'off';
    if (rail.getAttribute(SWITCH) !== now) rail.setAttribute(SWITCH, now);
  };
  const forget = (rail: Element) => { known.get(rail)?.removeAttribute(KNOB); rail.removeAttribute(SWITCH); known.delete(rail); };

  const find = () => {
    [...known.keys()].forEach((r) => { if (!r.isConnected) known.delete(r); });
    const d = classesOf('dialog');
    const named = d ? Array.from(doc.querySelectorAll(d('ToggleRail'))) : [];
    // Without a name: small empty boxes with a single thing in them.
    const others = Array.from(doc.querySelectorAll('div:not(:empty), button:not(:empty), span:not(:empty)')).filter((x) => x.childElementCount <= 2 && !x.textContent?.trim() && x.getElementsByTagName('*').length <= 4);
    new Set([...named, ...others]).forEach((rail) => {
      if (known.has(rail) || rail.closest(NOT) || rail.parentElement?.closest(`[${SWITCH}]`)) return;
      const knob = knobOf(rail);
      if (!knob) return;
      known.set(rail, knob); knob.setAttribute(KNOB, '');
      read(rail);
    });
  };
  let finding = 0, reading: number[] = [];
  const soon = () => { if (!finding) finding = later(win, 'dialogs', () => { finding = 0; find(); again(); }, 90); };
  // The knob takes a moment to get to the other side.
  const again = () => { if (!known.size || reading.length) return; reading = [30, 110, 240, 420].map((ms, i) => later(win, 'dialogs', () => { if (i === 3) reading = []; [...known.keys()].forEach(read); }, ms)); };
  // A tab Steam only brings into sight adds nothing to the page, but its switches had no size until now.
  let peeking = 0;
  const peek = () => { if (!peeking) peeking = later(win, 'dialogs', () => {
    peeking = 0;
    const unseen = Array.from(doc.querySelectorAll('[role="checkbox"], [role="switch"], [aria-checked]')).some((x) => !x.hasAttribute(SWITCH) && !x.querySelector(`[${SWITCH}]`) && !x.closest(NOT) && x.getBoundingClientRect().width > 0 && !passed.has(x) && !!passed.add(x));
    if (unseen) soon();
  }, 120); };
  const observer = observe(win, 'dialogs', (list?: any) => {
    const all = (list ?? []) as MutationRecord[];
    if (!all.length || all.some((m) => m.type === 'childList')) soon(); else peek();
    if (known.size && all.some((m) => m.type === 'attributes' && [...known.keys()].some((r) => r === m.target || r.contains(m.target) || ((m.target as Element).contains(r) && (m.target as Element).childElementCount < 6)))) again();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'aria-checked', 'data-checked'] });
  win.addEventListener('resize', peek);
  soon();
  return () => { observer.disconnect(); win.clearTimeout(finding); win.clearTimeout(peeking); win.removeEventListener('resize', peek); reading.forEach((t) => win.clearTimeout(t)); [...known.keys()].forEach(forget); };
}

/** The knobs are cut smaller rather than scaled: Steam moves them by a transform, which scaling would change too. */
export function switchCss(): string {
  const at = (v: string) => `[${SWITCH}="${v}"]:not(#scs):not(#scs):not(#scs)`, knob = `[${KNOB}]:not(#scs)`;
  const { pure, liquid } = getSettings();
  // The same light as on all the other glass: brighter at the top, a fine edge of light around it.
  const lit = 'inset 0 1px 1px rgba(255,255,255,.95), inset 0 -1px 1px rgba(255,255,255,.6), inset 0 0 0 1px rgba(255,255,255,.35)';
  const on = pure
    ? '#fff'
    : liquid ? 'linear-gradient(rgba(255,255,255,.5), rgba(255,255,255,.06) 45%, rgba(0,0,0,.08) 58%, rgba(255,255,255,.26)), var(--scs-accent)' : 'var(--scs-accent)';
  const dark = '#15171f';
  const pale = 'rgba(255,255,255,.62)';
  const hollow = liquid ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.38)';
  return `
${at('on')} { background: ${on} !important; }
${at('on')}::before { background: transparent !important; }
${at('on')} { box-shadow: ${liquid && !pure ? lit : 'none'} !important; opacity: 1 !important; }
${at('on')} ${knob} { background: ${dark} !important; box-shadow: none !important; clip-path: circle(40%) !important; opacity: 1 !important; }
${at('off')} { background: ${hollow} !important; box-shadow: ${liquid ? 'none' : 'inset 0 0 0 1.5px rgba(255,255,255,.5)'} !important; opacity: 1 !important; }
${at('off')}::before { background: transparent !important; }
/* Steam lays a filled track of its own between the rail and the knob. */
[${SWITCH}]:not(#scs):not(#scs):not(#scs) :not([${KNOB}]), [${SWITCH}]:not(#scs):not(#scs):not(#scs) :not([${KNOB}])::before, [${SWITCH}]:not(#scs):not(#scs):not(#scs) :not([${KNOB}])::after { background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
${at('off')} ${knob} { background: ${pale} !important; box-shadow: none !important; clip-path: circle(29%) !important; opacity: 1 !important; }
[${SWITCH}]:not(#scs), [${KNOB}]:not(#scs) { transition-duration: .14s !important; }`;
}
