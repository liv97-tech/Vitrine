import { getSettings } from './settings';

/** What the parts of the Quick Access card are marked with; set in `quickCard.ts`, painted in `quickCardCss.ts`. */
export const PART = 'data-scs-float'; // "rail", "card", or "clear" for the boxes around both
export const GROUP = 'data-scs-group'; // rows that lie together: "only", "first", "mid", "last"
export const LIST = 'data-scs-list';
export const DROP = 'data-scs-open'; // not "data-scs-drop": copies of 0.64 and before can still be listening after an update, and act only when they see that one
export const TOPTAB = 'data-scs-toptab'; // Steam's icons, lying in a row above the page
export const ROW = 'data-scs-toprow'; // the box around them, and those between it and the rail
export const FIT = 'data-scs-fit';
export const SPAN = 'data-scs-span', LINE = 'data-scs-line', RIM = 'data-scs-rim', SLIM = 'data-scs-slim', VOID = 'data-scs-void', BARE = 'data-scs-bare';
export const ABOVE = 'data-scs-above';
export const FAINT = 'data-scs-faint'; // Steam's grey for what can't be used now, too dark for glass
export const HEAD = 'data-scs-qhead'; // "page" for the name of the page, "part" for that of a section
export const FROST = 'data-scs-frost'; // ... but there is a blurred picture of it
export const LIVE = 'data-scs-live'; // it lies over a running game, which can't be blurred from here
/** While it opens: nothing changes shape, so that it can simply fade in. */
export const OPENING = 'data-scs-opening';
export const WAIT = 'data-scs-wait';
export const LEAVING = 'data-scs-leaving'; // just closed: it fades where it stands
export const STILL = 'data-scs-still'; // the box Steam slides in from the side; ours doesn't slide
export const PANED = 'data-scs-paned'; // the glass is in the page below, so the panel itself has none
/** The icons lie in a bar of their own, this tall, with this much between it and the page. */
export const BAR = 54, GAP = 10;
export const px = (n: number) => `${Math.round(n * 10) / 10}px`;
export const frostTint = () => Math.round(58 - Math.max(0, Math.min(60, Number(getSettings().liveGlass) || 0)) * 0.7) / 100;
