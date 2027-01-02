import { screenLight } from './ambient';
import { later, observe } from './guard';
import { CURVE } from './motion';
import { keysGone } from './quickCard';
import { getSettings } from './settings';

/*
 * Steam's on-screen keyboard as glass. Only paint: keys, layouts and typing stay Steam's. A keyboard theme picked in Steam's settings
 * is left as it is. The names used here (data-key, Layout_…) are written out in Steam's page and don't change with its updates.
 */
const WIDE = ['Backspace', 'Tab', 'CapsLock', 'Shift', 'VKPaste', 'VKClose', 'Control', 'Alt', 'ArrowLeft', 'ArrowRight'].map((k) => `[data-key="${k}"]`).join(', ');
/** Put back into the page, its own way in would start again. */
const keysOut = `@keyframes scs-keys-out { to { transform: translateY(100%); opacity: 0; } } .scs-keys-gone, .scs-keys-gone * { transition: none !important; } .scs-keys-gone * { animation: none !important; }`;
export function keyboardCss(): string {
  const id = ':not(#scs):not(#scs):not(#scs)', board = `[class*="Layout_"].DefaultTheme${id}`, face = '> div';
  return `
${keysOut}
/* Steam moves the page up for the keyboard, so nothing lies behind it: it gets the same light as Settings and the Library. */
.DefaultTheme${id}:has(> .DefaultTheme[class*="Layout_"]) { background: ${screenLight('bottom')} !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.12) !important; }
${board} { background: none !important; border: 0 !important; box-shadow: none !important; }
${board} [data-key] ${face} { background: rgba(255,255,255,.12) !important; border: 0 !important; border-radius: calc(12px * var(--scs-k, 1)) !important; color: #fff !important; box-shadow: none !important; }
${board} [data-key]:is(${WIDE}, [data-key^="SwitchKeys"]) ${face} { background: rgba(255,255,255,.06) !important; }
${board} [data-key="Enter"] ${face} { background: rgba(255,255,255,.92) !important; color: #15171f !important; } ${board} [data-key="Enter"] ${face} > span { color: #15171f !important; font-weight: 600; }
${board} [data-key].gpfocus ${face} { background: rgba(255,255,255,.32) !important; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.8) !important; } ${board} [data-key].gpfocus ${face} span { color: #fff !important; }
${board} [data-key="Enter"].gpfocus ${face} { background: #fff !important; box-shadow: 0 0 0 2px rgba(18,16,26,.7), 0 0 0 4px #fff !important; } ${board} [data-key="Enter"].gpfocus ${face} span { color: #15171f !important; }`;
}

const LEAVING = 'scs-keys-gone', OUT = 200;
/** Steam's keyboard slides in, but is gone from one picture to the next. What Steam has taken out of the page is shown a moment longer, on its way down. */
export function watchKeyboard(doc: Document): () => void {
  const win = doc.defaultView as any;
  if (!win) return () => {};
  const clear = () => doc.querySelectorAll(`.${LEAVING}`).forEach((x) => x.remove());
  const ofKeys = (x: Node): x is HTMLElement => x.nodeType === 1 && !(x as Element).classList.contains(LEAVING) && !!(x as Element).querySelector('[class*="Layout_"] [data-key]');
  const seen = observe(win, 'dialogs', (list) => {
    for (const c of list) {
      if (Array.from(c.addedNodes).some((x) => x.nodeType === 1 && !(x as Element).classList.contains(LEAVING) && !(x as Element).matches('#Footer') && (x as HTMLElement).offsetHeight > 80 * win.innerHeight / 720 && (x as HTMLElement).offsetHeight < win.innerHeight * 0.6)) clear(); // opened again meanwhile
      const k = Array.from(c.removedNodes).find(ofKeys) as HTMLElement | undefined;
      if (!k || k.isConnected) continue;
      keysGone();
      if (!getSettings().animations) continue;
      clear();
      const gone = doc.createElement('div');
      gone.className = LEAVING; gone.setAttribute('aria-hidden', 'true');
      gone.style.cssText = `position:fixed;left:0;right:0;bottom:0;z-index:9999;pointer-events:none;overflow:hidden;animation:scs-keys-out ${OUT}ms ${CURVE} forwards`;
      k.querySelectorAll('.gpfocus').forEach((x) => x.classList.remove('gpfocus', 'gpfocuswithin'));
      gone.append(k); (c.target as Element).append(gone);
      later(win, 'dialogs', () => gone.remove(), OUT + 20);
    }
  });
  // It comes and goes in the box that also holds the page, a few levels below the top of it.
  for (let x: Element | null = doc.querySelector('.BasicUI'), i = 0; x && i < 4; i++) {
    seen.observe(x, { childList: true });
    x = Array.from(x.children).find((y) => (y as HTMLElement).offsetHeight >= win.innerHeight * 0.9) ?? null;
  }
  return () => { seen.disconnect(); clear(); };
}
