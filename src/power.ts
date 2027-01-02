import { callable } from '@decky/api';
import { batteryNow } from './battery';
import { toNow } from './downloads';
import { resting } from './guard';
import { report } from './report';
import { getSettings, onSettings, setLow } from './settings';
import { runningIds } from './steam';

/*
 * What is going on, and whether Vitrine should hold back for it. Nothing of this changes a setting: it is only a state the rest of the
 * plugin looks at, and when it is over everything is as it was. Most of it Steam knows already; only the graphics card has to be read.
 */
export type Power = 'auto' | 'full' | 'save';
export const POWER: Record<Power, string> = { auto: 'Automatic', full: 'Always full', save: 'Always saving' };
/** `rest`: the slow movements stand still. `calm`: on battery, they aren't even prepared. `low`: simpler glass and no animations as well. */
export interface State { rest: boolean; calm: boolean; low: boolean; why: string }
const FULL: State = { rest: false, calm: false, low: false, why: '' };
const LOOK = 2000, LOW = 20, AGAIN = 23, CARD = 10_000, BUSY = 70, FREE = 35, HOLD = 5 * 60_000;

let state = FULL;
const heard = new Set<() => void>();
export const powerNow = () => state;
export const onPower = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };

export interface Facts { mode: Power; game: boolean; battery: { level: number; plugged: boolean } | null; download: boolean; busy: boolean; wasLow: boolean }
export function decide({ mode, game, battery, download, busy, wasLow }: Facts): State {
  if (mode === 'full') return FULL;
  const loose = !!battery && !battery.plugged, low = loose && battery.level < (wasLow ? AGAIN : LOW);
  const why = low ? 'the battery is low' : loose ? 'on battery' : mode === 'save' ? 'always, as you chose' : game ? 'a game is running' : download ? 'a download is running' : busy ? 'the graphics card is busy' : '';
  return why ? { rest: true, calm: loose || mode === 'save', low, why } : FULL;
}

/** Busy means twice in a row, so that opening a page doesn't count; and it holds for a while, as our own movement must not switch it on and off. */
export function busyWith() {
  let on = false, times = 0, since = 0;
  return (percent: number, now: number) => {
    const turns = on ? percent < FREE && now - since > HOLD : percent >= BUSY;
    times = turns ? times + 1 : 0;
    if (times >= 2) { on = !on; times = 0; since = now; }
    return on;
  };
}

const card = callable<[], number>('gpu_busy');
export function watchPower(): () => void {
  let download = false, busy = false, read = 0, off: any, done = false;
  const weigh = busyWith();
  const look = () => {
    if (done) return;
    const next = decide({ mode: getSettings().power, game: runningIds().length > 0, battery: batteryNow(), download, busy, wasLow: state.low });
    if (next.why === state.why && next.low === state.low && next.calm === state.calm) return;
    state = next;
    report('Power', next.why || 'full');
    setLow(next.low);
    heard.forEach((f) => { try { f(); } catch (e) { console.error('[Scarlett Shell] power', e); } });
  };
  try { off = (window as any).SteamClient.Downloads.RegisterForDownloadOverview((o: any) => { const n = toNow(o); download = !!n && !n.paused; look(); }); } catch { /* then without */ }
  const timer = setInterval(() => {
    if (resting()) return; // a game is in front: nothing of ours can be seen
    look();
    // The card is only asked where the answer could change something.
    if (getSettings().power !== 'auto' || (state.why && !busy) || Date.now() - read < CARD) return;
    read = Date.now();
    card().then((n) => { if (n >= 0) { busy = weigh(n, Date.now()); look(); } }, () => { /* not to be had here */ });
  }, LOOK);
  const changed = onSettings(look);
  look();
  return () => { done = true; clearInterval(timer); changed(); try { off?.unregister?.(); } catch { /* gone */ } state = FULL; setLow(false); };
}
