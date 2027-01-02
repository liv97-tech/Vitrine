import { CURVE, MOVE } from './motion';
import { classesOf } from './classes';
import { report } from './report';

/*
 * The volume that Steam shows for a moment when you change it. Steam still decides when and where it appears, also over games;
 * only its looks change here. Its slider keeps the level, from 0 to 1, in a variable, which is enough to draw the bar and the number.
 */
const LEVEL = '[style*="--normalized-slider-value"]';

export function volumeCss(): string {
  const c = classesOf('volume');
  report('Volume popup', c ? 'known' : 'not known');
  if (!c) return '';
  const box = `${c('VolumePopin')}:not(#scs)`, u = 'min(100vw / 1280, 100vh / 720)', px = (n: number) => `calc(${u} * ${n})`;
  return `
@keyframes scs-volume { from { opacity: 0; transform: translateY(12px) scale(.97) } }
@property --scs-level { syntax: "<integer>"; inherits: true; initial-value: 0; }
${box} { position: fixed !important; inset: 50% auto auto 50% !important; translate: -50% -50%; width: 50vw !important; min-width: 0 !important; max-width: none !important;
  height: auto !important; min-height: ${px(104)} !important; margin: 0 !important; padding: 0 ${px(36)} !important; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center;
  border: 1px solid rgba(255,255,255,.1) !important; border-radius: calc(${px(36)} * var(--scs-k, 1)) !important; background: var(--scs-sheen,) var(--scs-menu) !important; backdrop-filter: var(--scs-blur); box-shadow: var(--scs-rim), 0 10px 36px rgba(0,0,0,.45) !important;
  color: #fff; opacity: 1; transform: none; transition: opacity .2s, transform ${MOVE} ${CURVE}; animation: scs-volume .2s ease-out; }
${box}${c('VolumePopinHidden')} { opacity: 0 !important; transform: translateY(12px) scale(.97) !important; pointer-events: none; }
/* Buttons for the TV's own volume need more room than a bar. */
${box} * { border-color: transparent; }
${box} *::before, ${box} *::after { box-shadow: none !important; }
/* Sign, bar and number share the middle; the name of the speaker lies below them without pushing them up. */
${box} svg { width: ${px(38)} !important; height: ${px(38)} !important; color: #fff; }
${box} ${LEVEL} { --scs-level: calc(var(--normalized-slider-value) * 100); position: relative !important; flex: 1 1 auto; overflow: visible !important; height: ${px(18)} !important; min-height: 0 !important; margin: 0 ${px(78)} 0 ${px(14)} !important; padding: 0 !important; border-radius: min(99px, var(--scs-pill-r, 99px)) !important;
  background: linear-gradient(var(--scs-accent), var(--scs-accent)) 0 / calc(var(--normalized-slider-value) * 100%) 100% no-repeat, rgba(255,255,255,.18) !important; }
${box} ${LEVEL} > :not(svg, :has(svg)) { opacity: 0 !important; }
${box} ${LEVEL}::before { display: none !important; }
${box} ${LEVEL}::after { counter-reset: scs-level var(--scs-level); content: counter(scs-level) !important; display: block !important; position: absolute !important; inset: 50% ${px(-80)} auto auto !important; width: ${px(66)}; height: auto; transform: translateY(-50%) !important; background: none !important; text-align: right; font-size: ${px(28)}; line-height: 1; font-weight: 600; color: #fff; font-variant-numeric: tabular-nums; }
`;
}

/** What only counts while the popup is shown. It looks inside for the bar, which is costly to have on a page all the time (rareCss.ts). */
export function volumeInsideCss(): string {
  const c = classesOf('volume');
  if (!c) return '';
  const box = `${c('VolumePopin')}:not(#scs)`, u = 'min(100vw / 1280, 100vh / 720)', px = (n: number) => `calc(${u} * ${n})`;
  return `
${box}:not(:has(${LEVEL})) { width: auto !important; max-width: 80vw !important; }
${box}:has(${LEVEL}) :not(svg, svg *, ${LEVEL}, ${LEVEL} *) { background: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; margin: 0 !important; padding-left: 0 !important; padding-right: 0 !important; }
${box}:has(${LEVEL}) :not(${LEVEL}, ${LEVEL} *, svg *)::after { display: none !important; }
${box}:has(${LEVEL}) div:has(svg, ${LEVEL}):not(${LEVEL}, ${LEVEL} *) { display: flex !important; flex-direction: row !important; align-items: center !important; align-self: center !important; transform: none !important; top: auto !important; }
${box}:has(${LEVEL}) div:not(:has(svg, ${LEVEL})):not(${LEVEL}, ${LEVEL} *):not(:empty) { position: absolute !important; left: 0 !important; right: 0 !important; bottom: ${px(11)} !important; width: auto !important; text-align: center !important; font-size: ${px(13)} !important; line-height: 1.2 !important; color: rgba(255,255,255,.7) !important; }
${box} :has(${LEVEL}) { width: 100% !important; max-width: none !important; flex: 1 1 auto !important; box-sizing: border-box !important; }`;
}
