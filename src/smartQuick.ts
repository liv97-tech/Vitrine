import { report } from './report';
import { quickShown } from './quickIcons';
import { getSettings } from './settings';
import { runningIds } from './steam';

/*
 * The button with three dots opens Quick Access on the page that fits. Only the button calls Steam's `ToggleSideMenu` with nothing but
 * the menu's number: chats, notifications and plugins ask for a page of their own in another way, and are left alone.
 */
const QUICK = 2;
const NOTIFICATIONS = 0, SETTINGS = 4, PERFORMANCE = 5; // Steam's own numbers for its pages
const AGAIN = 60_000; // opened again within this time it stays where you were
let closedAt = 0, playing = false, known = 0;

const unseen = (): number => { const n = (window as any).NotificationStore?.m_nUnviewedNotifications; return Number(n?.Value ?? n) || 0; };

export function quickPage(store: any, args: any[]) {
  if (Number(args[0]) !== QUICK || args.length > 1) return;
  if (Number(store.GetOpenSideMenu?.()) === QUICK) { closedAt = Date.now(); return; }
  if (!getSettings().quickSmart || typeof store.SetQuickAccessTab !== 'function') return;
  const now = unseen(), fresh = now > known && quickShown(NOTIFICATIONS), game = runningIds().length > 0 && quickShown(PERFORMANCE);
  known = now;
  const same = game === playing && Date.now() - closedAt < AGAIN;
  playing = game;
  if (same && !fresh) return;
  const page = fresh ? NOTIFICATIONS : game ? PERFORMANCE : SETTINGS;
  store.SetQuickAccessTab(page);
  report('Quick Access button', fresh ? 'Notifications, something new' : game ? 'Performance, a game is running' : 'Settings');
}
/** However it was closed, such as with B. */
export function quickClosed() { closedAt = Date.now(); known = Math.min(known, unseen()); }
