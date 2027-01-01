import { IconName, shapes } from './icons';

export const ICON = 'data-scs-icon';

// Checked in order against the English wording, so the specific ones come first.
const rules: [RegExp, IconName][] = [
  [/\b(artwork|logo|background image)\b/, 'photo'],
  [/\b(remove|delete|clear).*favou?rite/, 'unstar'],
  [/\bfavou?rites?\b/, 'star'],
  [/\buninstall\b|\bdelete\b|\bremove\b.*\b(library|device|account|non.?steam|shortcut)\b/, 'trash'],
  [/\b(controller|steam input|gamepad)\b/, 'gamepad'],
  [/\b(exit|quit|close|stop|cancel)\b/, 'close'],
  [/\b(sleep|suspend)\b/, 'moon'],
  [/\b(restart|reboot)\b/, 'restart'],
  [/\b(sign|log) ?out\b/, 'signout'],
  [/\b(switch|return|go) to desktop\b|\bdesktop mode\b/, 'desktop'],
  [/\b(power|shut ?down)\b/, 'power'],
  [/\bpause\b/, 'pause'],
  [/\b(resume|play|launch|stream|connect)\b/, 'play'],
  [/\bshortcut\b/, 'link'],
  [/\b(browse|local files|folder)\b/, 'folder'],
  [/\bcloud\b/, 'cloud'],
  [/\b(back ?up|restore)\b/, 'save'],
  [/\b(downloads?|install|update|preload)\b/, 'download'],
  [/\b(add to|new collection|collections?|categor\w+)\b/, 'add'],
  [/\bremove\b/, 'remove'],
  [/\b(properties|launch options)\b/, 'sliders'],
  [/\bsettings\b/, 'settings'],
  [/\b(manage|compatibility|tools?)\b/, 'tools'],
  [/\b(unhide|not private|public)\b/, 'eye'],
  [/\b(hide|hidden|private)\b/, 'eyeoff'],
  [/\bachievements?\b/, 'trophy'],
  [/\bguides?\b/, 'book'],
  [/\bnotes?\b/, 'notes'],
  [/\b(browser|web)\b/, 'web'],
  [/\b(friends?|chat|community|discussions?|invite)\b/, 'friends'],
  [/\bnotifications?\b/, 'bell'],
  [/\bsearch\b/, 'search'],
  [/\b(media|screenshots?|recordings?|clips?)\b/, 'photo'],
  [/\b(support|help|report)\b/, 'help'],
  [/\b(switch|move|window)\b/, 'swap'],
  [/\b(account|profile|user)\b/, 'user'],
  [/\bstore\b/, 'store'],
  [/\b(details|game page|view|show)\b/, 'page'],
  [/\blibrary\b/, 'library'],
  [/\bhome\b/, 'home'],
];

const match = (text: string): IconName | undefined => rules.find(([r]) => r.test(text.toLowerCase()))?.[1];
const clean = (s: string) => s.replace(/(\.\.\.|…)\s*$/, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Steam's text in the user's language, back to the names of the translations it came from. */
let reverse: Map<string, string[]> | null = null;
function tokensFor(text: string): string[] {
  const lm = (window as any).LocalizationManager;
  if (!reverse?.size) {
    reverse = new Map();
    for (const map of [lm?.m_mapTokens, lm?.m_mapFallbackTokens]) {
      map?.forEach?.((value: unknown, key: string) => {
        if (typeof value !== 'string' || value.length > 60) return;
        const k = clean(value);
        reverse!.set(k, [...(reverse!.get(k) ?? []), key]);
      });
    }
  }
  return reverse.get(clean(text)) ?? [];
}

const known = new Map<string, IconName | undefined>();

export function iconFor(text: string): IconName | undefined {
  const key = clean(text);
  if (!key) return undefined;
  if (known.has(key)) return known.get(key);
  const tokens = tokensFor(text);
  const english = tokens.map((t) => (window as any).LocalizationManager?.m_mapFallbackTokens?.get?.(t)).filter((s) => typeof s === 'string');
  const names = tokens.map((t) => t.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[#_]/g, ' '));
  let icon: IconName | undefined;
  // Text Steam did not write, such as the name of a collection, gets no icon of its own. Without tables, go by the text.
  for (const s of tokens.length || !reverse?.size ? [...english, key, ...(tokens.length ? names : [])] : []) if ((icon = match(s))) break;
  known.set(key, icon);
  return icon;
}

/** Marks a row with its icon. The icon itself is drawn by CSS, so nothing is added inside Steam's own markup. */
export function setIcon(row: Element, icon: IconName | undefined) {
  if (icon) {
    if (row.getAttribute(ICON) !== icon) row.setAttribute(ICON, icon);
  } else if (row.hasAttribute(ICON)) row.removeAttribute(ICON);
}

const uri = (name: IconName) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'>${shapes[name]}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

/** Defines each picture once; `place` draws it before whatever selector is given. */
export const iconCss = () => (Object.keys(shapes) as IconName[]).map((n) => `[${ICON}="${n}"] { --scs-icon: ${uri(n)}; }`).join('\n');
export const place = (selector: string, size: string, gap: string) => `
${selector}::before { content: "" !important; display: block !important; position: static !important; flex: none; width: ${size}; height: ${size}; margin: 0 ${gap} 0 0;
  background: currentColor !important; -webkit-mask: var(--scs-icon) center / contain no-repeat; mask: var(--scs-icon) center / contain no-repeat;
  opacity: 1; transform: none !important; animation: none !important; border: 0 !important; box-shadow: none !important; }`;
