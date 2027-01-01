/**
 * Turns the Steam menu into a card that floats below the bar, like Quick Access. The menu is moved and clipped as a whole, and made a
 * touch smaller to make room for the gap beside it, so nothing in it can be cut off at the sides.
 * Self-contained: it is sent into the menu's own window as text.
 */
export function floatMenu(doc: Document, shell: HTMLElement, rows: Element[], alone: boolean): string {
  const PANEL = 'data-scs-panel';
  const win = doc.defaultView as any;
  const u = win.innerHeight / 720;
  const was = shell.getAttribute(PANEL);
  shell.removeAttribute(PANEL); // measured the way Steam placed it
  const box = shell.getBoundingClientRect();
  const size = `${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)} ${Math.round(box.top)}, window ${win.innerWidth}x${win.innerHeight}`;
  if (box.height < 200 || box.width < 100) { if (was !== null) shell.setAttribute(PANEL, was); return `too small, ${size}`; }
  let top = Infinity, bottom = -Infinity;
  Array.from(shell.querySelectorAll('*')).forEach((el) => {
    const shown = /^(svg|img|button|input)$/i.test(el.tagName) || rows.indexOf(el) >= 0 || Array.from(el.childNodes).some((n) => n.nodeType === 3 && !!(n.textContent || '').trim());
    if (!shown || el.closest('style, script') || (el.parentElement && el.parentElement.closest('svg'))) return;
    const b = el.getBoundingClientRect();
    const s = win.getComputedStyle(el);
    if (b.width < 2 || b.height < 2 || s.visibility === 'hidden' || Number(s.opacity) < 0.05 || b.bottom <= box.top || b.top >= box.bottom) return;
    top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom);
  });
  if (!(bottom > top)) { if (was !== null) shell.setAttribute(PANEL, was); return `nothing in it, ${size}`; }
  const pad = 14 * u, edge = 24 * u;
  const from = Math.max(0, top - box.top - pad), to = Math.min(box.height, bottom - box.top + pad);
  // Never past where the menu ended before: Steam slides it out by its own width, and nothing may stay behind on the screen.
  const scale = Math.min(1, (box.width - edge) / box.width, (win.innerHeight - 2 * edge) / (to - from));
  const tall = (to - from) * scale;
  // Level with Quick Access where there is room for that.
  const at = Math.max(edge, Math.min(0.1 * win.innerHeight, win.innerHeight - edge - tall));
  const n = (x: number) => Math.round(x * 100) / 100;
  const set = (name: string, value: string) => { if (shell.style.getPropertyValue(name) !== value) shell.style.setProperty(name, value); };
  set('--scs-card', `inset(${n(from)}px 0px ${n(box.height - to)}px 0px round var(--scs-corner))`);
  set('--scs-move', `${n(edge)}px ${n(at - box.top - from * scale)}px`);
  set('--scs-size', String(Math.round(scale * 1000) / 1000));
  // Rows as wide as the menu get some air at both sides.
  const wide = rows.length > 0 && rows[0].getBoundingClientRect().width > box.width - 16 * u;
  doc.querySelectorAll('[' + PANEL + ']').forEach((el) => el.removeAttribute(PANEL));
  shell.setAttribute(PANEL, wide ? 'wide' : '');
  // Backgrounds that Steam draws beside the menu instead of around it would still show its old, full height.
  doc.querySelectorAll('[data-scs-corner], [data-scs-flat~="own"], [data-scs-behind]').forEach((el) => {
    const b = el.getBoundingClientRect();
    const beside = !shell.contains(el) && !el.closest('[data-scs-quick], [data-scs-dialog], [data-scs-menu]') && b.left < box.left + box.width && b.left + b.width <= box.left + box.width + 8;
    if (beside) el.setAttribute('data-scs-behind', ''); else el.removeAttribute('data-scs-behind');
  });
  // Only a window that holds nothing but the menu may lose its own background.
  if (alone) doc.documentElement.setAttribute('data-scs-clear', '');
  return `card, ${size}`;
}

export const menuCardCss = () => `
[data-scs-panel]:not(#scs):not(#scs):not(#scs) { background: var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; clip-path: var(--scs-card) !important; transform-origin: 0 0 !important;
  translate: var(--scs-move) !important; scale: var(--scs-size) !important; opacity: var(--scs-fade, 1) !important; transition: opacity .14s ease-out !important; border-color: transparent !important; box-shadow: none !important; border-radius: 0 !important; }
[data-scs-panel]:not(#scs):not(#scs):not(#scs) :is([data-scs-bar], [data-scs-flat]) { background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
[data-scs-behind]:not(#scs):not(#scs):not(#scs) { background: transparent !important; box-shadow: none !important; border-color: transparent !important; }
[data-scs-panel="wide"] [data-scs-row]:not(#scs):not(#scs) { clip-path: inset(1px 10px round calc(10px * var(--scs-k, 1))) !important; }
[data-scs-panel="wide"] [data-scs-dot]:not(#scs):not(#scs) { translate: 13px 0; }
`;
