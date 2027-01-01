import { useCallback, useEffect, useRef } from 'react';

/**
 * Keeps what is selected in view by sliding the content, not by scrolling: Steam scrolls boxes itself while it follows the
 * selection, and the two would pull against each other.
 */
export function useFollow() {
  const view = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  // The room there is, without the margins that only exist for glow to fade out in.
  const space = (v: HTMLElement) => { const s = getComputedStyle(v); return v.clientHeight - (parseFloat(s.paddingTop) || 0) - (parseFloat(s.paddingBottom) || 0); };
  const move = useCallback((to: number) => {
    if (!view.current || !inner.current) return;
    at.current = Math.max(0, Math.min(to, inner.current.offsetHeight - space(view.current)));
    inner.current.style.transform = `translateY(${-at.current}px)`;
  }, []);
  // When the content gets shorter, what is left must not stay pushed out of view.
  useEffect(() => {
    if (!inner.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => { if (at.current) move(at.current); });
    watch.observe(inner.current);
    return () => watch.disconnect();
  }, []);
  const follow = useCallback((el: HTMLElement | null | undefined) => {
    if (!el || !view.current || !inner.current?.contains(el)) return;
    let top = 0;
    for (let x: HTMLElement | null = el; x && x !== inner.current; x = x.offsetParent as HTMLElement | null) top += x.offsetTop;
    const room = space(view.current), air = Math.min(room * 0.08, Math.max(0, (room - el.offsetHeight) / 2));
    if (top - air < at.current) move(top - air);
    else if (top + el.offsetHeight + air > at.current + room) move(top + el.offsetHeight + air - room);
  }, []);
  const onWheel = useCallback((e: { deltaY: number }) => move(at.current + e.deltaY), []);
  return { view, inner, follow, move, onWheel };
}
