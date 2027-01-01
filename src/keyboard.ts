import { screenLight } from './ambient';

/*
 * Steam's on-screen keyboard as glass. Only paint: keys, layouts and typing stay Steam's. A keyboard theme picked in Steam's settings
 * is left as it is. The names used here (data-key, Layout_…) are written out in Steam's page and don't change with its updates.
 */
const WIDE = ['Backspace', 'Tab', 'CapsLock', 'Shift', 'VKPaste', 'VKClose', 'Control', 'Alt', 'ArrowLeft', 'ArrowRight'].map((k) => `[data-key="${k}"]`).join(', ');
export function keyboardCss(): string {
  const id = ':not(#scs):not(#scs):not(#scs)', board = `[class*="Layout_"].DefaultTheme${id}`, face = '> div';
  return `
/* Steam moves the page up for the keyboard, so nothing lies behind it: it gets the same light as Settings and the Library. */
.DefaultTheme${id}:has(> .DefaultTheme[class*="Layout_"]) { background: ${screenLight('bottom')} !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.12) !important; }
${board} { background: none !important; border: 0 !important; box-shadow: none !important; }
${board} [data-key] ${face} { background: rgba(255,255,255,.12) !important; border: 0 !important; border-radius: calc(12px * var(--scs-k, 1)) !important; color: #fff !important; box-shadow: none !important; }
${board} [data-key]:is(${WIDE}, [data-key^="SwitchKeys"]) ${face} { background: rgba(255,255,255,.06) !important; }
${board} [data-key="Enter"] ${face} { background: rgba(255,255,255,.92) !important; color: #15171f !important; } ${board} [data-key="Enter"] ${face} > span { color: #15171f !important; font-weight: 600; }
${board} [data-key].gpfocus ${face} { background: rgba(255,255,255,.32) !important; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.8) !important; } ${board} [data-key].gpfocus ${face} span { color: #fff !important; }
${board} [data-key="Enter"].gpfocus ${face} { background: #fff !important; box-shadow: 0 0 0 2px rgba(18,16,26,.7), 0 0 0 4px #fff !important; } ${board} [data-key="Enter"].gpfocus ${face} span { color: #15171f !important; }`;
}
