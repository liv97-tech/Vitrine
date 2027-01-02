import { usePoll } from './steam';

/** The battery of a handheld or a laptop, drawn like every other icon. Steam's own one is left out of the bar. */
export interface Battery { level: number; plugged: boolean; /** The number beside it. */ percent: boolean }
const FULL = 3, CHARGING = 2, MAINS = 2, LOW = 15;

/** Steam has a switch for the number already, in Settings > Power. Ours is that same one, so that the two can't say different things. */
const prefs = () => { const p = (window as any).settingsStore?.GetBatteryPreferences?.(); return p?.Value ?? p; };
export const percentOn = (): boolean => { try { return !!prefs()?.bShowBatteryPercentage; } catch { return false; } };
export function setPercent(on: boolean) { try { (window as any).settingsStore.SetBatteryPreferences({ ...prefs(), bShowBatteryPercentage: on }); } catch (e) { console.error('[Scarlett Shell] battery percentage:', e); } }

/** Nothing on a PC without a battery. */
export function batteryNow(): Battery | null {
  const s = (window as any).SystemPowerStore, level = Number(s?.m_flBatteryLevel);
  if (!s?.m_bHasBattery || !Number.isFinite(level)) return null;
  return { level: Math.round(Math.min(1, Math.max(0, level)) * 100), plugged: s.m_eBatteryState === CHARGING || s.m_eBatteryState === FULL || s.m_eACState >= MAINS, percent: percentOn() };
}
export const useBattery = () => usePoll(batteryNow, 2000);
const SLOW = 3;
/** What it is doing, and how long it will last once Steam is sure enough of that. */
export function batteryState(): string {
  const s = (window as any).SystemPowerStore, left = Number(s?.m_nBatterySecondsRemaining);
  if (s?.m_eBatteryState === FULL) return 'Fully charged';
  if (s?.m_eACState === SLOW) return 'Slow charger';
  if (s?.m_eBatteryState === CHARGING) return 'Charging';
  if (s?.m_eACState >= MAINS) return 'Plugged in';
  if (!(left >= 60 && left < 48 * 3600) || !(s.m_eBatteryTimeConfidence > 0)) return 'On battery';
  const five = Math.max(1, Math.round(left / 300)) * 5, h = Math.floor(five / 60), m = five % 60;
  return `About ${[h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')} left`;
}
export const batteryName = (b: Battery) => `Battery ${b.level}%`;

const BOLT = 'M11.9 7.7 7.9 12.6h2.5l-.9 3.7 4-4.9h-2.5z';
/** An outline with as much in it as is left. The bolt is cut out of that, so it can be seen on any colour. */
export function batteryHtml(b: Battery): string {
  const width = Math.max(1.6, 14.6 * b.level / 100).toFixed(1), low = b.level <= LOW && !b.plugged;
  const frame = '<rect x="1.4" y="6.4" width="18.6" height="11.2" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M21.4 10v4c.9-.3 1.5-1.1 1.5-2s-.6-1.7-1.5-2z"/>';
  const inside = `<rect x="3.4" y="8.4" width="${width}" height="7.2" rx="1.5"${low ? ' fill="#FF5B50"' : ''}${b.plugged ? ' mask="url(#scs-bolt)"' : ''}/>`;
  const bolt = b.plugged ? `<mask id="scs-bolt" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><path d="${BOLT}" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/></mask><path d="${BOLT}"/>` : '';
  return `<svg class="scs-bat" viewBox="0 0 24 24" fill="currentColor">${frame}${inside}${bolt}</svg>${b.percent ? `<span class="scs-bat-n">${b.level}%</span>` : ''}`;
}
export const BatterySign = ({ b }: { b: Battery }) => <span className="scs-bat-box" dangerouslySetInnerHTML={{ __html: batteryHtml(b) }} />;

export const batteryCss = `
.scs-bat-box { display: flex; align-items: center; gap: .55em; } .scs-bat-box.scs-bat-box > .scs-bat { width: 2.7em; height: 2.7em; flex: none; opacity: .88; filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }
.scs-bat-n { font-size: 1.5em; line-height: 1; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.scs-focus > .scs-bat-box.scs-bat-box > .scs-bat { filter: none; opacity: 1; }
.scs-dock .scs-tab:has(.scs-bat-n) { width: auto; min-width: 5em; padding: 0 1.1em; } .scs-tb-item:has(.scs-bat-n) { padding: 0 .9em; }`;
