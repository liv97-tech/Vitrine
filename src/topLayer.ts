/**
 * Lifts an element into the browser's top layer, where nothing around it can clip, move or shrink it. Steam's dialogs
 * and menus sit in boxes that would otherwise do all three. False if this Steam's browser is too old for it.
 */
export function lift(el: HTMLElement): boolean {
  const p = el as any;
  if (typeof p.showPopover !== 'function') return false;
  try {
    el.setAttribute('popover', 'manual');
    p.showPopover();
    return true;
  } catch {
    el.removeAttribute('popover');
    return false;
  }
}
export const lower = (el: Element) => el.removeAttribute('popover');

/** For browsers without a top layer: stops the boxes around `inner` from holding on to it. */
export const release = (inner: string) => `
*:has(${inner}):not(#scs) { transform: none !important; translate: none !important; scale: none !important; rotate: none !important;
  transform-style: flat !important; filter: none !important; backdrop-filter: none !important; perspective: none !important;
  contain: none !important; container-type: normal !important; content-visibility: visible !important; clip-path: none !important; will-change: auto !important; }
`;

/**
 * Steam darkens everything behind its dialogs. A glass menu brings its own, lighter shade and needs the colours behind it, so Steam's
 * is taken away while the menu is open. Returns what puts it back.
 */
export function undim(layer: HTMLElement): () => void {
  const doc = layer.ownerDocument;
  const win = doc.defaultView!;
  const cleared = new Map<HTMLElement, [string, string][]>();
  const shade = (el: Element) => {
    const s = win.getComputedStyle(el);
    const alpha = /rgba\(.*[, ]([\d.]+)\)$/.exec(s.backgroundColor)?.[1];
    return (!!alpha && Number(alpha) > 0) || (s.backdropFilter && s.backdropFilter !== 'none');
  };
  const clear = (el: HTMLElement) => {
    if (cleared.has(el)) return;
    const names = ['background-color', 'backdrop-filter'];
    cleared.set(el, names.map((n) => [n, el.style.getPropertyValue(n)]));
    el.style.setProperty(names[0], 'transparent', 'important');
    el.style.setProperty(names[1], 'none', 'important');
  };
  const look = () => {
    for (let at = layer.parentElement; at && at !== doc.body; at = at.parentElement) {
      if (at.querySelector('#header, #Footer, .scs-home')) return; // from here on it is Steam's page itself
      if (shade(at)) clear(at);
      Array.from(at.parentElement?.children ?? []).forEach((x) => {
        const b = x.getBoundingClientRect();
        const el = x as HTMLElement;
        if (el !== at && !el.childElementCount && !el.textContent && b.width >= win.innerWidth * 0.98 && b.height >= win.innerHeight * 0.98
          && !el.closest('.scs-home') && /^div$/i.test(el.tagName) && shade(el)) clear(el);
      });
    }
  };
  look();
  const timers = [60, 200].map((ms) => win.setTimeout(look, ms));
  return () => {
    timers.forEach((t) => win.clearTimeout(t));
    cleared.forEach((was, el) => was.forEach(([n, v]) => (v ? el.style.setProperty(n, v) : el.style.removeProperty(n))));
  };
}
