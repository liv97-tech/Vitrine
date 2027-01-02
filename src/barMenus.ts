import { batteryNow, batteryState, percentOn, setPercent } from './battery';
import { Row, openDrop } from './DropMenu';
import { getSettings, setSettings } from './settings';
import type { IconName } from './icons';
import { settingsAt } from './TopBar';

/** What the Wi-Fi and the controller icon in the bar unfold. Both ask Steam's own stores, so nothing here talks to the system itself. */
const w = window as any;
const safely = <T,>(f: () => T, or: T): T => { try { return f() ?? or; } catch { return or; } };

// ---- Wi-Fi ----

const WIRELESS = 2, OPEN = 0, FAILED = 1, CONNECTING = 4, CONNECTED = 5, RETRYING = 6;
const net = () => w.SystemNetworkStore;
const strength = (a: any): number => Number(a.wirelessAPInfo?.estrength) || 0;
const inReach = (): any[] => safely(() => {
  const best = new Map<string, any>();
  for (const a of Array.from<any>(net().userVisibleAccessPoints)) {
    if (a.type !== WIRELESS || !a.wirelessAPInfo?.ssid) continue; // one without a name can't be told apart
    const was = best.get(a.displayName);
    if (!was || rank(a) > rank(was)) best.set(a.displayName, a);
  }
  return [...best.values()].sort((a, b) => rank(b) - rank(a));
}, []);
/** The network this PC is on, if Steam knows. */
export const wifiName = (): string => safely(() => String(Array.from<any>(net().userVisibleAccessPoints).find((a) => a.type === WIRELESS && a.isConnected && a.wirelessAPInfo?.ssid)?.displayName ?? ''), '');
const rank = (a: any): number => (a.isConnected ? 100 : 0) + (a.isSaved ? 50 : 0) + strength(a);

/** The networks in the order they had when the menu opened: nothing may move under the selection. Newly found ones go to the end. */
let held: string[] | null = null;
/** When each was last found. A search loses one for a moment now and then; only what stays away leaves the list. */
const found = new Map<string, number>();
let trying = '', refused = '';
/** Looks for networks for as long as the menu is open. */
export function watchWifi(): () => void {
  if (!held) { held = inReach().map((a) => a.displayName); refused = ''; safely(() => net().StartScanningForNetworks(), null); }
  return () => { if (!held) return; held = null; safely(() => net().StopScanningForNetworks(), null); };
}
/** False where Steam doesn't manage the Wi-Fi: then the icon opens the Settings page as before. */
export const wifiKnown = (): boolean => safely(() => !!net().hasWirelessDevice && net().networkManagementAvailable !== false, false);

async function join(a: any) {
  const info = a.wirelessAPInfo;
  // A new network with a password: Steam's own page has the keyboard for it.
  if (!a.isSaved && info.esecurity !== OPEN) return settingsAt('Internet');
  trying = a.displayName; refused = '';
  // The same request Steam's own window sends.
  const done = await net().Connect({ deviceId: a.deviceId, deviceWapId: a.deviceWapId, credentials: { username: '', password: info.password ?? '' }, customAP: null, wireless: { band_filter: a.bandFilter } }).catch(() => false);
  if (trying === a.displayName) trying = '';
  if (!done) refused = a.displayName;
}
export function wifiRows(): Row[] {
  if (!safely(() => !!net().isWifiEnabled, true)) return [{ key: 'on', icon: 'wifi', label: 'Turn on Wi-Fi', stay: true, run: () => net().SetWifiEnabled(true) }];
  const all = inReach();
  if (held) all.forEach((a) => { if (!held!.includes(a.displayName)) held!.push(a.displayName); });
  const names = held ?? all.map((a) => a.displayName as string);
  if (!names.length) return [{ key: 'none', icon: 'search', label: 'Looking for networks…', stay: true, run: () => {} }];
  all.forEach((a) => found.set(a.displayName, Date.now()));
  return names.flatMap((name, i): Row[] => {
    const a = all.find((x) => x.displayName === name);
    if (!a) return Date.now() - (found.get(name) ?? 0) < 6000 ? [{ key: `ap${i}`, icon: 'wifi1', label: name, stay: true, run: () => {} }] : [];
    const busy = a.state === CONNECTING || a.state === RETRYING || trying === name;
    const locked = !a.isSaved && a.wirelessAPInfo.esecurity !== OPEN;
    const note = busy ? 'Connecting…' : a.state === CONNECTED ? 'Connected' : refused === name || a.state === FAILED ? "Didn't connect" : a.isSaved ? 'Saved' : locked ? 'Password' : 'Open';
    const icon: IconName = strength(a) >= 3 ? 'wifi' : strength(a) === 2 ? 'wifi2' : 'wifi1';
    return [{ key: `ap${i}`, icon, label: name, note, stay: busy || (a.state !== CONNECTED && !locked), run: () => { if (a.state === CONNECTED) settingsAt('Internet'); else if (!busy) join(a); } }];
  });
}

// ---- the battery ----

const onOff = (on: boolean) => (on ? 'On' : 'Off');
export function batteryRows(): Row[] {
  const saves = getSettings().power !== 'full', percent = percentOn();
  return [
    { key: 'saver', icon: 'leaf', label: 'Save battery', note: onOff(saves), stay: true, run: () => setSettings({ power: getSettings().power === 'full' ? 'auto' : 'full' }) },
    { key: 'percent', icon: 'percent', label: 'Show percentage', note: onOff(percent), stay: true, run: () => setPercent(!percentOn()) },
    { key: 'settings', icon: 'settings', label: 'Power settings', run: () => settingsAt('Power') },
  ];
}
export const batteryTop = () => { const b = batteryNow(); return { title: b ? `${b.level}%` : 'Battery', note: b ? batteryState() : '' }; };
export const openBattery = (el: HTMLElement) => openDrop(el, batteryRows(), { centre: true, wide: 28, live: batteryRows, top: batteryTop });

// ---- controllers ----

const pads = (): any[] => safely(() => Array.from<any>(w.ControllerStore.GetControllers()), []);
export function padRows(): Row[] {
  const all = pads(), input = w.SteamClient?.Input;
  if (!all.length || !input) return [];
  const rows: Row[] = [{ key: 'settings', icon: 'settings', label: 'Controller settings', run: () => settingsAt('Controller') }];
  all.forEach((c, i) => {
    const whose = all.length > 1 ? c.strName || `Controller ${i + 1}` : undefined;
    if (input.IdentifyController) rows.push({ key: `find${i}`, icon: 'gamepad', label: 'Test rumble', note: whose, stay: true, run: () => input.IdentifyController(c.nControllerIndex) });
    // One on a cable can't be turned off.
    if (input.TurnOffController && (c.bWireless || c.bBluetooth)) rows.push({ key: `off${i}`, icon: 'power', label: 'Turn off', note: whose, run: () => input.TurnOffController(c.nControllerIndex) });
  });
  return rows;
}
