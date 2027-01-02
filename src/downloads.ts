import { useEffect, useState } from 'react';
import { useOthers } from './others';
import { report } from './report';

/** Steam's download queue, as far as it tells plugins. */
export interface Item { appid: number; at: number; done: boolean; doneAt: number; paused: boolean; got: number; total: number; active: boolean; error: string }
export interface Now { appid: number; paused: boolean; state: string; part: number; got: number; total: number; speed: number; left: number; kind: 'Installing' | 'Updating' }

/** This PC. Steam can also look at the queue of another one, and since late 2026 its calls do nothing without being told which. */
const HERE = '0';
const calls = () => (window as any).SteamClient?.Downloads;
const num = (x: unknown) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };

function toItem(o: any): Item {
  // Since late 2026 the sizes are in a list: one entry for the game, others for its workshop and shaders.
  const steps = (Array.isArray(o.update_type_info) ? o.update_type_info : []).filter((x: any) => x?.has_update).map((x: any) => x.progress?.[2]);
  const sum = (key: string) => steps.reduce((n: number, x: any) => n + num(x?.[key]), 0);
  return {
    appid: num(o.appid), at: num(o.queue_index), done: !!o.completed, doneAt: num(o.completed_time), paused: !!o.paused, active: !!o.active,
    got: steps.length ? sum('bytes_in_progress') : num(o.downloaded_bytes), total: steps.length ? sum('bytes_total') : num(o.total_bytes),
    error: num(o.update_result) > 1 && o.update_error ? String(o.update_error) : '',
  };
}

/** The queue of this PC. Since late 2026 Steam sends one list for each PC it knows. */
function itemsOf(list: any): Item[] {
  const all: any[] = Array.isArray(list) ? list : Array.from(list?.values?.() ?? []);
  const perPc = all.filter((x) => Array.isArray(x?.item_data));
  return (perPc.length ? perPc.find((x) => String(x.remote_client_id) === HERE)?.item_data ?? [] : all).map(toItem).filter((x: Item) => x.appid);
}

export function toNow(o: any): Now | null {
  if (!num(o?.update_appid)) return null;
  // Since late 2026 Steam counts in a list: 2 is what comes from the net, 3 what is put in place. Before, each had a name of its own.
  const step = (i: number) => ({ got: num(o.progress?.[i]?.bytes_in_progress), total: num(o.progress?.[i]?.bytes_total), left: num(o.progress?.[i]?.estimated_time_remaining_sec) });
  const listed = Array.isArray(o.progress), net = step(2), disk = step(3);
  const got = listed ? net.got : num(o.update_bytes_downloaded), total = listed ? net.total : num(o.update_bytes_to_download);
  const staged = listed ? disk.got : num(o.update_bytes_staged), toStage = listed ? disk.total : num(o.update_bytes_to_stage);
  const left = listed ? Math.max(0, num(o.overall_estimated_time_remaining_sec), total > got ? net.left : disk.left) : num(o.update_seconds_remaining);
  const loaded = total === 0 || got >= total; // all here, now being put in place
  const kind = o.update_is_install ? 'Installing' : 'Updating';
  return {
    appid: num(o.update_appid), paused: !!o.paused, kind, got, total, speed: num(o.update_network_bytes_per_second), left,
    state: o.paused ? 'Paused' : o.update_state === 'Starting' ? 'Starting' : o.update_state === 'Stopping' ? 'Stopping' : loaded && toStage > 0 ? 'Unpacking' : '',
    part: loaded && toStage > 0 ? staged / toStage : total > 0 ? got / total : 0,
  };
}

/** Only how far the current download is, for the top bar. */
export function useProgress(): { part: number; held: boolean; appid: number; steam: boolean } | null {
  const [state, set] = useState('');
  useEffect(() => {
    let off: any;
    // In steps of a percent, so that the bar isn't drawn again for every message.
    try { off = calls().RegisterForDownloadOverview((o: any) => { const n = toNow(o); set(n ? `${Math.floor(Math.max(0, Math.min(1, n.part)) * 100)} ${n.paused ? 1 : 0} ${n.appid}` : ''); }); } catch { /* no ring */ }
    return () => { try { off?.unregister?.(); } catch { /* already gone */ } };
  }, []);
  // Nothing from Steam: then what another store is at.
  const other = useOthers(6000).find((o) => o.state === 'running');
  if (!state) return other ? { part: Math.floor(other.part * 100), held: false, appid: other.appid, steam: false } : null;
  const [part, held, appid] = state.split(' ').map(Number);
  return { part, held: !!held, appid, steam: true };
}

export function useDownloads() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [now, setNow] = useState<Now | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const d = calls();
    const off: any[] = [];
    try {
      off.push(d.RegisterForDownloadItems((...args: any[]) => {
        const list = args.find((x) => x && typeof x === 'object');
        setItems(itemsOf(list));
      }));
      off.push(d.RegisterForDownloadOverview((o: any) => { setNow(toNow(o)); setPaused(!!o?.paused); }));
      report('Downloads', 'connected');
    } catch (e) { report('Downloads', String(e)); }
    // Steam reports the queue at once; if it stays silent there is nothing in it.
    const quiet = setTimeout(() => setItems((x) => x ?? []), 1500);
    return () => { clearTimeout(quiet); off.forEach((x) => { try { x?.unregister?.(); } catch { /* already gone */ } }); };
  }, []);
  return { items, now, paused };
}

/** Holds the whole queue. Steam's call for a single game takes it off the list instead, so that one isn't used. */
export const pauseAll = () => calls().EnableAllDownloads(false, HERE);
export function resumeAll(appid?: number) { calls().EnableAllDownloads(true, HERE); if (appid) calls().ResumeAppUpdate?.(appid, HERE); }
export const downloadNow = (i: Item) => { if (i.at < 0) calls().QueueAppUpdate(i.appid, HERE); calls().SetQueueIndex(i.appid, 0, HERE); };
export const enqueue = (i: Item) => calls().QueueAppUpdate(i.appid, HERE);
export const moveUp = (i: Item) => calls().MoveAppUpdateUp(i.appid, HERE);
export const takeOff = (appid: number) => calls().RemoveFromDownloadList(appid, HERE);

export function bytes(n: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1000 && i < units.length - 1) { n /= 1024; i++; }
  return `${n >= 100 || i < 2 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, '')} ${units[i]}`;
}
export function left(seconds: number): string {
  if (seconds <= 0) return '';
  if (seconds < 60) return 'less than a minute left';
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min left` : `${Math.floor(m / 60)} h ${m % 60} min left`;
}
