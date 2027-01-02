/*
 * Puts the options menu next to what it was opened from: the three dots in the game hub, a game on Home or a cover in the Library. Without
 * any of them in sight it stays in the middle of the screen, where it always fits.
 */
const GAP = 10, EDGE = 12, OVER = 12; // OVER: starting level with the covers, its rounder corner would let the next one peek out
export type Box = { left: number; top: number; right: number; bottom: number };

/** Left and top of a menu this large, never higher than `view.top`: there are the clock and the bar. Below or above a game on Home, beside anything else. */
export function spotFor(from: Box, w: number, h: number, view: { w: number; h: number; top?: number }, beside: boolean): [number, number] {
  const TOP = view.top ?? EDGE;
  const into = (v: number, size: number, all: number, first: number) => Math.max(first, Math.min(v, all - EDGE - size));
  if (!beside) {
    if (from.bottom + GAP + h <= view.h - EDGE) return [into(from.left, w, view.w, EDGE), from.bottom + GAP];
    if (from.top - GAP - h >= TOP) return [into(from.left, w, view.w, EDGE), from.top - GAP - h];
  }
  const right = from.right + GAP + w <= view.w - EDGE || from.left < view.w - from.right;
  return [into(right ? from.right + GAP : from.left - GAP - w, w, view.w, EDGE), into(beside && from.bottom - from.top < 90 ? (from.top + from.bottom) / 2 - h * 0.35 : from.top - OVER, h, view.h, TOP)];
}

/** True if there is something to grow from. */
export function growFrom(layer: HTMLElement): boolean {
  const doc = layer.ownerDocument, win = doc.defaultView!, panel = layer.querySelector<HTMLElement>('.scs-panel');
  const dots = doc.querySelector('.scs-hub:not(.scs-hub-going) .scs-hub-more'), from = dots ?? doc.querySelector('.scs-tile.scs-sel, .scs-cover[data-scs-main]');
  const b = from?.getBoundingClientRect();
  if (!panel || !b || !b.width || b.right < 0 || b.bottom < 0 || b.left > win.innerWidth || b.top > win.innerHeight) return false;
  // Its full size, whatever the opening animation makes of it at the moment.
  const clock = Math.max(0, ...Array.from(doc.querySelectorAll('.scs-one-time, .scs-dock'), (e) => { const at = (e as HTMLElement).offsetTop + (e as HTMLElement).offsetHeight; return at < win.innerHeight / 4 ? at : 0; }));
  const [x, y] = spotFor(b, panel.offsetWidth, panel.offsetHeight, { w: win.innerWidth, h: win.innerHeight, top: clock + EDGE }, !from!.matches('.scs-tile'));
  const set = (k: string, v: number) => panel.style.setProperty(k, `${Math.round(v)}px`);
  set('--at-x', x); set('--at-y', y);
  set('--from-x', Math.max(0, Math.min(panel.offsetWidth, (b.left + b.right) / 2 - x))); set('--from-y', Math.max(0, Math.min(panel.offsetHeight, (b.top + b.bottom) / 2 - y)));
  return true;
}
