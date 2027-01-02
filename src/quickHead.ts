import { getFocusNavController } from '@decky/ui';
import { classesOf } from './classes';

/*
 * Decky's page of a plugin: its name stays at the top while the rows go by behind it. There is nothing but clear glass behind the name, so the two were one on top of
 * the other. A row now gets blurred and fades as it comes up to the name. Done with animations that stand still: they change nothing in the page, so nobody who
 * watches it for changes is woken with every step of the wheel.
 */
const SOFT = 30, BLUR = 3; // over how many px it goes, and how blurred it gets

/** How much of a row is left, from 1 (all of it) to 0, by where its middle is below the line the name ends at. */
export const leftOf = (top: number, height: number, line: number) => Math.max(0, Math.min(1, (top + Math.min(height / 2, 24) - line + 10) / SOFT));

/** The name: near the top of the list, though Decky puts something before it on a plugin's page. */
const nameIn = (list: Element, win: Window, deep = 4): HTMLElement | null => {
  const near = Array.from(list.children).slice(0, 3);
  for (const x of near) if (win.getComputedStyle(x).position === 'sticky') return x as HTMLElement;
  for (const x of deep ? near : []) { const y = nameIn(x, win, deep - 1); if (y) return y; }
  return null;
};

/** The single rows near the line, whatever they are wrapped in. */
function rowsAt(box: Element, line: number, win: Window, out: [HTMLElement, DOMRect][]) {
  for (const x of Array.from(box.children)) {
    const b = x.getBoundingClientRect();
    if (!b.height) { if (x.childElementCount) rowsAt(x, line, win, out); continue; }
    if (b.bottom < line - 160) continue;
    if (b.top > line + SOFT) break;
    if (win.getComputedStyle(x).position === 'sticky') continue; // the picture in Help looks after itself
    if (b.height > 96 && x.childElementCount) rowsAt(x, line, win, out); else out.push([x as HTMLElement, b]);
  }
}

export function watchHead(doc: Document): () => void {
  const win = doc.defaultView!, held = new Map<HTMLElement, { a: Animation; k: number }>();
  let asked = 0, list: Element | null = null, name: HTMLElement | null = null;
  const free = (x: HTMLElement) => { held.get(x)?.a.cancel(); held.delete(x); };
  const look = () => {
    asked = 0;
    const now = new Set<HTMLElement>();
    if (name && list!.scrollTop > 0) {
      const line = name.getBoundingClientRect().bottom, rows: [HTMLElement, DOMRect][] = [];
      for (let x = name.nextElementSibling; x; x = x.nextElementSibling) rowsAt({ children: [x] } as unknown as Element, line, win, rows);
      for (const [x, b] of rows) {
        const k = Math.round(leftOf(b.top, b.height, line) * 20) / 20;
        if (k === 1) continue;
        now.add(x);
        if (held.get(x)?.k === k) continue;
        const to = { filter: `blur(${((1 - k) * BLUR).toFixed(1)}px) opacity(${k})` }, had = held.get(x);
        if (had) { (had.a.effect as KeyframeEffect).setKeyframes([to, to]); had.k = k; } else { const a = x.animate([to, to], { duration: 1, fill: 'both' }); a.pause(); held.set(x, { a, k }); }
      }
    }
    for (const x of Array.from(held.keys())) if (!now.has(x)) free(x);
  };
  const on = (e: Event) => {
    const t = e.target as Element;
    if (t?.nodeType !== 1) return;
    if (t !== list || !name?.isConnected) { const found = nameIn(t, win); if (!found) return; list = t; name = found; }
    asked ||= win.requestAnimationFrame(look);
  };
  doc.addEventListener('scroll', on, true);
  return () => { doc.removeEventListener('scroll', on, true); win.cancelAnimationFrame(asked); Array.from(held.keys()).forEach(free); };
}

/* Decky's back arrow is for a mouse or a finger. With a controller or a keyboard B and Esc go back, and the selection kept landing on it halfway up the list. */
export const NO_ARROW = 'data-scs-noarrow';
export function arrowCss(): string {
  const title = classesOf('quick')?.('Title');
  return title ? `[${NO_ARROW}] [id^="quickaccess_content"] ${title}.Focusable > .DialogButton:first-child:not(:last-child) { display: none !important; }` : '';
}
export function watchArrow(doc: Document): () => void {
  const root = doc.documentElement; let nav: any = null; try { nav = getFocusNavController(); } catch { /* it stays */ }
  // Steam's numbers: 1 controller, 2 keyboard; 3 to 6 mouse, touch and the two trackpads. Unknown: it stays.
  const look = () => { let by = 0; try { by = nav?.NavigationSource?.Value?.eActivationSourceType ?? 0; } catch { /* it stays */ } root.toggleAttribute(NO_ARROW, by === 1 || by === 2); };
  let sub: any = null; try { sub = nav?.NavigationSource?.Subscribe?.(look); } catch { /* it stays */ }
  if (sub) look();
  return () => { try { sub?.Unsubscribe?.(); } catch { /* already gone */ } root.removeAttribute(NO_ARROW); };
}
