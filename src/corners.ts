/**
 * Rounds the free side of a menu that stands against the edge of the screen. Steam builds such a menu from several filled
 * boxes, so every one that reaches one of the two outer corners gets it. Self-contained: it is also sent into the
 * Steam menu's own window as text.
 */
export function roundWindow(doc: Document, root: Element, side: 'left' | 'right') {
  const CORNER = 'data-scs-corner', CLEAR = 'data-scs-clear';
  const win = doc.defaultView as any;
  const screen = Math.max(win.innerWidth, win.screen ? win.screen.width : 0);
  const filled = (el: Element) => {
    if ((el.getAttribute('data-scs-flat') || '').includes('own') || el.hasAttribute('data-scs-bar')) return true; // painted, if only faintly
    const s = win.getComputedStyle(el);
    const n = (s.backgroundColor.match(/[\d.]+/g) || []).map(Number);
    return (s.backgroundImage !== 'none' && !s.backgroundImage.includes('url(')) || (n.length === 3 || n[3] > 0.35);
  };
  const boxes: { el: Element; box: DOMRect }[] = [];
  [root].concat(Array.from(root.querySelectorAll('div, header, footer, section, nav')).slice(0, 1200)).forEach((el) => {
    if (el === doc.body || el.closest('[data-scs-row], [data-scs-dialog], [data-scs-menu], .scs-layer')) return;
    const box = el.getBoundingClientRect();
    const large = (box.height > win.innerHeight * 0.2 && box.width > 30) || (box.width > 150 && box.height > 20);
    if (large && box.width < screen * 0.9 && filled(el)) boxes.push({ el, box });
  });
  const old = new Set(Array.from(root.querySelectorAll('[' + CORNER + ']')).concat(root.hasAttribute(CORNER) ? [root] : []));
  const tallest = Math.max(0, ...boxes.map((b) => b.box.height));
  if (tallest > win.innerHeight * 0.4) {
    const at = (b: { box: DOMRect }) => (side === 'left' ? b.box.left : b.box.right);
    const tall = boxes.filter((b) => b.box.height > tallest * 0.9);
    const edge = side === 'left' ? Math.min(...tall.map(at)) : Math.max(...tall.map(at));
    const outer = boxes.filter((b) => Math.abs(at(b) - edge) < 2.5);
    const top = Math.min(...outer.map((b) => b.box.top));
    const bottom = Math.max(...outer.map((b) => b.box.bottom));
    outer.forEach(({ el, box }) => {
      const value = [box.top - top < 2.5 ? 'top-' + side : '', bottom - box.bottom < 2.5 ? 'bottom-' + side : ''].filter(Boolean).join(' ');
      if (!value) return;
      old.delete(el);
      if (el.getAttribute(CORNER) !== value) el.setAttribute(CORNER, value);
    });
    // The page behind must not fill the corners in again. Only in a window that holds nothing but this menu.
    const page = doc.documentElement;
    if (win.innerWidth < screen * 0.6 && (filled(doc.body) || filled(page)) && outer.some((b) => b.box.height > win.innerHeight * 0.7)) page.setAttribute(CLEAR, '');
  }
  old.forEach((el) => el.removeAttribute(CORNER));
}

export const clearCorners = (doc: Document) => {
  doc.querySelectorAll('[data-scs-corner]').forEach((el) => el.removeAttribute('data-scs-corner'));
  doc.documentElement.removeAttribute('data-scs-clear');
};

export const cornerCss = () => `
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((c) => `[data-scs-corner~="${c}"]:not(#scs):not(#scs):not(#scs) { border-${c}-radius: var(--scs-corner) !important; }`).join('\n')}
[data-scs-clear]:not(#scs):not(#scs):not(#scs), [data-scs-clear] > body:not(#scs):not(#scs):not(#scs) { background: transparent !important; }
`;
