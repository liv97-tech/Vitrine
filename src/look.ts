import { callable } from '@decky/api';
import { teach } from './classes';
import { FIND, LOOK, NOW } from './lookCss';
import { report } from './report';
import { getSettings, notify, onSettings } from './settings';
import { documents } from './windows';

/*
 * Steam's own pages and menus in Scarlett's look, and its typeface. This was the theme "Scarlett Look" for CSS Loader; now it comes with the
 * plugin. Steam renames its class names now and then. The DeckThemes project keeps a list of what they are called now, which the helper
 * reads; the last answer is remembered, and the names of the day this was written stand in until there is one.
 */
const KEY = 'scarlett-shell-names';
const ask = callable<[string[]], Record<string, string>>('names');
const OLD = /\.([a-z][a-z0-9]*_[\w-]+_[\w-]{5,6})(?![\w-])/g;
const kept = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
let now: Record<string, string> = { ...NOW, ...kept() }, made = '';

const tell = () => { made = ''; FIND.forEach(([group, name, old]) => teach(group, name, now[old] ?? old)); };
tell();

export const lookCss = (): string => (made ||= LOOK.replace(OLD, (all, old) => (now[old] ? `.${now[old]}` : all)));

const wanted = () => [...new Set([...[...LOOK.matchAll(OLD)].map((x) => x[1]), ...FIND.map((x) => x[2])])];
async function refresh() {
  const got = Object.fromEntries(Object.entries(await ask(wanted()) ?? {}).filter(([, v]) => typeof v === 'string' && /^[\w-]+$/.test(v)));
  const fresh = Object.keys(got).filter((k) => got[k] !== now[k]).length;
  report('Names of Steam', `${Object.keys(got).length} known, ${fresh} new`);
  if (!fresh) return;
  now = { ...now, ...got };
  try { localStorage.setItem(KEY, JSON.stringify(got)); } catch { /* asked for again next time */ }
  tell(); notify();
}

/* Inter takes over the name of the typeface Steam asks for everywhere, so icons and code keep their own. Each weight is listed, so that it replaces Steam's. */
const FROM = 'http://127.0.0.1:1337/plugins/Scarlett%20Shell/dist/', ID = 'scarlett-font';
const face = (family: string, weight: number | string, style: string, more = '') => `@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; ${more}font-display: block; src: url("${FROM}InterVariable${style === 'italic' ? '-Italic' : ''}.woff2") format("woff2"); }`;
export const fontCss = ['Motiva Sans', 'Scarlett Sans'].flatMap((family) => ['normal', 'italic'].flatMap((style) => [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => face(family, w, style, 'size-adjust: 96%; ')))).join('\n')
  + '\nbody, button, input, textarea, select { font-family: "Motiva Sans", "Scarlett Sans", Arial, Helvetica, sans-serif !important; }';

/** In all of Steam's windows, also those of desktop mode, the chat and the notifications. */
export function hookLook(): () => void {
  let ended = false;
  const put = () => {
    if (ended) return;
    for (const doc of documents(true).add(document)) try {
      if (!doc.head) continue;
      const has = doc.getElementById(ID), want = getSettings().font;
      if (want && !has) { const s = doc.createElement('style'); s.id = ID; s.textContent = fontCss; doc.head.append(s); } else if (!want) has?.remove();
    } catch { /* a window that is going away */ }
  };
  put();
  const timer = setInterval(put, 4000), stop = onSettings(put);
  let made: any;
  try { made = (window as any).g_PopupManager?.AddPopupCreatedCallback?.(() => { setTimeout(put, 0); setTimeout(put, 300); }); } catch { /* the timer has to do */ }
  const first = setTimeout(() => refresh().catch((e) => report('Names of Steam', String(e))), 2000);
  return () => { ended = true; clearInterval(timer); clearTimeout(first); stop(); try { made?.Unregister?.(); made?.unregister?.(); } catch { /* gone already */ } documents(true).add(document).forEach((d) => d.getElementById(ID)?.remove()); };
}
