import { Navigation } from '@decky/ui';
import { getSettings } from './settings';
import { currentPath, front } from './steam';

/** Addresses of the pages this plugin adds. Steam's own stay where they are. */
export const LIBRARY = '/scarlett/library', DOWNLOADS = '/scarlett/downloads';

/** Steam's own downloads page. It moved in late 2026; the older address is kept for the Steam versions that have it. */
export const STEAMS_DOWNLOADS = ['/library/downloads', '/downloads'];

type Which = 'library' | 'downloads';
let plain: Which | null = null;
/** Whether Steam's own page was asked for. Counts once. */
export const wantsPlain = (which: Which) => { const yes = plain === which; if (yes) plain = null; return yes; };

const steamDownloads = () => front()?.Navigator?.Downloads?.();
/** The same, without counting: Steam's page stays for as long as you are on it. */
export const plainNow = (which: Which) => plain === which;
let leaving: ReturnType<typeof setInterval> | undefined;
function untilLeft(which: Which) {
  clearInterval(leaving);
  let there = false, waited = 0;
  leaving = setInterval(() => {
    const at = currentPath();
    const here = which === 'downloads' ? STEAMS_DOWNLOADS.some((p) => at.startsWith(p)) : at.startsWith('/library') && !at.startsWith('/library/');
    if (here) there = true;
    else if (there || ++waited > 60) { if (plain === which) plain = null; clearInterval(leaving); }
  }, 60);
}
/** A page of this plugin that already stands at Steam's own address is not made anew by going there, so it is told. */
const askedFor = new Set<(which: Which) => void>();
export const onPlain = (f: (which: Which) => void) => { askedFor.add(f); return () => { askedFor.delete(f); }; };
export function openSteams(which: Which) {
  plain = which;
  askedFor.forEach((f) => f(which));
  untilLeft(which);
  if (which === 'library') Navigation.Navigate('/library'); else steamDownloads();
}
export const openLibrary = () => Navigation.Navigate(getSettings().ownLibrary ? LIBRARY : '/library');
export const openDownloads = () => (getSettings().ownDownloads ? Navigation.Navigate(DOWNLOADS) : steamDownloads());

/** Your screenshots and recordings. Steam versions differ in what this page can be asked for. */
export function openMedia() {
  const media = front()?.Navigator?.Media;
  const everything = { state: { filter: { listSource: { type: 'recents' }, mediaType: 'all' } } };
  try {
    if (typeof media?.Grid === 'function') media.Grid(everything);
    else if (typeof media === 'function') media();
    else throw new Error('no such call');
  } catch { Navigation.Navigate('/media/grid'); }
}
