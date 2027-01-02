import { useEffect, useState } from 'react';
import { report } from './report';
import { gameById, playingNow } from './steam';
import { STORES, appidOf, hasUnifideck } from './stores';

/** What Unifideck is downloading from other stores. It is asked the way its own panel asks it, and only while somebody is looking. */
export interface Other { id: string; store: string; storeName: string; gameId: string; appid: number; title: string; state: 'running' | 'queued' | 'done' | 'failed'; phase: string; part: number; got: number; total: number; speed: number; left: number; error: string; update: boolean; ended: number }

const ask = async (method: string, ...args: unknown[]): Promise<any> => {
  const r = await (window as any).DeckyBackend.call('loader/call_plugin_method', 'Unifideck', method, ...args);
  if (r?.success === false) throw new Error(String(r.error ?? 'refused'));
  return r?.data ?? r;
};
const num = (x: unknown) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };

function toOther(o: any, state: Other['state']): Other | null {
  if (!o?.store || !o?.game_id) return null;
  const id = `${o.store}:${o.game_id}`, title = String(o.game_title || o.title || '');
  const failed = /fail|error/i.test(String(o.status ?? '')) || (state === 'done' && !!(o.error_message || o.error));
  if (state === 'done' && /cancel/i.test(String(o.status ?? ''))) return null;
  // Unifideck may know the size and how far it is before it counts what has come in.
  const part = Math.max(0, Math.min(1, num(o.progress_percent ?? o.progress) / 100)), total = num(o.total_bytes);
  return {
    id, store: String(o.store), storeName: STORES[o.store] ?? String(o.store), gameId: String(o.game_id), appid: appidOf(id), title, state: failed ? 'failed' : state, phase: String(o.download_phase ?? ''),
    part, got: num(o.downloaded_bytes) || total * part, total, speed: num(o.speed_mbps) * 1048576, left: num(o.eta_seconds),
    error: String(o.error_message || o.error || ''), update: !!o.is_update, ended: num(o.end_time),
  };
}

let last: Other[] = [];
async function read(): Promise<Other[]> {
  const q = await ask('get_download_queue');
  const list = [toOther(q?.current, 'running'), ...(q?.queued ?? []).map((x: any) => toOther(x, 'queued')), ...(q?.finished ?? []).map((x: any) => toOther(x, 'done'))].filter((x): x is Other => !!x);
  // The one being worked on can be in the queue as well.
  return list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);
}
const listeners = new Set<(l: Other[]) => void>();
let timer: any, wanted = new Map<object, number>(), busy = false;
async function tick() {
  if (busy || playingNow()) return;
  busy = true;
  try { last = await read(); report("Other stores' downloads", `${last.filter((x) => x.state === 'running' || x.state === 'queued').length} open, ${last.length} in all`); listeners.forEach((l) => l(last)); }
  catch (e) { report("Other stores' downloads", String(e)); if (last.length) { last = []; listeners.forEach((l) => l(last)); } }
  finally { busy = false; }
}
const pace = () => { clearInterval(timer); timer = undefined; if (wanted.size) timer = setInterval(tick, Math.min(...wanted.values())); };

export function useOthers(ms: number): Other[] {
  const [list, set] = useState(last);
  useEffect(() => {
    if (!hasUnifideck()) return;
    const me = {};
    listeners.add(set); wanted.set(me, ms); pace(); tick();
    return () => { listeners.delete(set); wanted.delete(me); pace(); };
  }, [ms]);
  return list;
}
export const cancelOther = async (o: Other) => { try { await ask('cancel_download', o.store, o.gameId); } catch (e) { report("Other stores' downloads", String(e)); } tick(); };
export const clearOther = async (o: Other) => { try { await ask('clear_download_history', o.id); } catch (e) { report("Other stores' downloads", String(e)); } tick(); };
export const gameOf = (o: Other) => (o.appid ? gameById(o.appid) : null);
