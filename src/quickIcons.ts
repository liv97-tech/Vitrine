import { getSettings } from './settings';

/*
 * Which of Steam's pages have an icon in Quick Access. By Steam's own numbers, which its icons carry as an id, so it doesn't depend on any class name.
 * Quick Settings and Decky always stay: without them there would be no way back to these switches. A page that is opened some other way, such as Friends from
 * the bar, still opens, and shows its icon for as long: without one Steam goes to the first icon and its page instead.
 */
export const QUICK_PAGES: [id: string, label: string][] = [['0', 'Notifications'], ['3', 'Friends & Chat'], ['5', 'Performance'], ['7', 'Soundtracks'], ['6', 'Help']];
export const quickShown = (id: string | number) => !getSettings().quickHidden.includes(String(id));
export const quickIconsCss = () => QUICK_PAGES.filter(([id]) => !quickShown(id)).map(([id]) => `#quickaccess_tab_${id}:not([aria-selected="true"])${':not(#scs)'.repeat(9)} { display: none !important; }`)
  .concat(`[id^="quickaccess_tab_"][aria-selected="true"]${':not(#scs)'.repeat(9)} { display: flex !important; }`).join('\n'); // against a theme that hides icons too
