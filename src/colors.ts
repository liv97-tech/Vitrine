import { PULSE, PULSE_STEPS, inSteps } from './restful';
import { getSettings, lowPower } from './settings';
import { settingsOpen } from './settingsPage';

/*
 * The colours, after Scarlett's BackgroundChoice and Palette (MIT, (c) 2026 Hussein Eltarras). A background is one quiet
 * tint; every surface is worked out from it on Scarlett's own steps, so they keep their contrast whatever the tint.
 */

type Rgb = [number, number, number];
export interface Choice { data: string; label: string; swatch: string }

const DEFAULT_ACCENT = '#4CC2FF';
export const BACKGROUNDS: Choice[] = [
  { data: 'charcoal', label: 'Charcoal', swatch: '#1C1C1C' }, { data: 'black', label: 'Black (OLED)', swatch: '#000000' },
  { data: 'slate', label: 'Slate', swatch: '#152232' }, { data: 'midnight', label: 'Midnight', swatch: '#14183E' },
  { data: 'plum', label: 'Plum', swatch: '#32133A' }, { data: 'forest', label: 'Forest', swatch: '#0E2C1B' },
  { data: 'cocoa', label: 'Cocoa', swatch: '#38200E' },
];

export const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const PAGE = 28; // how bright Scarlett's page is

// bg, page, sunken, raised, focused, divider, border
const NAMES = ['bg', 'page', 'sunken', 'raised', 'focused', 'divider', 'border'];
const STEPS = [10, 28, 19, 40, 58, 46, 74];
const TINT_STEPS = [16, 28, 19, 40, 58, 60, 94]; // outlines need more on a tint to be seen, and the darkest one some light to have a colour at all
const BLACK_STEPS = [0, 0, 0, 20, 42, 38, 64];

function surfaces(choice: string): Rgb[] {
  const grey = (steps: number[]) => steps.map((s) => [s, s, s] as Rgb);
  if (choice === 'black') return grey(BLACK_STEPS);
  const preset = BACKGROUNDS.find((b) => b.data === choice && b.data !== 'charcoal');
  let base: Rgb | undefined = preset && parse(preset.swatch);
  if (!base && isHex(choice)) {
    // A colour of your own is brought to the page's brightness and most of its strength, so white text stays readable.
    const c = parse(choice);
    const l = luma(c);
    base = l < 1 ? [PAGE, PAGE, PAGE] : (c.map((v) => Math.min(120, (v * PAGE) / l) * 0.8 + PAGE * 0.2) as Rgb);
  }
  if (!base) return grey(STEPS);
  return TINT_STEPS.map((s) => base!.map((v) => Math.min(255, Math.round((v * s) / PAGE))) as Rgb);
}

/**
 * How round everything else is, next to the windows, which take the setting as it is. From 24 on, the shapes are as they were drawn: tiles,
 * covers and buttons by --scs-k, and what has round ends, such as the bar, by --scs-pill-r. Below that all of them follow, down to square.
 */
export const roundness = (corner: unknown) => Math.max(0, Math.min(1, (Number(corner) || 0) / 24));
const roundVars = (corner: unknown) => { const k = roundness(corner); return [`--scs-k: ${Math.round(k * 1000) / 1000}`, `--scs-pill-r: ${k < 1 ? `calc(min(100vw / 1280, 100vh / 720) * ${Math.round(k * 280) / 10})` : '99px'}`]; };

/** The edge of the glass on the selected game: one fine line, brighter at the top and the bottom, as on the menus. */
export const glassEdge = `border: 0; box-shadow: var(--scs-tile-edge, inset 0 0 0 1px rgba(255,255,255,.16), inset 0 1px 0 rgba(255,255,255,.4));`;
const glassRing = `
.scs-ring:not(#scs) { border-color: transparent; }
.scs-ring:not(#scs)::before { content: ""; position: absolute; inset: calc(.5em - 3px); border-radius: calc(1.4em * var(--scs-k, 1)); ${glassEdge} }
/* Small tiles glow too little to stand out by that alone. */
.scs-above .scs-ring:not(#scs)::before { background: none; box-shadow: 0 0 0 2.5px rgba(255,255,255,.95); }
.scs-cover:not(#scs)::after { inset: 0; border-radius: calc(1.3em * var(--scs-k, 1)); ${glassEdge} }`;

