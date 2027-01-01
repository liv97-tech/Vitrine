import { Focusable } from '@decky/ui';
import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { COLOURED, COLOURS, LightMode, MODES, glowOf, useLights } from './lights';
import { setSettings, useSettings } from './settings';

/*
 * The light strip in Quick Access: a tile in the colours it has right now. A unfolds how bright it is and what it shows, X switches
 * it on and off.
 */
const LEAST = 5, STEP = 5, LEFT = 11, RIGHT = 12;

function Level() {
  const { lightsLevel: level } = useSettings(), held = useRef(false);
  const to = (v: number) => { const n = Math.max(LEAST, Math.min(100, Math.round(v / STEP) * STEP)); if (n !== level) setSettings({ lightsLevel: n }); };
  const turn = (e: any) => {
    const b = e?.detail?.button;
    if (b !== LEFT && b !== RIGHT) return;
    e.stopPropagation?.(); e.preventDefault?.(); to(level + (b === RIGHT ? STEP : -STEP));
  };
  const point = (e: any) => { const b = e.currentTarget.getBoundingClientRect(); if (b.width) to(((e.clientX - b.left) / b.width) * 100); };
  const mouse = {
    onPointerDown: (e: any) => { held.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* then without */ } point(e); },
    onPointerMove: (e: any) => { if (held.current) point(e); },
    onPointerUp: () => { held.current = false; }, onPointerCancel: () => { held.current = false; },
  };
  return (
    <Focusable noFocusRing className="scs-q-bright scs-l-level" focusClassName="scs-focus" onActivate={() => {}} onGamepadDirection={turn}
      {...({ role: 'slider', 'aria-label': 'Brightness of the lights', 'aria-valuemin': LEAST, 'aria-valuemax': 100, 'aria-valuenow': level, style: { '--scs-lv': level / 100 }, ...mouse } as any)}>
      <div className="scs-q-lit-part" />
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2ZM9 20v1a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9Z" /></svg>
      <span>{level}</span>
    </Focusable>
  );
}

export function LightsTile() {
  const s = useSettings(), { there, colours } = useLights(), [open, setOpen] = useState(false), last = useRef(0);
  if (!there || !s.lights) return null;
  // A press can arrive both ways, as a button and as a click.
  const once = (f: () => void) => () => { if (Date.now() - last.current < 150) return; last.current = Date.now(); f(); };
  const unfold = () => setOpen(!open), turn = () => setSettings({ lightsOn: !s.lightsOn }), choose = (lightsMode: LightMode) => setSettings({ lightsMode, lightsOn: true });
  const glow = glowOf(s, colours);
  return (
    <Focusable className="scs-lights" flow-children="column" {...(open ? { onCancelButton: () => setOpen(false), onCancelActionDescription: 'Close' } : {})}>
      <Focusable noFocusRing className={`scs-l-tile${s.lightsOn ? ' scs-l-on' : ''}`} focusClassName="scs-focus" style={{ '--scs-glow': glow } as any}
        onActivate={once(unfold)} onOKActionDescription={open ? 'Close' : 'Open'} onSecondaryButton={turn} onSecondaryActionDescription={s.lightsOn ? 'Turn off' : 'Turn on'}>
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2ZM9 20v1a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9Z" /></svg>
        <div><b>Lights</b><span>{s.lightsOn ? MODES[s.lightsMode][0] : 'Off'}</span></div>
        <i className={open ? 'scs-l-up' : ''}><Icon name="expand" /></i>
      </Focusable>
      {open && <>
        <Level />
        <Focusable noFocusRing className={`scs-l-row${s.lightsOn ? '' : ' scs-l-now'}`} focusClassName="scs-focus" onActivate={once(() => setSettings({ lightsOn: false }))} onOKActionDescription="Turn off"><i /><div><b>Off</b></div></Focusable>
        {(Object.keys(MODES) as LightMode[]).map((m) => (
          <div key={m}>
            <Focusable noFocusRing className={`scs-l-row${s.lightsOn && s.lightsMode === m ? ' scs-l-now' : ''}`} focusClassName="scs-focus" onActivate={once(() => choose(m))} onOKActionDescription="Select">
              <i /><div><b>{MODES[m][0]}</b><span>{MODES[m][1]}</span></div>
            </Focusable>
            {s.lightsMode === m && COLOURED.includes(m) && <Focusable className="scs-l-colours" flow-children="row">
              {COLOURS.map(([c, name]) => <Focusable key={c} noFocusRing className={`scs-l-dot${s.lightsColour === c ? ' scs-l-this' : ''}`} focusClassName="scs-focus" style={{ background: c }} onActivate={once(() => setSettings({ lightsColour: c, lightsOn: true }))} onOKActionDescription={name} {...({ 'aria-label': name } as any)} />)}
            </Focusable>}
          </div>
        ))}
      </>}
    </Focusable>
  );
}

export const lightsCss = (ring: string): string => {
  const px = (n: number) => `calc(var(--scs-u, 1) * ${n}px)`;
  return `
.scs-lights { display: flex; flex-direction: column; gap: ${px(6)}; }
.scs-lights b { display: block; font-size: ${px(14)}; line-height: 1.35; font-weight: 600; } .scs-lights b + span { display: block; font-size: ${px(12)}; line-height: 1.35; opacity: .8; }
.scs-l-tile { position: relative; display: flex; align-items: center; gap: ${px(12)}; min-height: ${px(58)}; box-sizing: border-box; padding: ${px(8)} ${px(14)}; border-radius: calc(${px(18)} * var(--scs-k, 1)); background: rgba(255,255,255,.12); cursor: pointer; isolation: isolate; }
.scs-l-tile::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: linear-gradient(rgba(10,8,18,.26), rgba(10,8,18,.26)), var(--scs-glow); opacity: 0; transition: opacity .25s; } .scs-l-on::before { opacity: 1; }
.scs-l-tile > svg { flex: none; width: ${px(22)}; height: ${px(22)}; } .scs-l-tile > div { flex: 1; min-width: 0; text-shadow: 0 1px 3px rgba(0,0,0,.55); }
.scs-l-tile > i { display: grid; place-items: center; width: ${px(28)}; height: ${px(28)}; font-size: ${px(20)}; opacity: .85; transition: transform .15s; } .scs-l-tile > .scs-l-up { transform: rotate(180deg); }
.scs-l-tile.scs-focus, .scs-l-dot.scs-focus { box-shadow: ${ring}; } .scs-q-bright.scs-l-level { margin: ${px(3)} 0; }
.scs-l-row { display: flex; align-items: center; gap: ${px(12)}; padding: ${px(7)} ${px(14)}; border-radius: calc(${px(14)} * var(--scs-k, 1)); cursor: pointer; } .scs-l-row.scs-focus { background: rgba(255,255,255,.18); box-shadow: inset 0 0 0 ${px(2)} rgba(255,255,255,.85); }
.scs-l-row > i { flex: none; box-sizing: border-box; width: ${px(18)}; height: ${px(18)}; border-radius: 50%; border: ${px(2)} solid rgba(255,255,255,.55); } .scs-l-now > i { border: ${px(5.5)} solid #fff; }
.scs-l-colours { display: flex; justify-content: space-between; padding: ${px(7)} ${px(14)} ${px(9)} ${px(44)}; }
.scs-l-dot { width: ${px(21)}; height: ${px(21)}; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255,255,255,.35); } .scs-l-this { outline: ${px(2)} solid #fff; outline-offset: ${px(2)}; }`;
};
