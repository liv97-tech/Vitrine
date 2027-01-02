import { toaster } from '@decky/api';
import { version } from 'own-version';
import { useSyncExternalStore } from 'react';
import { FIRST, NAME } from './ownName';
import { mainDoc } from './quickPanes';
import { report } from './report';
import { getSettings, onSettings } from './settings';

/*
 * New versions from GitHub. This only finds them: Decky downloads the file, checks that it is the very one GitHub lists, and asks before it
 * installs anything, just like with plugins from its own store.
 */
export const VERSION: string = version;
const REPO = 'liv97-tech/Vitrine', TOLD = 'scarlett-shell-told', OFTEN = 6 * 3600_000;
export interface Found { version: string; url: string; hash: string; notes: Note[] }
interface Note { head: boolean; text: string }
let state: { found: Found | null; said: string } = { found: null, said: '' };
const heard = new Set<() => void>();
const tell = (next: typeof state) => { state = next; report('Updates', next.said); heard.forEach((f) => f()); };
export const useUpdate = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => state);

const parts = (v: string) => v.split('.').map(Number);
export const newer = (a: string, b: string) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

const MOST = 14;
/** What is new, from the text of the release: headings and points, as plain words. How to install it by hand isn't needed here. */
export function readNotes(body: unknown): Note[] {
  const all = String(body ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^install\b/i.test(l)).map((l) => {
    const head = /^(#+\s|\*\*[^*]+\*\*:?$)/.test(l), text = l.replace(/^(#+|[-*])\s+/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '');
    return { head, text: text.length > 150 ? `${text.slice(0, 147)}…` : text, point: head || /^[-*]\s/.test(l) };
  });
  const list = (all.some((x) => !x.head && x.point) ? all.filter((x) => x.point) : all).map(({ head, text }) => ({ head, text }));
  const some = list.slice(0, MOST);
  while (some.length && some[some.length - 1].head) some.pop();
  return some;
}

/** Only a release that is complete: the right name, from the right place, and with the sum of its file. */
export function readRelease(r: any): Found | null {
  const v = /^v(\d+\.\d+\.\d+)$/.exec(r?.tag_name ?? '')?.[1];
  const file = v && !r.draft && !r.prerelease && r.assets?.find((a: any) => a?.name === `${NAME}-${v}.zip`);
  const hash = /^sha256:([0-9a-f]{64})$/.exec((file && file.digest) || '')?.[1];
  return v && hash && file.browser_download_url === `https://github.com/${REPO}/releases/download/v${v}/${NAME}-${v}.zip` ? { version: v, url: file.browser_download_url, hash, notes: readNotes(r.body) } : null;
}

export async function lookForUpdate() {
  tell({ ...state, said: 'Looking…' });
  try {
    const answer = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store', credentials: 'omit' });
    if (!answer.ok) throw new Error(`GitHub says ${answer.status}`);
    const got = readRelease(await answer.json());
    if (!got) return tell({ found: null, said: 'The newest release has no file to install' });
    if (!newer(got.version, VERSION)) return tell({ found: null, said: 'This is the newest version' });
    tell({ found: got, said: `${got.version} is ready` });
    if (localStorage.getItem(TOLD) === got.version) return;
    localStorage.setItem(TOLD, got.version);
    toaster.toast({ title: `${NAME} ${got.version} is ready`, body: 'Press here to update', onClick: installUpdate });
  } catch (e) { tell({ ...state, said: `Could not look: ${(e as Error)?.message ?? e}` }); }
}

/** Writes what is new into Decky's window, below its question, which is known by the number of the version in any language. */
function addNotes({ version, notes, hash }: Found) {
  let tries = 0;
  const timer = setInterval(() => {
    const doc = mainDoc(), dialog = doc && Array.from(doc.querySelectorAll('.DialogContent, .ModalPosition, [role="dialog"]')).find((d) => d.textContent?.includes(version) && d.querySelector('button, .DialogButton'));
    if (!dialog && ++tries < 60) return;
    clearInterval(timer);
    if (!doc || !dialog || dialog.querySelector('.scs-notes')) return;
    const says = Array.from(dialog.querySelectorAll('div, p, span')).filter((e) => !e.closest('button, .DialogButton') && e.textContent?.includes(version)).pop();
    if (!says) return;
    const box = doc.createElement('div');
    box.className = 'scs-notes';
    box.style.cssText = 'margin-top: 14px; max-height: 46vh; overflow-y: auto; font-size: 14px; line-height: 1.4; text-align: left;';
    notes.forEach(({ head, text }) => {
      const line = doc.createElement('div');
      if (head) line.textContent = text;
      else { const dot = doc.createElement('span'), words = doc.createElement('span'); dot.textContent = '•'; words.textContent = text; line.append(dot, words); }
      line.style.cssText = head ? 'margin: 10px 0 2px; font-weight: 650; color: #fff;' : 'display: flex; gap: 8px; margin: 2px 0; color: rgba(255,255,255,.85);';
      box.append(line);
    });
    // Where it comes from. Decky works out the checksum of what it downloaded and doesn't unpack anything else (`_unzip_to_plugin_dir`).
    const from = doc.createElement('div');
    from.className = 'scs-from';
    from.textContent = `From github.com/${REPO}. Decky checks the download against the SHA-256 published there and only installs it if they match.`;
    from.title = hash;
    const sum = doc.createElement('div');
    sum.textContent = `SHA-256  ${hash.slice(0, 12)}…${hash.slice(-12)}`;
    sum.style.cssText = 'margin-top: 3px; font-variant-numeric: tabular-nums; color: rgba(255,255,255,.55);';
    from.style.cssText = 'margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,.14); font-size: 12px; line-height: 1.4; text-align: left; color: rgba(255,255,255,.72);';
    from.append(sum);
    says.append(...(notes.length ? [box] : []), from); // at the end, where nothing of Steam's has to find its place again
  }, 50);
}

/** Decky's own window asks, downloads and installs. */
export function installUpdate() {
  const { found } = state, decky = (window as any).DeckyBackend, UPDATE = 2;
  if (!found) return;
  if (typeof decky?.call !== 'function') return tell({ ...state, said: 'This Decky can only install it from the file' });
  addNotes(found);
  Promise.resolve(decky.call('utilities/install_plugin', found.url, FIRST, found.version, found.hash, UPDATE)).catch((e: unknown) => tell({ ...state, said: `Decky could not: ${e}` }));
}

export function watchUpdates(): () => void {
  let was = getSettings().updates;
  const look = () => { if (getSettings().updates) lookForUpdate(); };
  const first = setTimeout(look, 20_000), timer = setInterval(look, OFTEN);
  const stop = onSettings(() => { const now = getSettings().updates; if (now && !was) look(); was = now; });
  return () => { clearTimeout(first); clearInterval(timer); stop(); };
}