/** The selected game lights up what is around it: its own picture, blurred and brightened, behind all the tiles. */
const gameGlow = `
.scs-glow .scs-sel .scs-halo.scs-ready:not(#scs) { inset: -.5em; width: calc(100% + 1em); height: calc(100% + 1em); opacity: .9; filter: blur(1.7em) saturate(1.45) brightness(1.4); }
.scs-cover .scs-cover-glow.scs-ready:not(#scs) { inset: -.35em; width: calc(100% + .7em); height: calc(100% + .7em); opacity: .9; border-radius: calc(1.3em * var(--scs-k, 1)); filter: blur(.95em) saturate(1.4) brightness(1.3); }
.scs-side.scs-now:not(.scs-focus):not(#scs) { background: var(--scs-soft, rgba(255,255,255,.1)); box-shadow: var(--scs-soft-rim, none); }
.scs-side.scs-now:not(#scs)::before { display: none; }
.scs-lib-search:not(#scs) { background: var(--scs-soft, rgba(255,255,255,.1)); box-shadow: var(--scs-soft-rim, none); }
.scs-lib-keys .scs-bumper:not(#scs), .scs-lib .scs-key:not(#scs) { border: .1em solid rgba(255,255,255,.75); background: none; box-shadow: none; font-weight: 600; }
.scs-cover-store:not(#scs), .scs-cover-get:not(#scs) { background: var(--scs-soft, none), rgba(10,12,18,.62); box-shadow: none; }
.scs-time svg:not(#scs) { color: #fff; opacity: .75; }`;

/**
 * That light breathes, slowly and only a little. It rests while a game runs or a menu is open. What breathes is a box around it: the blur inside
 * is then drawn once and only faded, where on the same element it was worked out again for every step.
 */
const pulseCss = `
.scs-glow .scs-sel .scs-halo-box:has(> .scs-ready), .scs-cover.scs-focus .scs-glow-box:has(> .scs-ready) { will-change: opacity; animation: scs-pulse ${PULSE}ms linear .35s infinite alternate; }
.scs-busy .scs-sel .scs-halo-box:not(#scs), body:has(.scs-layer) .scs-halo-box:not(#scs) { animation-play-state: paused; }
${inSteps('scs-pulse', (k) => `opacity: ${Math.round((1 - 0.4444 * k) * 1000) / 1000}`, PULSE_STEPS)}`;

