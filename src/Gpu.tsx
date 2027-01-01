import { callable } from '@decky/api';
import { Focusable } from '@decky/ui';
import { useEffect, useRef, useState } from 'react';
import { report } from './report';
import { usePoll } from './steam';

/*
 * The graphics card as LACT sees it, on the Performance page of Quick Access: how warm, how much power, the fans, and LACT's power limit
 * as a bar. Only the limit is ever changed. Everything else set in LACT, an undervolt for instance, stays as it is. No profiles: the
 * owner didn't want them.
 */
interface Card { name: string; temp: number; watts: number; fan: number; busy: number; cap: number; min: number; max: number; usual: number }
const ask = callable<[], Card | null>('gpu');
const limit = callable<[number], number>('gpu_limit');
const STEP = 5, LEFT = 11, RIGHT = 12;

export function Gpu() {
  const box = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [cap, setCap] = useState(0);
  const now = useRef(0), wait = useRef<any>(0), held = useRef(false), sending = useRef(false);
  usePoll(() => {
    const el = box.current, seen = !el || (el.ownerDocument.visibilityState !== 'hidden' && el.getClientRects().length > 0);
    if (seen) ask().then((c) => {
      setCard(c);
      if (c && !wait.current && !held.current && !sending.current) { now.current = c.cap; setCap(c.cap); }
    }, (e) => { report('LACT', String(e)); setCard(null); });
    return 0;
  }, 2000);
  useEffect(() => () => clearTimeout(wait.current), []);
  if (!card) return <div ref={box} />;
  /** LACT is told once the bar has come to rest. */
  const to = (v: number) => {
    const n = Math.max(card.min, Math.min(card.max, Math.round(v / STEP) * STEP));
    if (n === now.current) return;
    now.current = n; setCap(n);
    clearTimeout(wait.current);
    wait.current = setTimeout(async () => {
      wait.current = 0; sending.current = true;
      try { const got = await limit(n); report('LACT', got > 0 ? `limit ${got} W` : 'did not take the limit'); if (got > 0 && !wait.current) { now.current = got; setCap(got); } } catch (e) { report('LACT', String(e)); } finally { sending.current = false; }
    }, 700);
  };
  const turn = (e: any) => {
    const b = e?.detail?.button;
    if (b !== LEFT && b !== RIGHT) return;
    e.stopPropagation?.(); e.preventDefault?.();
    to(now.current + (b === RIGHT ? STEP : -STEP));
  };
  const point = (e: any) => { const b = e.currentTarget.getBoundingClientRect(); if (b.width) to(card.min + ((e.clientX - b.left) / b.width) * (card.max - card.min)); };
  const mouse = {
    onPointerDown: (e: any) => { held.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* then without */ } point(e); },
    onPointerMove: (e: any) => { if (held.current) point(e); },
    onPointerUp: () => { held.current = false; }, onPointerCancel: () => { held.current = false; },
  };
  const tile = (value: string, name: string) => <div className="scs-gpu-tile"><b>{value}</b><span>{name}</span></div>;
  return (
    <div ref={box} className="scs-gpu">
      <div className="scs-q-head">Graphics card</div>
      <div className="scs-gpu-row">{tile(`${Math.round(card.temp)}°`, 'Temperature')}{tile(`${Math.round(card.watts)} W`, 'Power')}</div>
      <div className="scs-gpu-row">{tile(card.fan > 0 ? String(card.fan) : 'Off', card.fan > 0 ? 'Fan, turns a minute' : 'Fans')}{tile(`${card.busy}%`, 'In use')}</div>
      <div className="scs-q-head">Power limit</div>
      <Focusable noFocusRing className="scs-q-bright scs-q-watt" focusClassName="scs-focus" onActivate={() => {}} onGamepadDirection={turn}
        {...({ role: 'slider', 'aria-label': 'Power limit', 'aria-valuemin': card.min, 'aria-valuemax': card.max, 'aria-valuenow': cap, style: { '--scs-lv': (cap - card.min) / Math.max(1, card.max - card.min) }, ...mouse } as any)}>
        <div className="scs-q-lit-part" />
        <svg viewBox="0 0 36 36" fill="currentColor"><path d="M20 3 7 21h9l-2 12 14-19h-9z" /></svg>
        <span>{cap} W</span>
      </Focusable>
      <div className="scs-gpu-note">Lower is cooler and quieter. Usual for this card: {card.usual} W</div>
    </div>
  );
}

export const gpuCss = (): string => {
  const px = (n: number) => `calc(var(--scs-u, 1) * ${n}px)`;
  return `
.scs-quick .scs-gpu { color: #fff; } .scs-quick .scs-gpu :is(.scs-gpu-tile span, .scs-gpu-note, .scs-q-head) { color: rgba(255,255,255,.78); }
.scs-gpu { display: flex; flex-direction: column; gap: ${px(8)}; }
.scs-gpu-row { display: flex; gap: ${px(8)}; }
.scs-gpu-tile { flex: 1; min-width: 0; box-sizing: border-box; padding: ${px(10)} ${px(13)}; border-radius: calc(${px(18)} * var(--scs-k, 1)); background: rgba(255,255,255,.14); }
.scs-gpu-tile b { display: block; font-size: ${px(20)}; line-height: 1.25; font-weight: 600; font-variant-numeric: tabular-nums; } .scs-gpu-tile span { display: block; font-size: ${px(11.5)}; line-height: 1.35; white-space: nowrap; }
.scs-q-bright.scs-q-watt { margin-bottom: 0; }
.scs-gpu-note { padding: 0 ${px(4)}; font-size: ${px(11.5)}; line-height: 1.4; }`;
};
