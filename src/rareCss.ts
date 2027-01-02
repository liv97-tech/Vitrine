import { classesOf } from './classes';
import { isOff } from './guard';
import { getSettings, onSettings } from './settings';
import { rowFocusCss } from './menuWindow';
import { SEARCH_MARKS, searchCss } from './searchPage';
import { sgdbCss } from './sgdbPage';
import { volumeInsideCss } from './volume';

/*
 * Rules that ask "is there, somewhere inside, …" are checked again by the browser whenever the selection moves, on every page. These few
 * made up nearly all of the 40 to 50 ms each row of the Library took, and are needed now and then: on Steam's search page, on that of
 * SteamGridDB, in Steam's menu and for the volume popup. So they are switched on when one of those turns up, which is before it is drawn,
 * and off when it is gone. To find such a rule: take all with `:has(` out of the page and put them back one by one.
 */
const SEARCH = SEARCH_MARKS.map((m) => `[${m}]`).join();
const AFTER = 700; // the popup fades away with them
export function watchRare(doc: Document): () => void {
  const win = doc.defaultView as any, c = classesOf('volume'), popin = c?.('VolumePopin') ?? '', hidden = c?.('VolumePopinHidden') ?? '';
  const sheet = (name: string) => doc.head.appendChild(Object.assign(doc.createElement('style'), { id: `scarlett-shell-${name}`, media: 'not all' }));
  const art = sheet('art'), sound = sheet('sound'), search = sheet('search'), rows = sheet('rows');
  const write = () => { const s = getSettings(); art.textContent = s.sgdb && !isOff('media') ? sgdbCss() : ''; sound.textContent = s.volumePopup ? volumeInsideCss() : ''; search.textContent = isOff('library') ? '' : searchCss(); rows.textContent = getSettings().steamMenu && !isOff('steamMenu') ? rowFocusCss : ''; };
  const turn = (el: HTMLStyleElement, on: boolean) => { const media = on ? 'all' : 'not all'; if (el.media !== media) el.media = media; };
  const arts = ['sgdb-modal', 'sgdb-asset-toolbar', 'image-wrap'].map((n) => doc.getElementsByClassName(n));
  let popup: Element | null = null, later: any;
  const shown = () => {
    const on = !!popup?.isConnected && !(hidden && popup.matches(hidden));
    win.clearTimeout(later);
    if (on) turn(sound, true); else later = win.setTimeout(() => turn(sound, false), AFTER);
  };
  const classes = new win.MutationObserver(shown);
  const look = () => {
    turn(art, !!doc.getElementById('sgdb-wrap') || !!doc.getElementById('local-images-container') || arts.some((x) => x.length > 0));
    turn(search, !!doc.querySelector(SEARCH)); turn(rows, !!doc.querySelector('[data-scs-row]'));
    const now = popin ? doc.querySelector(popin) : null;
    if (now === popup) return;
    popup = now; classes.disconnect();
    if (popup) classes.observe(popup, { attributes: true, attributeFilter: ['class'] });
    shown();
  };
  const added = new win.MutationObserver(look);
  added.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: [...SEARCH_MARKS, 'data-scs-row'] });
  write(); look();
  const off = onSettings(write);
  return () => { off(); added.disconnect(); classes.disconnect(); win.clearTimeout(later); [art, sound, search, rows].forEach((x) => x.remove()); };
}
