import { CURVE, FADE, MOVE } from './motion';
import { ZOOM, ZOOM_STEPS, inSteps, restCss } from './restful';
import { release } from './topLayer';

// Sizes and colours follow Scarlett's default theme (MIT, (c) 2026 Hussein Eltarras).
// Scarlett's own timings: fast 150, normal 220, slow 350 ms, and the curve its pages change with.
const EASE = CURVE;
export const LEAVE_MS = 140;

/** Switches every animation off for a part of the screen. */
export const still = (animations: boolean) => (animations ? '' : ' scs-still');
const stillCss = `
.scs-still, .scs-still *, .scs-still *::before, .scs-still *::after { animation: none !important; transition: none !important; }
`;

// 1em = 10 of Scarlett's units, so everything scales with the screen.
export const homeCss = `${stillCss}
body:has(.scs-home) #Footer { background: transparent !important; box-shadow: none !important; border: 0 !important; }
.scs-home { position: absolute; inset: 0; min-height: 100vh; /* the keyboard shortens Steam's page: it covers Home then, and the picture stays where it is */ overflow: hidden; background: rgb(var(--scs-bg, 10 10 10)); color: #fff; overflow: clip;
  font-size: calc(min(100vw / 1280, 100vh / 720) * 10); display: flex; flex-direction: column; justify-content: flex-end;
  padding-bottom: calc(40px + 1em); box-sizing: border-box; }
.scs-backdrop, .scs-shade { position: absolute; inset: 0; }
.scs-hero { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 20%;
  opacity: 0; }
.scs-hero.scs-ready { opacity: 1; animation: scs-in .2s ease-out; }
/* Slowly nearer and back again. Only the finished picture is scaled, which costs the graphics card next to nothing. */
.scs-zoom .scs-hero.scs-ready { transform-origin: 50% 35%; will-change: transform; animation: scs-in .2s ease-out, scs-breathe ${ZOOM}ms linear .2s infinite alternate; }
.scs-zoom.scs-busy .scs-hero.scs-ready, body:has(.scs-layer) .scs-zoom .scs-hero.scs-ready { animation-play-state: running, paused; }
${inSteps('scs-breathe', (k) => `transform: scale(${1 + 0.1 * k})`, ZOOM_STEPS)}
${restCss}
/* Only a small banner to be had: soft on purpose looks better than blown-up pixels. */
.scs-hero.scs-soft { filter: blur(1.4em); inset: -4%; width: 108%; height: 108%; }
.scs-plain { background: rgb(var(--scs-sunken, 19 19 19)); opacity: 1; animation: scs-in .2s ease-out; }
@keyframes scs-in { from { opacity: 0 } }
@keyframes scs-aside { from { opacity: 0; transform: translateX(-60px) } }
.scs-shade { background:
  linear-gradient(to bottom, rgb(var(--scs-bg, 10 10 10) / .6), rgb(var(--scs-bg, 10 10 10) / 0) 18%),
  linear-gradient(to top, rgb(var(--scs-bg, 10 10 10)) 4%, rgb(var(--scs-bg, 10 10 10) / .8) 28%, rgb(var(--scs-bg, 10 10 10) / 0) 65%),
  linear-gradient(to right, rgb(var(--scs-bg, 10 10 10) / .6), rgb(var(--scs-bg, 10 10 10) / 0) 50%); }
.scs-info { position: relative; margin: 0 6.4em; animation: scs-aside .18s ${EASE}; }
.scs-info.scs-min { margin-bottom: 1.8em; }
.scs-title { height: 10em; display: flex; align-items: flex-end; }
.scs-logo { max-width: 42em; max-height: 10em; object-fit: contain; object-position: left bottom;
  filter: drop-shadow(0 2px 8px rgba(0,0,0,.5)); opacity: 0; }
.scs-logo.scs-ready { opacity: 1; animation: scs-in .14s ease-out; }
.scs-name { font-size: 4em; line-height: 1.1; font-weight: 700; max-width: 17em; text-shadow: 0 2px 10px rgba(0,0,0,.6);
  animation: scs-in .12s ease-out; }
.scs-meta { display: flex; align-items: center; gap: 1.2em; font-size: 1.5em; margin-top: 1em; color: #C5C5C5; }
.scs-time { display: flex; align-items: center; gap: .4em; }
.scs-time svg { color: #FACC15; }
.scs-label { position: relative; z-index: 1; margin: 1.6em 0 0 4.6em; font-size: 1.4em; font-weight: 600; color: #DCDCDC;
  animation: scs-aside .18s ${EASE}; }
/* Clipped at the sides only, so the glow above and below the tiles fades out instead of ending in a line.
   Clipped, not hidden: Steam then cannot scroll the row itself while it follows the focus. */
.scs-row { position: relative; z-index: 0; overflow: hidden; overflow-x: clip; overflow-y: visible; transition: height ${MOVE} ${EASE}; animation: scs-aside .18s ${EASE}; }
.scs-track { position: relative; display: flex; align-items: flex-end; gap: 1.4em; height: 100%; width: max-content;
  padding: 0 6.4em 2em; box-sizing: border-box; will-change: transform; }
/* rowMotion.ts sets every tile's size and --f, how far it has grown from 0 to 1. */
.scs-tile { position: relative; flex: none; width: 15em; height: 15em; cursor: pointer; }
.scs-art { position: absolute; inset: 0; border-radius: calc(1.4em * var(--scs-k, 1)); overflow: hidden; background: #2C2C2C; }
.scs-ring { position: absolute; left: 0; bottom: 1.4em; box-sizing: border-box; border: 3px solid var(--scs-ring, #fff); border-radius: calc(1.6em * var(--scs-k, 1));
  pointer-events: none; z-index: 3; opacity: 0; transition: opacity .15s; will-change: transform; }
.scs-track:has(.scs-focus) .scs-ring { opacity: 1; }
.scs-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 1; }
.scs-tall { object-position: center var(--scs-high, 15%); transition: object-position .25s; }
.scs-art .scs-wide { opacity: 0; }
.scs-art .scs-wide.scs-ready { opacity: var(--f, 0); }
.scs-all-wide .scs-art img.scs-ready { opacity: 1; }
.scs-fallback { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: .8em;
  font-size: 1.5em; font-weight: 600; }
.scs-halo-box { position: absolute; inset: 0; } .scs-halo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: calc(1.4em * var(--scs-k, 1));
  filter: blur(1.6em) saturate(1.5); opacity: calc(.4 + .15 * var(--f, 0)); }
.scs-all-wide .scs-art img.scs-moment.scs-ready { opacity: var(--f, 0); }
/* Its logo is in the options menu while that is open. */
.scs-home > .scs-info, .scs-hub-title > * { transition: opacity .2s ease-out; } [data-scs-options] .scs-home > .scs-info, [data-scs-options] .scs-hub-title > *:not(#scs) { opacity: 0; }
/* The games above the artwork, right below the bar, with the logo alone at the bottom. */
.scs-above .scs-row { position: absolute; left: 0; right: 0; top: 7.4em; }
.scs-above .scs-track { align-items: flex-start; padding: 2em 6.4em 0; }
.scs-above .scs-ring { top: 1.4em; bottom: auto; }
.scs-above > .scs-info, .scs-above > .scs-info.scs-min { margin-bottom: 3em; }
.scs-above .scs-fallback { font-size: 1.15em; overflow-wrap: anywhere; } .scs-above .scs-badge { font-size: 1.05em; top: .5em; left: .5em; }
.scs-above .scs-shade { background:
  linear-gradient(to bottom, rgb(var(--scs-bg, 10 10 10) / .78), rgb(var(--scs-bg, 10 10 10) / .5) 24%, rgb(var(--scs-bg, 10 10 10) / 0) 46%),
  linear-gradient(to top, rgb(var(--scs-bg, 10 10 10) / .92), rgb(var(--scs-bg, 10 10 10) / .5) 20%, rgb(var(--scs-bg, 10 10 10) / 0) 46%); }
.scs-does { position: absolute; z-index: 2; left: 0; right: 0; bottom: 1.1em; margin: auto; width: max-content; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: .9em; opacity: calc(var(--f, 0) * 3 - 2); }
.scs-does.scs-mid { top: 0; bottom: 0; height: max-content; }
.scs-go { cursor: pointer; display: flex; justify-content: center; align-items: center; gap: .55em; height: 2.7em; padding: 0 1.3em 0 1em; border-radius: min(2em, var(--scs-pill-r, 99px)); font-size: 1.35em; font-weight: 600; color: #fff;
  background: var(--scs-pill-sheen,) rgb(14 18 30 / .55); backdrop-filter: var(--scs-lens, blur(18px)); box-shadow: var(--scs-pill-rim); } .scs-go svg { width: 1.35em; height: 1.35em; }
.scs-focus .scs-go.scs-at { background: linear-gradient(rgba(255,255,255,.95), rgba(255,255,255,.8)); color: #12141c; }
.scs-badge::before { content: ""; display: inline-block; width: .55em; height: .55em; margin-right: .45em; border-radius: 50%; background: var(--scs-accent, #4CC2FF); }
.scs-badge { position: absolute; z-index: 2; top: .7em; left: .7em; font-size: 1.2em; font-weight: 600; padding: .25em .7em;
  border-radius: calc(.7em * var(--scs-k, 1)); background: rgb(var(--scs-bg, 10 10 10) / .8); box-shadow: inset 0 0 0 1px var(--scs-accent, #4CC2FF); }
`;

