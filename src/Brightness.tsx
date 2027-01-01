import { callable } from '@decky/api';
import { Focusable } from '@decky/ui';
import { useEffect, useRef, useState } from 'react';
import { report } from './report';
import { onAnyMenu } from './steam';

/*
 * The brightness of the picture, right under the volume in Quick Access. A TV can't be asked to dim itself, so SteamOS dims the picture:
 * gamescope in Game Mode, the desktop itself in desktop mode. The helper (main.py) knows which.
 */
const ask = callable<[number], number>('brightness');
const LEAST = 10, STEP = 5, LEFT = 11, RIGHT = 12;

/** After a start gamescope knows nothing of the level chosen earlier. Asking for it also sets it again. */
export const restoreBrightness = () => { ask(-1).then((v) => report('Brightness', String(v)), (e) => report('Brightness', String(e))); };

export function Brightness() {
  const [level, setLevel] = useState<number | null>(null);
  const now = useRef<number>(100), wanted = useRef<number | null>(null), busy = useRef(false), held = useRef(false);
  const read = () => { if (!busy.current && !held.current) ask(-1).then((v) => { const ok = typeof v === 'number' && v >= 0; if (ok) now.current = v; setLevel(ok ? v : null); }, () => setLevel(null)); };
  useEffect(() => { read(); return onAnyMenu((open) => { if (open) read(); }); }, []);
  // Only the last level counts while one is still on its way.
  const send = async () => {
    if (busy.current) return;
    busy.current = true;
    try { while (wanted.current !== null) { const v = wanted.current; wanted.current = null; await ask(v); } } catch (e) { report('Brightness', String(e)); } finally { busy.current = false; }
  };
  const to = (v: number) => {
    const n = Math.max(LEAST, Math.min(100, Math.round(v)));
    if (n === now.current) return;
    now.current = n; wanted.current = n; setLevel(n); send();
  };
  if (level === null) return null;
  const turn = (e: any) => {
    const button = e?.detail?.button;
    if (button !== LEFT && button !== RIGHT) return;
    e.stopPropagation?.(); e.preventDefault?.();
    to((button === RIGHT ? Math.floor(now.current / STEP) + 1 : Math.ceil(now.current / STEP) - 1) * STEP);
  };
  const point = (e: any) => { const b = e.currentTarget.getBoundingClientRect(); if (b.width) to(((e.clientX - b.left) / b.width) * 100); };
  const mouse = {
    onPointerDown: (e: any) => { held.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* then without */ } point(e); },
    onPointerMove: (e: any) => { if (held.current) point(e); },
    onPointerUp: () => { held.current = false; }, onPointerCancel: () => { held.current = false; },
  };
  return (
    <Focusable noFocusRing className="scs-q-bright" focusClassName="scs-focus" onActivate={() => {}} onGamepadDirection={turn}
      {...({ role: 'slider', 'aria-label': 'Brightness', 'aria-valuemin': LEAST, 'aria-valuemax': 100, 'aria-valuenow': level, style: { '--scs-lv': level / 100 }, ...mouse } as any)}>
      <div className="scs-q-lit-part" />
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><circle cx="18" cy="18" r="6" fill="currentColor" /><path d="M18 4v3M18 29v3M4 18h3M29 18h3M8.1 8.1l2.1 2.1M25.8 25.8l2.1 2.1M8.1 27.9l2.1-2.1M25.8 10.2l2.1-2.1" /></svg>
      <span>{level}</span>
    </Focusable>
  );
}

export const brightnessCss = (ring: string): string => {
  const px = (n: number) => `calc(var(--scs-u, 1) * ${n}px)`, id = ':not(#scs)'.repeat(7);
  return `
.scs-quick.scs-q-mid${id} { margin: 0 calc(-1 * var(--scs-br, 0px)) 0 calc(-1 * var(--scs-bl, 0px)) !important; order: 0; }
.scs-q-bright { position: relative; box-sizing: border-box; height: ${px(45)}; margin-bottom: ${px(8)}; border-radius: calc(${px(18)} * var(--scs-k, 1)); background: rgba(255,255,255,.12); cursor: pointer; touch-action: none; }
.scs-q-lit-part { position: absolute; inset: 0 auto 0 0; width: calc(${px(50)} + (100% - ${px(50)}) * var(--scs-lv, 1)); background: rgba(255,255,255,.92); border-radius: inherit; pointer-events: none; }
.scs-q-bright svg { position: absolute; left: ${px(25)}; top: 50%; width: ${px(21)}; height: ${px(21)}; transform: translateY(-50%); color: #15171f; pointer-events: none; }
.scs-q-bright span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; padding-right: ${px(15)}; font-size: ${px(14)}; font-weight: 600; font-variant-numeric: tabular-nums; text-shadow: none; pointer-events: none;
  --scs-fill: calc(${px(50)} + (100% - ${px(50)}) * var(--scs-lv, 1)); background: linear-gradient(90deg, #15171f var(--scs-fill), #fff var(--scs-fill)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.scs-q-bright.scs-focus { box-shadow: ${ring}; }`;
};
