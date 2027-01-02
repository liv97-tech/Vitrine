import { ambient } from './ambient';

/**
 * The page and windows of the SteamGridDB plugin in the same glass. They have names of their own that don't change with Steam, so this
 * is paint alone: nothing is moved or measured, and without that plugin it does nothing. Above its covers the plugin already keeps a
 * blurred copy of each picture, which becomes the glow of the selected one.
 */
export function sgdbCss(): string {
  const wrap = '#sgdb-wrap:not(#scs)', pic = ':is(#images-container, .sgdb-modal-official-assets, .sgdb-modal-details) .image-wrap:not(#scs):not(#scs):not(#scs)', on = `:is(${pic}.gpfocus, :is(#images-container, .sgdb-modal-official-assets, .sgdb-modal-details):not(:has(.image-wrap.gpfocus)) .image-wrap:not(#scs):not(#scs):not(#scs):hover)`;
  const ring = 'inset 0 0 0 2px rgba(255,255,255,.75), inset 0 3px 0 rgba(255,255,255,.3)';
  return `
${wrap} { position: relative; isolation: isolate; background: transparent !important; }
${wrap}::before { content: ""; position: fixed; z-index: -1; inset: 0; background: ${ambient()}; }
${wrap} .spinnyboi:not(#scs) { background: ${ambient()} !important; }
/* Covers fade out below the names instead of going by behind a dark strip. */
${wrap} :has(> * > [role="tablist"]) { background: none !important; box-shadow: none !important; backdrop-filter: none !important; }
${wrap} :has(> * > [role="tablist"])::before, ${wrap} :has(> * > [role="tablist"])::after { display: none !important; }
${wrap} [role="tabpanel"] { -webkit-mask: linear-gradient(transparent 36px, #000 66px); }
/* The names of its pages in one piece of glass, like the bar on Home. */
${wrap} [role="tablist"] :has(> [role="tab"]) { position: relative; isolation: isolate; }
${wrap} [role="tablist"] :has(> [role="tab"])::before { content: ""; position: absolute; z-index: -1; inset: 6px 14px; border-radius: min(99px, var(--scs-pill-r, 99px)); background: var(--scs-pill-sheen,) rgb(var(--scs-page, 28 28 28) / .5); backdrop-filter: var(--scs-lens, blur(24px)); box-shadow: var(--scs-pill-rim); }
${wrap} [role="tab"]:not(#scs) { border-radius: min(99px, var(--scs-pill-r, 99px)) !important; }
${wrap} [role="tab"][aria-selected="true"]:not(#scs)::after { display: none !important; }
${wrap} [role="tab"][aria-selected="true"]:not(#scs):not(.gpfocus) { background: rgba(255,255,255,.16) !important; }
${pic} { border-radius: calc(14px * var(--scs-k, 1)); outline: none !important; box-shadow: none !important; background: rgba(255,255,255,.07) !important; }
${pic} > .thumb { border-radius: calc(14px * var(--scs-k, 1)); background: none !important; }
${pic} > .thumb > :is(img, video):not(.blur-bg) { border-radius: calc(14px * var(--scs-k, 1)); }
${on} > .thumb > .blur-bg { opacity: .8 !important; transform: scale(1.1) !important; filter: saturate(1.6) blur(18px) brightness(1.15) !important; }
/* Steam draws the frame itself when it is selected with a controller. */
${on}:not(.gpfocus)::after { content: ""; position: absolute; z-index: 3; inset: -2px; border-radius: calc(16px * var(--scs-k, 1)); pointer-events: none; box-shadow: ${ring}; }
${pic} .dload-overlay { border-radius: calc(14px * var(--scs-k, 1)); background: rgba(12,13,20,.6) !important; backdrop-filter: blur(8px); }
#images-container:not(#scs) .author:not(#scs) { padding: .5em .3em 0; text-shadow: none; opacity: .75; }
${wrap} .sgdb-asset-toolbar { align-items: center; gap: 12px; margin: 8px 0 6px; }
${wrap} .sgdb-asset-toolbar button:not(#scs) { border-radius: min(99px, var(--scs-pill-r, 99px)) !important; padding-inline: 20px !important; height: 40px !important; min-height: 0; margin: 0 !important; box-sizing: border-box; background: var(--scs-soft, rgba(255,255,255,.09)) !important; color: #fff !important; box-shadow: var(--scs-pill-rim) !important; }
${wrap} .sgdb-asset-toolbar button:not(#scs):is(.gpfocus, :hover) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; }
${wrap} .sgdb-asset-toolbar .size-slider:not(#scs) { border-radius: min(99px, var(--scs-pill-r, 99px)) !important; padding-inline: 1.6em !important; height: 40px !important; min-height: 0; margin: 0 !important; box-sizing: border-box; background: var(--scs-soft, rgba(255,255,255,.09)) !important; box-shadow: var(--scs-pill-rim) !important; }
${wrap} .sgdb-asset-toolbar .size-slider:not(#scs):is(.gpfocus, .gpfocuswithin) { background: var(--scs-select) !important; box-shadow: var(--scs-select-rim) !important; }
${wrap} .motd:not(#scs) { border-radius: calc(14px * var(--scs-k, 1)); outline: none !important; } ${wrap} .motd:not(#scs).gpfocus { box-shadow: 0 0 0 2px rgba(255,255,255,.75); }
#local-images-container:not(#scs) { margin-top: 14px; }
#local-images-container:not(#scs) .asset:not(#scs) { border-radius: calc(14px * var(--scs-k, 1)); background-color: rgba(255,255,255,.07) !important; }
#local-images-container:not(#scs) .action-button:not(#scs) { border-radius: 50% !important; background: rgba(28,30,40,.6) !important; backdrop-filter: blur(12px); box-shadow: var(--scs-pill-rim); }
#local-images-container:not(#scs) .action-button:not(#scs):is(.gpfocus, :hover) { background: #fff !important; }
.sgdb-modal .chips:not(#scs) .chip:not(#scs), #images-container .chips:not(#scs) .chip:not(#scs) { border-radius: calc(8px * var(--scs-k, 1)); }`;
}