// Scarlett's options panel: right side, 400 wide, rows with a white ring.
export const panelCss = `${stillCss}
${release('.scs-layer')}
.scs-modal, .scs-modal *:has(.scs-layer) { background: none !important; border: 0 !important; box-shadow: none !important; }
.scs-layer { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
  overflow: hidden; background: none; color: #fff; }
.scs-scrim { position: absolute; inset: 0; background: rgba(0,0,0,.55); animation: scs-fade .15s ${EASE}; }
.scs-scrim.scs-leaving { opacity: 0; transition: opacity ${LEAVE_MS}ms ${EASE}; }
@keyframes scs-fade { from { opacity: 0 } }
@keyframes scs-pop { from { opacity: 0; transform: scale(.94) } }
.scs-panel { position: absolute; inset: 0; margin: auto; height: fit-content; max-height: 88vh; box-sizing: border-box; color: #fff; text-align: left;
  font-size: calc(min(100vw / 1280, 100vh / 720) * 10); width: 46em; padding: 2.8em 2.4em 2.4em; border-radius: var(--scs-corner, 16px);
  border: 1px solid var(--scs-edge); box-shadow: var(--scs-rim), 0 2em 6em rgba(0,0,0,.5);
  background: var(--scs-sheen,) var(--scs-menu); backdrop-filter: var(--scs-blur); overflow-y: auto; scrollbar-width: none; animation: scs-pop .16s ${EASE}; }
/* The menu of a game: the same glass as the menu below Play, with the game's picture on top. */
.scs-scrim.scs-light { background: rgba(0,0,0,.3); }
.scs-panel.scs-game { background: var(--scs-sheen,) var(--scs-game); backdrop-filter: var(--scs-game-blur); width: 34em; padding: 1.2em; }
.scs-panel.scs-game .scs-prow { min-height: 3.75em; } .scs-panel.scs-game .scs-picon svg { width: 2.1em; height: 2.1em; }
.scs-panel.scs-game .scs-apart { margin-top: 1.1em; position: relative; } .scs-panel.scs-game .scs-apart::before { content: ""; position: absolute; left: 1.2em; right: 1.2em; top: -.55em; height: 1px; background: rgba(255,255,255,.14); }
.scs-panel.scs-game .scs-panel-head.scs-top { margin: .9em 1em 1.2em; text-align: center; }
.scs-o-logo { height: 6em; display: flex; align-items: center; justify-content: center; } .scs-o-logo .scs-logo { max-width: 21em; max-height: 6em; object-position: center; } .scs-o-logo .scs-name { font-size: 2.1em; line-height: 1.25; font-weight: 600; max-height: 2.5em; overflow: hidden; }
.scs-o-facts { font-size: 1.3em; margin-top: .7em; opacity: .72; }
.scs-panel.scs-game { transition: background-color .2s linear; } .scs-panel.scs-game.scs-tinted { background-color: rgb(var(--o-tint) / var(--scs-game-solid, 1)); }
/* Out of the button or the game it was opened from (growFrom.ts), which stays in sight. */
.scs-scrim.scs-light.scs-from { background: rgba(0,0,0,.16); }
.scs-panel.scs-game.scs-from { inset: auto; margin: 0; left: var(--at-x); top: var(--at-y); transform-origin: var(--from-x) var(--from-y); animation: scs-grow .24s ${EASE}; }
.scs-panel.scs-game.scs-from.scs-leaving { transform: scale(.8); }
@keyframes scs-grow { from { opacity: 0; transform: scale(.55); } }
 .scs-panel.scs-game .scs-panel-head { margin: .8em 1.6em 1em; }
.scs-panel.scs-leaving { opacity: 0; transform: scale(.96); transition: transform ${LEAVE_MS}ms ${EASE}, opacity ${LEAVE_MS}ms ${EASE}; }
.scs-panel::-webkit-scrollbar { display: none; }
.scs-panel-head { margin: 0 0 1.4em 1.6em; }
.scs-panel-head, .scs-prow { animation: scs-fade .12s ease-out; }
.scs-eyebrow { font-size: 1.3em; opacity: .65; }
.scs-panel-title { font-size: 2.4em; line-height: 1.25; font-weight: 400; margin-top: .15em; display: -webkit-box;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.scs-note { font-size: 1.4em; margin-top: .6em; color: #C5C5C5; }
.scs-prow { display: flex; align-items: center; gap: 1.4em; min-height: 5em; padding: .5em 1.6em; box-sizing: border-box;
  border-radius: calc(1.4em * var(--scs-k, 1)); cursor: pointer; transition: background-color .12s, color .12s; }
.scs-prow:hover { background: rgba(255,255,255,.07); }
/* Selected rows use the accent colour in every menu. */
.scs-prow.scs-focus { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); }
.scs-picon { flex: none; display: grid; }
.scs-picon svg { width: 2.4em; height: 2.4em; }
.scs-more { margin-left: auto; display: grid; opacity: .7; } .scs-more svg { width: 2.2em; height: 2.2em; }
.scs-ptext { display: flex; flex-direction: column; gap: .2em; min-width: 0; }
.scs-plabel { font-size: 1.6em; font-weight: 400; }
.scs-pdetail { font-size: 1.2em; opacity: .7; }
`;