/** The colours as CSS variables, for the plugin's own parts and, where they were changed, for the Scarlett Look theme. */
export function colorCss(): string {
  const s = getSettings();
  // Without an accent colour the small things (dots, bars, switches) are plain white, and what is selected is glass.
  const accent = s.pure ? '#F0F0F0' : isHex(s.accent) ? s.accent : DEFAULT_ACCENT;
  const glassy = s.pure || s.highlight === 'glass';
  const ring = s.pure ? '#FFFFFF' : s.highlight === 'accent' ? accent : isHex(s.highlight) ? s.highlight : '#FFFFFF';
  const all = surfaces(s.background);
  // Text on the accent colour: dark unless the colour itself is.
  const on = luma(parse(accent)) > 115 ? '#111111' : '#FFFFFF';
  const own = [`--scs-accent: ${accent}`, `--scs-on-accent: ${on}`, `--scs-corner: ${Math.max(0, Math.min(60, Number(s.corner) || 0))}px`, ...roundVars(s.corner), `--scs-ring: ${glassy ? 'rgba(255,255,255,.7)' : ring}`, ...all.map((c, i) => `--scs-${NAMES[i]}: ${c.join(' ')}`)];
  // See-through menus. Without liquid glass Settings is one flat colour, and there they are solid.
  const flat = !s.liquid && settingsOpen();
  const glass = flat ? 0 : Math.max(0, Math.min(80, Number(s.glass) || 0));
  // One glass for everything: colours come through stronger, and a single fine edge is lit from above. No lines or boxes inside it.
  const liquid = s.liquid;
  const lens = lowPower() ? 'none' : s.liquid ? 'blur(30px) saturate(1.9) brightness(.94)' : 'blur(24px)';
  const rim = 'inset 0 1px 0 rgba(255,255,255,.3), inset 0 0 0 1px rgba(255,255,255,.09)';
  const sheen = 'linear-gradient(rgba(255,255,255,.06), rgba(255,255,255,0) 45%)';
  own.push(`--scs-lens: ${lens}`, `--scs-rim: ${liquid ? rim : 'inset 0 1px 0 rgba(255,255,255,.1)'}`, `--scs-pill-sheen: ${s.liquid ? `${sheen},` : ' '}`, `--scs-pill-rim: ${s.liquid ? rim : '0 0 #0000'}`, `--scs-sheen: ${liquid ? `${sheen},` : ' '}`);
  own.push(`--scs-menu: rgb(${all[1].join(' ')} / ${1 - glass / 100})`, `--scs-blur: ${glass ? lens : 'none'}`);
  for (const [name, value] of [['game', s.gameGlass], ['pause', s.pauseGlass]] as const) {
    const clear = flat ? 0 : Number(value) >= 0 ? Math.min(95, Number(value)) : glass;
    own.push(`--scs-${name}-solid: ${1 - clear / 100}`, `--scs-${name}: rgb(${all[1].join(' ')} / ${1 - clear / 100})`, `--scs-${name}-blur: ${clear ? lens : 'none'}`);
  }
  own.push(...(s.pure ? [
    '--scs-select: linear-gradient(rgba(255,255,255,.27), rgba(255,255,255,.27))', '--scs-on-select: #FFFFFF',
    '--scs-select-rim: inset 0 0 0 1.5px rgba(255,255,255,.62)',
    '--scs-spot: radial-gradient(circle closest-side, rgba(255,255,255,.22) 96%, transparent)',
  ] : [`--scs-select: ${accent}`, `--scs-on-select: ${on}`, '--scs-select-rim: none', `--scs-spot: radial-gradient(circle closest-side, ${accent} 77%, transparent 79%)`]));
  // Things you can press or that lie on a page: glass as well, only quieter than what is selected.
  own.push(...(s.liquid ? ['--scs-soft: linear-gradient(rgba(255,255,255,.09), rgba(255,255,255,.09))', '--scs-soft-rim: 0 0 #0000'] : ['--scs-tile-edge: inset 0 0 0 1px rgba(255,255,255,.12)']));
  // The light of a game's picture covers the page, so a colour you chose lies over it. Charcoal is that light alone.
  if (s.background !== 'charcoal') own.push(`--scs-tint: linear-gradient(rgb(${all[1].join(' ')} / .72), rgb(${all[1].join(' ')} / .72))`);
  own.push(`--scs-edge: ${s.liquid ? 'transparent' : 'rgba(255,255,255,.13)'}`); // glass has its one lit edge already
  own.push(`--scs-bar: ${1 - Math.max(0, Math.min(100, Number(s.barHome) || 0)) / 100}`);
  // One accent for all of Steam, so this one stands in for the theme's own picker. The others only if they were changed.
  const theme: string[] = [`--scl-accent: ${accent}`, `--scl-on-accent: ${on}`];
  if (ring !== '#FFFFFF') theme.push(`--scl-highlight: ${ring}`);
  if (s.background !== 'charcoal') {
    theme.push(...all.map((c, i) => `--scl-${NAMES[i]}: rgb(${c.join(' ')})`), `--scl-bg-rgb: ${all[0].join(' ')}`);
  }
  const simple = lowPower() ? '\n*:not(#scs):not(#scs):not(#scs):not(#scs):not(#scs), *:not(#scs):not(#scs):not(#scs):not(#scs):not(#scs)::before, *:not(#scs):not(#scs):not(#scs):not(#scs):not(#scs)::after { backdrop-filter: none !important; }' : '';
  return `${simple}:root:root { ${[...own, ...theme].join('; ')}; }${glassy ? glassRing : ''}${s.pure ? gameGlow : ''}${s.glow && s.pulse && s.animations ? pulseCss : ''}`;
}

/** Decky's picker speaks "hsla(200, 50%, 40%, 1)". */
export function hslToHex(text: string): string {
  const [h, sat, l] = (text.match(/[\d.]+/g) ?? []).map(Number);
  const a = (sat / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = parse(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}
