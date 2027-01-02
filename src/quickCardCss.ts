import { chatCss } from './chatCss';
import { classesOf } from './classes';
import { FLAT } from './flatten';
import { quickGamesCss } from './QuickGames';
import { PART, GROUP, LIST, DROP, TOPTAB, ROW, FIT, SPAN, ABOVE, FAINT, HEAD, FROST, LIVE, OPENING, WAIT, LEAVING, STILL, PANED, BAR, frostTint, LINE, RIM, SLIM, VOID } from './quickMarks';
import { ringIn, tileCss } from './quickTiles';
import { getSettings } from './settings';

/** How the Quick Access card looks. Where everything goes is worked out in `quickCard.ts`. */
export function quickCardCss(): string {
  const id = ':not(#scs)'.repeat(5);
  const part = (p: string) => `[${PART}="${p}"]${id}`;
  const q = classesOf('quick') ?? (() => '.scs-none');
  const field = classesOf('dialog')?.('Field') ?? '.scs-none';
  const bar = (before = '') => `${before}[${ROW}="icons"]${id}${id}, ${before}[${ROW}="both"]${id}${id}::before`; // the surface of the icons' own bar
  const tab = `${part('rail')} :is(${q('Tab')}${q('Selected')}, ${q('Tab')}.gpfocus, [data-scs-tab]:is(.gpfocus, .gpfocuswithin))`;
  const { animations } = getSettings();
  return `${tileCss()}${quickGamesCss()}${chatCss()}
${part('clear')}, ${part('clear')}::before, ${part('clear')}::after { background: transparent !important; backdrop-filter: none !important; box-shadow: none !important; border-color: transparent !important; }
/* What is new has a green dot, which Steam puts in the corner of a box that isn't drawn here. So it stands at the end of the line with the title. */
${part('card')} [role="button"] > div > div:last-child:has(> svg:only-child > circle:only-child[r="25"]):not(#scs):not(#scs) { top: 27px !important; right: 20px !important; width: 7px !important; height: 7px !important; line-height: 0 !important; transform: translateY(-50%); }
${part('card')} [role="button"] > div > div:last-child > svg:only-child:has(> circle:only-child[r="25"]):not(#scs):not(#scs) { display: block !important; width: 7px !important; height: 7px !important; color: #7BE06A !important; }
${part('card')} [role="tabpanel"] { background: transparent !important; } /* before it is looked at for the first time it would flash in the page's colour */
${part('card')}[${RIM}]::after { content: "" !important; display: block !important; position: absolute !important; inset: var(--scs-t0, 0) var(--scs-r) var(--scs-f) var(--scs-l) !important; width: auto !important; height: auto !important; margin: 0 !important; z-index: 6; pointer-events: none; background: none !important; border: 1px solid var(--scs-edge) !important; box-sizing: border-box; border-radius: var(--scs-corner) !important; box-shadow: var(--scs-rim) !important; opacity: 1 !important; transform: none !important; }
${part('card')}, ${part('rail')} { background: var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; clip-path: var(--scs-clip) !important; border-color: transparent !important; box-shadow: none !important; border-radius: 0 !important; }
${getSettings().liquid ? `/* Steam darkens the page behind Quick Access, so this glass has light of its own, or it would look black. */
${part('card')}, ${part('rail')}:not([${ROW}]) { background: linear-gradient(rgba(255,255,255,.08), rgba(255,255,255,.04)), var(--scs-menu) !important; }
[${PANED}] ${part('card')} { background: transparent !important; backdrop-filter: none !important; }
[${FAINT}]:not(#scs):not(#scs) { color: rgba(255,255,255,.8) !important; }
.tab_Notifications:not(#scs):not(#scs) div:not(:has(*)) { color: rgba(255,255,255,.92) !important; }
.tab_Notifications:not(#scs):not(#scs) div:not(:has(*)) + div:not(:has(*)) { color: rgba(255,255,255,.7) !important; }
/* Only space between them, as in every other list; not the one that is selected. */
.tab_Notifications:not(#scs):not(#scs) > div > .Panel:not(.gpfocus), .tab_Notifications:not(#scs):not(#scs) > div > .Panel:not(.gpfocus) > div { box-shadow: none !important; border-color: transparent !important; }
.tab_Notifications:not(#scs):not(#scs) > div > .Panel::before, .tab_Notifications:not(#scs):not(#scs) > div > .Panel::after, .tab_Notifications:not(#scs):not(#scs) > div > .Panel > div::before, .tab_Notifications:not(#scs):not(#scs) > div > .Panel > div::after { display: none !important; }
/* Words start where the other rows start; the icon of a plugin stands beside its name. */
${part('card')} .DialogButton:not(#scs) > div[style*="space-between"]:has(> svg:first-child, > :first-child svg) { justify-content: flex-start !important; gap: calc(var(--scs-vh, 100vh) / 720 * 14) !important; }
:is(.tab_Perf, .tab_Help) [${GROUP}="bare"] .DialogButton:not(#scs):not(#scs) { text-align: left !important; }` : ''}
${part('card')} { width: var(--scs-cw, auto) !important; margin-left: var(--scs-cl, 0) !important; min-width: 0 !important; max-width: var(--scs-cw, none) !important; flex: 0 0 var(--scs-cw, auto) !important; box-sizing: border-box !important; padding: var(--scs-t) var(--scs-r) var(--scs-b) var(--scs-l) !important; ${animations ? 'transition: clip-path .14s ease-out;' : ''} }
[${LIVE}] ${part('card')}, [${LIVE}] ${part('rail')}:not([${ROW}]) { background: var(--scs-sheen,) rgb(var(--scs-page, 28 28 28) / ${Math.round(100 - Math.max(0, Math.min(60, Number(getSettings().liveGlass) || 0))) / 100}) !important; }
[${FROST}] ${part('card')} { background: var(--scs-sheen,) linear-gradient(rgb(var(--scs-page, 28 28 28) / var(--scs-fk, ${frostTint()})), rgb(var(--scs-page, 28 28 28) / var(--scs-fk, ${frostTint()}))), var(--scs-frost) var(--scs-fp) / var(--scs-fs) no-repeat rgb(var(--scs-page, 28 28 28)) !important; backdrop-filter: none !important; }
${getSettings().hideTop ? `[${ABOVE}]${id}:not(:has(.gpfocus)) { opacity: 0 !important; pointer-events: none !important; }` : ''}
[data-scs-writing] ${part('rail')} { opacity: 0 !important; pointer-events: none !important; }
${part('rail')} { translate: 0 var(--scs-up, 0) !important; }
[${ROW}]${id} { overflow: visible !important; clip-path: none !important; background: transparent !important; backdrop-filter: none !important; }
${part('rail')}[${ROW}] { translate: var(--scs-tx, 0) var(--scs-ty, 0) !important; width: var(--scs-rw) !important; min-width: var(--scs-rw) !important; height: var(--scs-rh) !important; flex: none !important; box-sizing: border-box !important; position: relative !important; z-index: 5 !important; pointer-events: none; }
[${ROW}="icons"]${id}, [${ROW}="both"]${id} { display: flex !important; flex-direction: row !important; justify-content: flex-start !important; align-items: flex-start !important; gap: 0 !important; }
/* The icons' own bar, a small sibling of the one at the top of the screen. */
[${ROW}="icons"]${id}${id} { width: max-content !important; min-width: 0 !important; max-width: none !important; margin: 0 !important; flex: none !important; padding: calc(var(--scs-vh, 100vh) / 720 * 7) !important; }
[${ROW}="both"]${id}${id}::before { content: "" !important; display: block !important; position: absolute !important; z-index: -1; left: calc(var(--scs-vh, 100vh) / -720 * 7) !important; top: calc(var(--scs-vh, 100vh) / -720 * 7) !important; right: auto !important; bottom: auto !important; margin: 0 !important; width: calc(var(--scs-tw) * var(--scs-tn, 5) + var(--scs-vh, 100vh) / 720 * 14) !important; }
[${ROW}="both"]${id}${id} { isolation: isolate; overflow: visible !important; }
${bar()} { box-sizing: border-box !important; height: calc(var(--scs-vh, 100vh) / 720 * ${BAR}) !important; min-height: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; background: ${getSettings().liquid ? 'linear-gradient(rgba(255,255,255,.08), rgba(255,255,255,.04)), ' : ''}var(--scs-menu) !important; backdrop-filter: var(--scs-blur) !important; border: 0 !important; box-shadow: var(--scs-rim) !important; }
${bar(`[${PANED}] `)} { background: transparent !important; backdrop-filter: none !important; }
${bar(`[${LIVE}] `)} { background: var(--scs-sheen,) rgb(var(--scs-page, 28 28 28) / ${Math.round(100 - Math.max(0, Math.min(60, Number(getSettings().liveGlass) || 0))) / 100}) !important; }
${bar(`[${FROST}] `)} { background: var(--scs-sheen,) linear-gradient(rgb(var(--scs-page, 28 28 28) / var(--scs-fk, ${frostTint()})), rgb(var(--scs-page, 28 28 28) / var(--scs-fk, ${frostTint()}))), var(--scs-frost) var(--scs-fp) / var(--scs-fs) no-repeat rgb(var(--scs-page, 28 28 28)) !important; backdrop-filter: none !important; }
[${HEAD}]${id} { text-transform: none !important; letter-spacing: 0 !important; }
[${HEAD}="page"]${id} { font-size: calc(var(--scs-vh, 100vh) / 720 * 20) !important; line-height: 1.3 !important; font-weight: 650 !important; color: #fff !important; opacity: 1 !important; }
[${HEAD}="part"]${id} { font-size: calc(var(--scs-vh, 100vh) / 720 * 13.5) !important; line-height: 1.3 !important; font-weight: 500 !important; color: rgba(255,255,255,.88) !important; opacity: 1 !important; }
${part('card')} { text-shadow: 0 1px 4px rgba(0,0,0,.4); } ${part('card')} :is([data-scs-tile="on"], [data-scs-stepnow], .DialogButton.gpfocus) { text-shadow: none; }
${part('card')} [data-scs-thick] *, ${part('card')} [data-scs-thick] *::after, ${part('card')} [data-scs-thick]::after { text-shadow: none !important; }
[${TOPTAB}]${id} { flex: 0 0 var(--scs-tw) !important; width: var(--scs-tw) !important; min-width: 0 !important; max-width: none !important; height: calc(var(--scs-vh, 100vh) / 720 * 40) !important; max-height: none !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; display: grid !important; place-items: center !important; pointer-events: auto; order: var(--scs-o, 0) !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
[${TOPTAB}]${id}:not(${q('Selected')}, .gpfocus, .gpfocuswithin), [${TOPTAB}]${id}:not(${q('Selected')}, .gpfocus, .gpfocuswithin) * { color: #fff !important; opacity: 1 !important; }
[${TOPTAB}]${id}:not(${q('Selected')}, .gpfocus, .gpfocuswithin) > * { opacity: .85 !important; }
[${TOPTAB}]${id} svg { filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }
[${ROW}]${id}, [${VOID}]${id} { border-color: transparent !important; box-shadow: none !important; outline: none !important; }
[${ROW}]${id}::before, [${ROW}]${id}::after, [${VOID}]${id}::before, [${VOID}]${id}::after, [${ROW}]${id} > :not(:has(svg, img)):not(svg, img, [${TOPTAB}]) { display: none !important; }
[${TOPTAB}]${id}::before, [${TOPTAB}]${id}::after { display: none !important; }
[${SPAN}]${id}:not([data-scs-tile], [${GROUP}]) { border-color: transparent !important; }
[${SPAN}]${id} { max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; }
[data-scs-tiles][${SPAN}]${id} { max-width: calc(100% + 18px) !important; }
[${SLIM}]${id} { width: var(--scs-sw) !important; min-width: 0 !important; max-width: var(--scs-sw) !important; flex: none !important; box-sizing: border-box !important; }
[${LINE}]${id} { visibility: hidden !important; }
${part('card')} :is([data-scs-tiles], [data-scs-flow], [data-scs-tilepage], [data-scs-tilepage] > *)::after, ${part('card')} :is([data-scs-tiles], [data-scs-flow], [data-scs-tilepage], [data-scs-tilepage] > *)::before, ${part('card')} :has(> ${field}):not([${GROUP}], [data-scs-tile])::after { display: none !important; }
${part('card')} :is([data-scs-tiles], [data-scs-flow], [data-scs-tilepage] > *) { border-color: transparent !important; }
[data-scs-tiles]${id} [${GROUP}]${id}::before { border-radius: calc(14px * var(--scs-k, 1)); }
[${ROW}="icons"]${id} > *, [${ROW}="both"]${id} > * { flex-shrink: 0 !important; }
[${FIT}]${id} { padding-left: var(--scs-pl) !important; padding-right: var(--scs-pr) !important; box-sizing: border-box !important; }
/* Steam lets its rows reach past their box by this much. */
${part('card')} * { --field-negative-horizontal-margin: 0px !important; }
${part('card')} ${field}::after { display: none !important; }
/* A row that Steam writes in capitals, such as the one with the profile in use. */
${part('card')} ${field} * { text-transform: none !important; letter-spacing: 0 !important; }
${part('card')} [${FLAT}~="own"], ${part('rail')} [${FLAT}~="own"] { background: transparent !important; backdrop-filter: none !important; }
[${WAIT}]${id} { opacity: 0 !important; transition: none !important; }
[${LEAVING}]${id} { opacity: 0 !important; }
${animations ? `[${DROP}]:not([${WAIT}])${id} { transition: opacity .2s ease-out !important; }
[${LEAVING}]${id} { transition: opacity .13s ease-out !important; }` : `[${LEAVING}]${id} { opacity: 0 !important; transition: none !important; }`}
[${STILL}]${id} { transition: none !important; transform: none !important; }
[${LIST}]${id} { max-height: var(--scs-list) !important; }
${tab} { background: var(--scs-spot) !important; border-radius: 0 !important; box-shadow: none !important; outline: none !important; }
${getSettings().liquid ? `${part('rail')} [${TOPTAB}]${id}:is(${q('Selected')}, .gpfocus, .gpfocuswithin) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
${part('rail')} [${TOPTAB}]${id}:is(.gpfocus, .gpfocuswithin) { background: rgba(255,255,255,.34) !important; box-shadow: ${ringIn} !important; }` : ''}
/* The shared surface behind rows. It is painted behind them and reaches past their sides, so the rows keep their size and place. */
[${GROUP}]${id} { position: relative; isolation: isolate; }
[${GROUP}]${id}::before { content: "" !important; position: absolute !important; display: block !important; z-index: -1; inset: 0 -9px !important; width: auto !important; height: auto !important; background: transparent !important; border-radius: calc(14px * var(--scs-k, 1)); pointer-events: none; opacity: 1 !important; }
[${GROUP}="bare"]${id}::before { display: none !important; }
${getSettings().liquid ? `/* The selected row: its own surface lights up, as wide as it is, so the words keep their distance to the edge. */
[${GROUP}]${id}:is(.gpfocus, .gpfocuswithin, :has(.gpfocus)):not([${GROUP}="bare"], :has(.DialogButton.gpfocus))::before { background: rgba(255,255,255,.26) !important; box-shadow: ${ringIn} !important; border-radius: calc(16px * var(--scs-k, 1)) !important; }
${part('card')} :is(button, .DialogButton).gpfocus { background: rgba(255,255,255,.3) !important; box-shadow: ${ringIn} !important; color: #fff !important; }
[${GROUP}]${id}.gpfocus, [${GROUP}]${id} ${field}:is(.gpfocus, .gpfocuswithin), ${field}[${GROUP}]${id}:is(.gpfocus, .gpfocuswithin) { background: transparent !important; box-shadow: none !important; outline: none !important; border-color: transparent !important; }` : ''}
${getSettings().liquid ? `${part('card')} [${GROUP}] :is(button, .DialogButton):not(.gpfocus, [class*="oggle"]) { background: var(--scs-soft) !important; box-shadow: var(--scs-soft-rim) !important; color: #fff !important; border-color: transparent !important; }
[${GROUP}="bare"]${id} :is(button, .DialogButton) { border-radius: calc(16px * var(--scs-k, 1)) !important; }
${part('card')} [${GROUP}="bare"]${id} :is(button, .DialogButton):not(.gpfocus) { background: transparent !important; box-shadow: none !important; }
[${GROUP}="bare"]${id}, [${GROUP}="bare"]${id} ${field} { background: transparent !important; box-shadow: none !important; }` : ''}
[${GROUP}]${id} ${field}::after, ${field}[${GROUP}]${id}::after { display: none !important; }
[${OPENING}] ${part('card')}, [data-scs-wide] ${part('card')} { transition: none !important; }
${animations ? `[${DROP}] ${part('card')}, [${DROP}] ${part('rail')}:not([${ROW}]), [${DROP}] [${ROW}="icons"]${id}, [${DROP}] [${ROW}="both"]${id} { animation: scs-qam-in .2s ease-out; }
@keyframes scs-qam-in { from { opacity: 0; } }` : ''}
`;
}