/** Steam's own pages fade in. Only opacity moves: anything more could shift what Steam pins to the screen. */
export const pageCss = (page: string) => `
@keyframes scs-page { from { opacity: 0 } }
${page}:not(:has(.scs-home)) { animation: scs-page .15s ${EASE}; }
/* Clipping, unlike moving or scaling, leaves everything Steam pins to the screen in place. */
@keyframes scs-spread { from { clip-path: circle(0 at var(--scs-x) var(--scs-y)) } to { clip-path: circle(150% at var(--scs-x) var(--scs-y)) } }
[data-scs-reveal="on"] ${page}:not(:has(.scs-home)):not(#scs) { animation: scs-spread ${MOVE} ${EASE}; }
[data-scs-reveal="done"] ${page}:not(:has(.scs-home)):not(#scs) { animation: none; }
`;

/** Steam's own top bar, as see-through as you like. The doubled id outweighs CSS Loader themes. */
export const headerCss = (home: number, elsewhere: number, header: string) => {
  const bar = (where: string, clear: number) => {
    const a = `${where} ${header}:not(#scs):not(#scs):not(#scs)`;
    return `${a}, ${a}::before { background: rgb(var(--scs-page, 28 28 28) / ${1 - Math.min(100, Math.max(0, clear)) / 100}) !important; box-shadow: none !important; border: 0 !important; }
${a}::before { background: none !important; }`;
  };
  return `${bar('body:not(:has(.scs-home))', elsewhere)}\n${bar('body:has(.scs-home)', home)}`;
};

