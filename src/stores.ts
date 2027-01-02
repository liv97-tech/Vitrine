import { report } from './report';

/*
 * Unifideck (https://github.com/mubaraknumann/unifideck) puts the games of other stores into Steam's library as games you added yourself.
 * Which store one belongs to is written in its launch options, as "epic:..." for example. Nothing of Unifideck's is touched here.
 */
export const STORES: Record<string, string> = {
  epic: 'Epic', gog: 'GOG', amazon: 'Amazon', ubisoft: 'Ubisoft', ea: 'EA', battlenet: 'Battle.net', microsoft: 'Xbox', gamevault: 'GameVault', itch: 'itch.io',
};
/** Those with a sign of their own. Amazon, Xbox and GameVault are not among Simple Icons and get the tag of a shop. */
const SIGNS = ['epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'itch'] as const;
export const signOf = (store?: string) => SIGNS.find((s) => s === store);
const FROM = /\b(epic|gog|amazon|ubisoft|ea|battlenet|microsoft|gamevault|itch):[a-z0-9][\w.-]*/i;
const KEY = 'scarlett-shell-stores-2';
const w = window as any;

let known = new Map<number, string>(); // "epic:abc", or '' for a game that belongs to no store
try { known = new Map(Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}')).map(([id, store]) => [Number(id), String(store)])); } catch { /* looked up again */ }
const asked = new Set<number>();
let busy = false;

export const hasUnifideck = (): boolean => { try { return !!w.DeckyPluginLoader?.hasPlugin?.('Unifideck'); } catch { return false; } };
export const storeOf = (appid: number): string | undefined => known.get(appid)?.split(':')[0] || undefined;
/** The other way round: Steam's number for a game of another store. */
export const appidOf = (id: string): number => { for (const [appid, own] of known) if (own.toLowerCase() === id.toLowerCase()) return appid; return 0; };

function launchOptions(appid: number): Promise<string | null> {
  return new Promise((done) => {
    let watch: any, over = false;
    const end = (text: string | null) => { if (over) return; over = true; clearTimeout(timer); setTimeout(() => { try { watch?.unregister?.(); } catch { /* gone already */ } }, 0); done(text); };
    const timer = setTimeout(() => end(null), 4000);
    try { watch = w.SteamClient.Apps.RegisterForAppDetails(appid, (d: any) => { if (d) end(String(d.strShortcutLaunchOptions ?? d.strLaunchOptions ?? '')); }); } catch { end(null); }
  });
}

/** Looks up games it doesn't know yet, a few at a time, so that a large library doesn't keep Steam busy. */
export function learnStores(appids: number[]) {
  if (busy || !hasUnifideck()) return;
  const open = appids.filter((id) => !asked.has(id) && !known.get(id));
  if (!open.length) return;
  busy = true;
  (async () => {
    for (let i = 0; i < open.length; i += 6) {
      await Promise.all(open.slice(i, i + 6).map(async (id) => {
        const text = await launchOptions(id);
        if (text === null) return; // no answer: asked again next time
        asked.add(id);
        known.set(id, FROM.exec(text)?.[0].replace(/^\w+/, (x) => x.toLowerCase()) ?? '');
      }));
    }
    try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...known].filter(([, store]) => store)))); } catch { /* only slower next time */ }
    const count = new Map<string, number>();
    known.forEach((id) => { const store = id.split(':')[0]; if (store) count.set(store, (count.get(store) ?? 0) + 1); });
    report('Stores', [...count].map(([store, n]) => `${STORES[store] ?? store} ${n}`).join(', ') || 'none found');
  })().catch((e) => report('Stores', String(e))).finally(() => { busy = false; });
}
