import { getFocusNavController } from '@decky/ui';
import { useEffect, useState } from 'react';
import { LINES } from './footerBar';

/*
 * The signs on Scarlett's own pages, for what is in your hands: keys of the keyboard as Steam names them, the shapes of a
 * PlayStation controller, or letters. Follows Steam's own switch, the same one its button hints follow.
 */
type Button = 'a' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt';
type Kind = 'keys' | 'ps' | 'switch' | 'pad';
const KEYBOARD = 2, PLAYSTATION = [33, 34, 45, 48], NINTENDO = [38, 39, 40, 41, 51]; // Steam's numbers
const NAMES: Record<Kind, Record<Button, string>> = {
  pad: { a: 'A', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT' },
  keys: { a: 'Enter', x: 'F3', y: 'F4', lb: 'F6', rb: 'F7', lt: '⇧ F6', rt: '⇧ F7' },
  ps: { a: 'cross', x: 'square', y: 'triangle', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2' },
  switch: { a: 'A', x: 'X', y: 'Y', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR' },
};
const nav = () => getFocusNavController() as any;
export function kind(): Kind {
  try {
    if (nav()?.NavigationSource?.Value?.eActivationSourceType === KEYBOARD) return 'keys';
    const type = Number(nav()?.NavigationSourceGlyphInfo?.Value?.nControllerType);
    return PLAYSTATION.includes(type) ? 'ps' : NINTENDO.includes(type) ? 'switch' : 'pad';
  } catch { return 'pad'; }
}

export function Sign({ of, className }: { of: Button; className: string }) {
  const [now, set] = useState(kind);
  useEffect(() => {
    const look = () => set(kind());
    const subs = ['NavigationSource', 'NavigationSourceGlyphInfo'].map((n) => { try { return nav()?.[n]?.Subscribe?.(look); } catch { return null; } });
    look();
    return () => subs.forEach((s) => { try { s?.Unsubscribe?.(); } catch { /* already gone */ } });
  }, []);
  const name = NAMES[now][of];
  return <b className={`${className}${now === 'keys' ? ' scs-cap' : ''}`}>{name in LINES ? <svg viewBox="4 4 16 16" width="1.25em" height="1.25em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d={LINES[name as keyof typeof LINES]} /></svg> : name}</b>;
}

/** "Select" and "Back" as the hints in the pause menu, which is drawn without React. */
export function pauseHints(): string {
  const now = kind();
  const sign = (keys: string, pad: keyof typeof LINES) => (now === 'keys' ? `<b>${keys}</b>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10.4" stroke-width="1.5" stroke-opacity=".8"/><path stroke-width="1.8" d="${LINES[pad]}"/></svg>`);
  return `${sign('Enter', now === 'ps' ? 'cross' : 'a')}<span>Select</span>${sign('Esc', now === 'ps' ? 'circle' : 'b')}<span>Back</span>`;
}