/** The artwork over a starting or closing game. It sits exactly where Home has it, so Home seems to fade down to it and back. */
export const curtainCss = `${stillCss}
.scs-curtain { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
  overflow: hidden; z-index: 99999; pointer-events: none; background: rgb(var(--scs-bg, 10 10 10)); animation: scs-cover .16s ease-out; }
.scs-curtain.scs-now { animation: none; }
.scs-curtain.scs-leaving { opacity: 0; transition: opacity .25s ease-out; }
.scs-curtain .scs-cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 20%; transform-origin: 50% 35%;
  animation: scs-cover .16s ease-out, scs-drift 9s cubic-bezier(.2, 0, .4, 1) forwards; }
/* Closing starts slightly near and settles back to exactly where Home has the picture. */
.scs-curtain.scs-now .scs-cover { animation: scs-settle .5s ${CURVE}; }
/* A little shade in the middle keeps the spinner clear on bright artwork. */
.scs-loading { position: absolute; inset: 0; display: grid; place-items: center; animation: scs-cover ${FADE} ease-out;
  background: radial-gradient(circle at center, rgba(0,0,0,.6), rgba(0,0,0,.25) 22%, rgba(0,0,0,.15)); }
.scs-loading > * { background: none !important; }
/* The game's logo comes forward out of its own light, which goes on breathing while the game loads. */
.scs-intro { position: absolute; inset: 0; display: grid; place-items: center; animation: scs-cover ${FADE} ease-out;
  background: radial-gradient(ellipse 60% 55% at center, rgba(6,7,12,.62), rgba(6,7,12,.3) 55%, rgba(6,7,12,.5)); }
.scs-intro-logo { position: relative; width: 40vw; height: 32vh; animation: scs-logo-in .4s ${CURVE} both; }
.scs-intro-logo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.scs-intro-glow { filter: blur(3.4vh) saturate(1.7) brightness(1.35); opacity: .45; animation: scs-logo-glow 1.5s ease-in-out .3s infinite alternate; }
.scs-intro-logo i { position: absolute; inset: 0; opacity: 0; background: linear-gradient(105deg, transparent 44%, rgba(255,255,255,.85) 50%, transparent 56%) 100% 0 / 300% 100% no-repeat;
  -webkit-mask: var(--logo) center / contain no-repeat; mask: var(--logo) center / contain no-repeat; animation: scs-logo-sweep .7s ease-in-out .22s; }
.scs-curtain .scs-cover { transition: filter .3s ease-out .4s; } .scs-curtain.scs-loads .scs-cover { filter: blur(.7vh); }
.scs-leaving .scs-intro-logo { transform: scale(1.1); opacity: 0; animation: none; transition: transform .25s ease-in, opacity ${FADE} ease-in; }
@keyframes scs-logo-in { from { opacity: 0; transform: scale(.86); } }
@keyframes scs-logo-glow { from { opacity: .45; } to { opacity: .95; } }
@keyframes scs-logo-sweep { from { opacity: 1; background-position: 100% 0; } to { opacity: 1; background-position: 0 0; } }
.scs-turning { width: 9vh; height: 9vh; border-radius: 50%; border: .5vh solid rgba(255,255,255,.2); border-top-color: #fff; animation: scs-turn 1s linear infinite !important; }
@keyframes scs-turn { to { transform: rotate(1turn) } }
@keyframes scs-cover { from { opacity: 0 } }
/* Starts from wherever the slow zoom on Home happened to be. */
@keyframes scs-drift { from { transform: scale(var(--from, 1)) } to { transform: scale(calc(var(--from, 1) + .07)) } }
@keyframes scs-settle { from { transform: scale(1.05) } }
`;
