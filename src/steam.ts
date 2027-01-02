import { powerNow } from './power';
import { STORES, learnStores, storeOf } from './stores';
import { Navigation, Router, findVar } from '@decky/ui';
import { toaster } from '@decky/api';
import { launch } from './curtain';
import { useEffect, useState } from 'react';

// Steam's own objects. Everything is optional: Valve renames things, and a missing one must never break Home.
const w = window as any;

export interface Game {
  appid: number;
  gameid: string;
  name: string;
  lastPlayed: number;
  minutes: number;
  overview: any;
}

const APP_GAME = 1;
const APP_DEMO = 8;
const APP_SHORTCUT = 1073741824;

function toGame(o: any): Game {
  return {
    appid: o.appid,
    gameid: String(o.GetGameID?.() ?? o.gameid ?? o.appid),
    name: o.display_name ?? '',
    lastPlayed: o.rt_last_time_played ?? 0,
    minutes: o.minutes_playtime_forever ?? 0,
    overview: o,
  };
}

// Not every version of Steam gives a game you added yourself a type of its own, but its number always lies in the upper half.
const added = (o: any) => o.app_type === APP_SHORTCUT || o.appid >= 0x80000000;

const isInstalled = (o: any) => {
  if (added(o)) return true;
  const local = o.local_per_client_data ?? o.per_client_data?.[0];
  return local?.installed !== false && local !== undefined;
};

export function recentGames(limit = 15): Game[] {
  const all: any[] = Array.from(w.appStore?.allApps ?? []);
  const recent = (o: any) => Math.max(o.rt_last_time_played ?? 0, o.rt_last_time_played_or_installed ?? 0);
  return all
    .filter((o) => o && o.visible_in_game_list !== false)
    .filter((o) => [APP_GAME, APP_DEMO, APP_SHORTCUT].includes(o.app_type))
    .filter((o) => recent(o) > 0 && isInstalled(o) && !isHidden(o))
    .sort((a, b) => recent(b) - recent(a))
    .slice(0, limit)
    .map(toGame);
}

export const installed = (g: Game) => isInstalled(g.overview);

/** What really lies on this PC: Steam keeps a list of it. Where there is none, what it says about each game has to do. */
let there = { at: 0, ids: null as Set<number> | null };
function localIds(): Set<number> | null {
  if (Date.now() - there.at < 2000) return there.ids;
  const list = attempt<any[]>(() => { const c = w.collectionStore.GetCollection?.('local-install') ?? w.collectionStore.localGamesCollection; return Array.from(c?.allApps ?? c?.visibleApps ?? []); }, []);
  there = { at: Date.now(), ids: list.length ? new Set(list.map((o: any) => Number(o?.appid ?? o))) : null };
  return there.ids;
}
// Unifideck lists everything you own in another store and marks what still has to be downloaded.
const awaits = (o: any) => !!storeOf(o.appid) && (o.local_per_client_data ?? o.per_client_data?.[0])?.installed === false;
const isHere = (o: any) => { const list = localIds(); return added(o) ? !awaits(o) : (list ? list.has(o.appid) : isInstalled(o)); };
export const onThisPc = (g: Game) => isHere(g.overview);
/** A game of Steam's own that would have to be installed first. Only where Steam's list says so: without it nobody is kept from playing. */
export const notHere = (g: Game) => !isShortcut(g) && !!localIds()?.size && !onThisPc(g);
/** For the help page: what each way of telling says. */
export function countInstalled(): string {
  const all: any[] = Array.from(w.appStore?.allApps ?? []).filter((o: any) => o && [APP_GAME, APP_DEMO, APP_SHORTCUT].includes(o.app_type));
  const n = (f: (o: any) => unknown) => all.filter(f).length;
  return `installed: list ${localIds()?.size ?? 'none'}, marked ${n((o) => (o.local_per_client_data ?? o.per_client_data?.[0])?.installed === true)}, with size ${n((o) => Number(o.size_on_disk) > 0)}, added ${n(added)} of ${all.length}`;
}

/** The lists of the library page: `ids` are the games in them. */
export interface Shelf { id: string; label: string; group: string; ids: number[] }
const APP_SOFTWARE = 2;
export function shelves(): Shelf[] {
  const known: any[] = Array.from(w.appStore?.allApps ?? []).filter((o: any) => o && o.visible_in_game_list !== false);
  const store = w.collectionStore;
  const games = known.filter((o) => [APP_GAME, APP_DEMO, APP_SHORTCUT].includes(o.app_type));
  learnStores(games.filter(added).map((o) => o.appid));
  const hidden = new Set(games.filter(isHidden).map((o) => o.appid));
  const seen = games.filter((o) => !hidden.has(o.appid));
  const ids = (l: any[]) => l.map((o) => o.appid as number);
  const mine = new Set(ids(seen));
  const own = attempt<any[]>(() => Array.from(store.userCollections ?? []), []).filter((c: any) => c?.id && !['favorite', 'hidden', 'local-install'].includes(c.id) && !/^\[Unifideck\]/.test(String(c.displayName ?? '')) && !attempt(() => store.BIsSystemCollectionId(c.id), false));
  const inside = (c: any) => attempt<number[]>(() => ids(Array.from(c.visibleApps ?? c.allApps ?? [])), []).filter((id) => mine.has(id));
  const list: Shelf[] = [
    { id: 'all', label: 'All games', group: 'Games', ids: [...mine] },
    { id: 'installed', label: 'Installed', group: 'Games', ids: ids(seen.filter(isHere)) },
    { id: 'owned', label: 'Owned', group: 'Games', ids: ids(seen.filter((o) => !added(o) || storeOf(o.appid))) },
    { id: 'favorite', label: 'Favorites', group: 'Games', ids: ids(seen.filter((o) => attempt<boolean>(() => !!store.BIsFavorite(o), false))) },
    { id: 'nonsteam', label: 'Non-Steam', group: 'Games', ids: ids(seen.filter((o) => added(o) && !storeOf(o.appid))) },
    // Next to other stores, Steam is one of them.
    { id: 'store-steam', label: 'Steam', group: 'Stores', ids: seen.some((o) => storeOf(o.appid)) ? ids(seen.filter((o) => !added(o))) : [] },
    ...Object.entries(STORES).map(([id, label]) => ({ id: `store-${id}`, label, group: 'Stores', ids: ids(seen.filter((o) => storeOf(o.appid) === id)) })),
    ...own.map((c: any) => ({ id: String(c.id), label: String(c.displayName ?? c.id), group: 'Collections', ids: inside(c) })),
    { id: 'apps', label: 'Apps', group: 'More games and apps', ids: ids(known.filter((o) => o.app_type === APP_SOFTWARE && !isHidden(o))) },
    { id: 'hidden', label: 'Hidden', group: 'More games and apps', ids: [...hidden] },
  ];
  // Empty lists only take up room, and so do those that hold the same as "All games".
  return known.length ? list.filter((l, i) => !i || (l.ids.length && !(l.group === 'Games' && l.ids.length === mine.size))) : [];
}
/** Steam asks where to, and starts the download. */
let installs: any;
/** Steam's own store of installs. It isn't handed out, so it is looked for by what it can do. */
export const installer = (): any => (installs ??= attempt<any>(() => findVar((e: any) => e && typeof e === 'object' && typeof e.InstallApp === 'function' && typeof e.GetInstallManager === 'function'), null) ?? undefined);
function wizard(g: Game) {
  const pc = String(g.overview.local_per_client_data?.clientid ?? g.overview.selected_clientid ?? '0'); // since late 2026 Steam wants to know which PC
  const s = installer();
  if (s) s.InstallApp(g.appid, pc); else w.SteamClient.Installs.OpenInstallWizard([g.appid], pc);
}
export const install = (g: Game) => (isShortcut(g) ? openPage(g) : wizard(g)); // another store's game is installed from its page
export const showAgain = (g: Game) => attempt(() => { collections().SetAppsAsHidden([g.appid], false); return true; }, false);

const CDN = 'https://shared.steamstatic.com/store_item_assets/steam/apps/';

function urls(appid: number, list: unknown): string[] {
  return (Array.isArray(list) ? list : [])
    .filter((u): u is string => typeof u === 'string' && u.length > 0)
    .map((u) => {
      if (/^(https?|data|blob):/.test(u)) return u;
      if (/^\/?(assets|customimages)\//.test(u) || u.startsWith('/')) return `https://steamloopback.host/${u.replace(/^\//, '')}`;
      // Newer artwork sits in a folder of its own under the game's, so the whole path counts.
      const at = u.indexOf('steam/apps/');
      return at >= 0 ? `${CDN}${u.slice(at + 'steam/apps/'.length)}` : `${CDN}${u.startsWith(`${appid}/`) ? '' : `${appid}/`}${u}`;
    });
}

const attempt = <T,>(f: () => T, fallback: T): T => {
  try {
    return f() ?? fallback;
  } catch {
    return fallback;
  }
};

export const isShortcut = (g: Game) => added(g.overview);

interface Art { hero: string[]; logo: string[]; wide: string[]; tall: string[] }

export function artFor(g: Game): Art {
  const d = w.appDetailsStore;
  const a = w.appStore;
  const o = g.overview;
  const get = (f: () => unknown) => urls(g.appid, attempt(f, []));
  const wide = get(() => d.GetHeaderImages(o, true));
  const customWide = get(() => a.GetCustomLandcapeImageURLs(o));
  const tall = [
    ...get(() => a.GetCustomVerticalCapsuleURLs(o)),
    ...get(() => [a.GetVerticalCapsuleURLForApp(o)]),
    ...get(() => [a.GetPregeneratedVerticalCapsuleForApp(o)]),
  ];
  const official = [
    ...get(() => d.GetHeroImages(o).rgHeroImages),
    ...(o.app_type === APP_SHORTCUT ? [] : [...get(() => d.GetHeroImagesForAppId(g.appid).rgHeroImages), `${CDN}${g.appid}/library_hero.jpg`]),
  ];
  // Your own hero first, then the double-size one that Steam keeps beside the standard hero, then the standard.
  const hero = [
    ...get(() => a.GetCustomHeroImageURLs(o)),
    ...official.filter((u) => /customimages/.test(u)),
    ...official.filter((u) => /library_hero\.jpg/.test(u)).map((u) => u.replace('library_hero.jpg', 'library_hero_2x.jpg')),
    ...official,
  ];
  const uniq = (l: string[]) => [...new Set(l)];
  return {
    hero: uniq([...hero, ...customWide, ...wide]),
    logo: uniq([
      ...get(() => a.GetCustomLogoImageURLs(o)),
      ...get(() => d.GetLogoImages(o).rgLogoImages),
      ...(o.app_type === APP_SHORTCUT ? [] : [...get(() => d.GetLogoImagesForAppId(g.appid).rgLogoImages),
        `https://steamloopback.host/assets/${g.appid}/logo.png`, `${CDN}${g.appid}/logo.png`]),
    ]),
    wide: uniq([...customWide, ...wide, ...hero, ...tall]),
    tall: uniq([...tall, ...customWide, ...wide]),
  };
}

/** The logo's file as Steam's details of the game name it. Newer games keep it in a folder with a code for a name, which is only told on request. */
export function namedLogo(g: Game): Promise<string[]> {
  return new Promise((done) => {
    if (isShortcut(g)) return done([]);
    let sub: any = null, over = false;
    const end = (l: string[]) => { if (over) return; over = true; clearTimeout(timer); done(l); setTimeout(() => attempt(() => sub?.unregister?.(), undefined), 0); };
    const timer = setTimeout(() => end([]), 3000);
    try {
      sub = w.SteamClient.Apps.RegisterForAppDetails(g.appid, (d: any) => {
        const file = d?.libraryAssets?.strLogoImage;
        if (typeof file !== 'string' || !file) { if (d?.libraryAssets) end([]); return; }
        end(/^https?:/.test(file) ? [file] : [`https://steamloopback.host/assets/${g.appid}/${file}`, `${CDN}${g.appid}/${file}`]);
      });
    } catch { end([]); }
  });
}

export function ago(seconds: number): string {
  if (!seconds) return 'Not played yet';
  // Days as the clock on the wall counts them, not as London does.
  const day = (ms: number) => { const d = new Date(ms); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const days = day(Date.now()) - day(seconds * 1000);
  if (days <= 0) return 'Played today';
  if (days === 1) return 'Played yesterday';
  if (days < 30) return `Played ${days} days ago`;
  return `Played ${new Date(seconds * 1000).toLocaleDateString()}`;
}
export const hours = (m: number) => (m < 60 ? `${m} min` : `${Math.round(m / 60)} h`);

// ---- running games ----

// Steam can keep a game you added yourself in this list after it closed. What it says about the game itself is right even then.
const READY = 11; // "ready to start"
const closed = (o: any) => (o?.local_per_client_data ?? o?.per_client_data?.[0])?.display_status === READY;
export const runningIds = (): number[] => attempt(() => Array.from(Router.RunningApps ?? []).filter((o) => !closed(o)).map((o: any) => o.appid), []);

/**
 * The one of them in front. Steam keeps that first in its list; only on the desktop, where each game has an overlay of its own, the overlay
 * in use knows better.
 */
export const frontGame = (): number => { const ids = runningIds(), own = attempt(() => Number(front()?.MainRunningAppID) || 0, 0); return ids.includes(own) ? own : ids[0] ?? 0; };
/** The game itself is what lies behind a menu, and not a page of Steam's. */
export const overGame = (): boolean => runningIds().length > 0 && currentPath().startsWith('/apprunning');
/** A game is in front and no menu is open: nothing on Steam's pages can be seen, so nothing there is read either. */
export const playingNow = () => attempt(() => runningIds().length > 0 && anyMenu() === 0 && currentPath().startsWith('/apprunning'), false);
export function usePoll<T>(read: () => T, ms: number): T {
  const [value, set] = useState<T>(read);
  useEffect(() => {
    const tick = () => set((old) => {
      const next = read();
      return JSON.stringify(next) === JSON.stringify(old) ? old : next;
    });
    tick();
    let turn = 0; // on battery every other time is enough
    const t = setInterval(() => { if (!playingNow() && !(powerNow().calm && ++turn % 2)) tick(); }, ms);
    return () => clearInterval(t);
  }, []);
  return value;
}

// ---- actions ----

const mainWindow = (): any => front();
const overlays = (): any[] => attempt(() => Array.from((Router.WindowStore as any)?.OverlayWindows ?? []).filter(Boolean) as any[], []);
/** Steam's window in use: the main one, or a game's overlay while a menu or a page is open in it. */
export const front = (): any => attempt(() => overlays().find((o) => o.MenuStore?.GetOpenSideMenu?.() || (o.m_locationPathname && !o.m_locationPathname.startsWith('/apprunning')))
  ?? (Router.WindowStore?.GamepadUIMainWindowInstance as any), undefined);
/** Where the next press of the Steam button will land: in the game's overlay, if it has one. */
export const nextFront = (): any => (sideMenu() ? front() : overlays()[0] ?? front());
/** Whether this page is that of a game's overlay, which has all of Steam's pages as well. */
export const overlayOf = (doc: Document): any => overlays().find((o) => attempt(() => o.BrowserWindow?.document === doc, false));

export function play(g: Game) {
  if (runningIds().includes(g.appid) && (Router.MainRunningApp as any)?.appid === g.appid) {
    mainWindow()?.NavigateToRunningApp?.(false);
    return;
  }
  if (notHere(g)) return install(g);
  launch(g, () => w.SteamClient.Apps.RunGame(g.gameid, '', -1, 100));
}
/** By number, or by the longer id Steam uses for games that aren't from Steam. */
export function gameById(id: number | string): Game | null {
  const o = attempt<any>(() => w.appStore.GetAppOverviewByAppID(Number(id)), null) ?? attempt<any>(() => w.appStore.GetAppOverviewByGameID(String(id)), null);
  return o ? toGame(o) : null;
}

/** Swaps the page you are on for Home, so B doesn't lead back to it. */
export function goHome() {
  const home = '/library/home';
  attempt(() => { mainWindow().Navigate(home, true, false); return true; }, false);
  setTimeout(() => { if (/^\/(library\/app|apprunning)/.test(currentPath())) Navigation.Navigate(home); }, 150);
}

export const modalOpen = (): boolean => attempt(() => !!mainWindow().GetShowingGlobalModal(), false);

/** The tile Home selects when it opens. */
let selected: number | null = null;
export const remember = (appid: number) => { selected = appid; };
export const remembered = () => selected;

export const openPage = (g: Game) => Navigation.Navigate(`/library/app/${g.appid}`);
/** The game's controller layout: the page Steam's own controller icon opens on a game's page. */
export function openController(g: Game) {
  Navigation.Navigate(`/app/${g.appid}/controllerconfigurator/main`);
  // Should this Steam know that page by another address, its own link still leads there.
  setTimeout(() => { if (!/controllerconfigurator/.test(currentPath())) attempt(() => w.SteamClient.URL.ExecuteSteamURL(`steam://controllerconfig/${g.appid}`), null); }, 1200);
}
export const openProperties = (g: Game) => w.SteamClient.Apps.OpenAppSettingsDialog(g.appid, 'general');
export const closeGame = (g: Game) => w.SteamClient.Apps.TerminateApp(g.gameid, false);

// Favourites, collections and hiding, the same way Steam's own menu does them.
const collections = () => w.collectionStore;
const isHidden = (o: any) => attempt<boolean>(() => !!collections().BIsHidden(o), false);
export function hideGame(g: Game) {
  collections().SetAppsAsHidden([g.appid], true);
  toaster.toast({ title: `${g.name} is hidden`, body: 'You can show it again from the Library, under Hidden.' });
}
interface OwnCollection { id: string; name: string; has: boolean }
/** Without those Steam fills by itself, such as the locally installed games. */
export const ownCollections = (g: Game): OwnCollection[] => attempt(() => {
  const inside = new Set(Array.from(collections().GetCollectionListForAppID(g.appid) ?? []).map((x: any) => x.id));
  return Array.from(collections().userCollections ?? [])
    .filter((x: any) => x?.id && x.id !== 'favorite' && x.bAllowsDragAndDrop !== false && !x.bIsDynamic && !collections().BIsSystemCollectionId?.(x.id))
    .map((x: any) => ({ id: x.id, name: x.displayName ?? x.id, has: inside.has(x.id) }));
}, []);
export const setInCollection = (g: Game, id: string, on: boolean) => attempt(() => { collections().AddOrRemoveApp([g.appid], on, id); return true; }, false);
export const isFavorite = (g: Game) => attempt<boolean>(() => !!collections().BIsFavorite(g.overview), false);
export const setFavorite = (g: Game, on: boolean) => attempt(() => { collections().SetAppsAsFavorite([g.appid], on); return true; }, false);
/** Steam asks before it uninstalls anything. '0' is this PC; since late 2026 nothing happens without it. */
export const uninstall = (g: Game) => w.SteamClient.Installs.OpenUninstallWizard([g.appid], '0', false);
export const removeShortcut = (g: Game) => w.SteamClient.Apps.RemoveShortcut(g.appid);

/** Opens the SteamGridDB plugin's page for this game; that plugin handles the search and its own API key. */
export function changeArtwork(g: Game) {
  const installed = attempt<boolean>(() => w.DeckyPluginLoader.hasPlugin('SteamGridDB'), true);
  if (!installed) {
    toaster.toast({ title: 'SteamGridDB is not installed', body: 'Install it from the Decky store to change artwork.' });
    return;
  }
  Navigation.Navigate(`/steamgriddb/${g.appid}`);
}

// ---- pages ----

/** The page that is open: in the window in use, or in the one a document belongs to. */
export const currentPath = (doc?: Document): string => {
  const at = doc ? overlayOf(doc) ?? attempt(() => Router.WindowStore?.GamepadUIMainWindowInstance as any, undefined) : mainWindow();
  const p: string = at?.m_locationPathname ?? w.location?.pathname ?? '';
  return p.replace(/^\/routes/, '');
};

/** Pages with this plugin's bar at the top. */
export const underBar = () => /^\/(library(\/home)?|scarlett\/\w+|library\/downloads|downloads)\/?$/.test(currentPath());

/**
 * The same for every window of Steam's. With Big Picture on the desktop a game gets an overlay with a Steam menu and a Quick Access of its
 * own, and the main window knows nothing of them.
 */
export const anyMenu = (): number => sideMenu() || attempt(() => {
  for (const o of overlays()) { const n = Number(o?.MenuStore?.GetOpenSideMenu?.()) || 0; if (n) return n; }
  return 0;
}, 0);
export const sideMenu = (): number => attempt(() => Number((Router.WindowStore?.GamepadUIMainWindowInstance as any)?.MenuStore?.GetOpenSideMenu?.()) || 0, 0);
type Heard = (open: number) => void;
const anyListeners = new Set<Heard>(), menuListeners = new Set<Heard>();
let menuTimer: ReturnType<typeof setInterval> | undefined, wasAny = 0, wasSide = 0;
/** One that fails must not keep the news from the others. */
const tellAll = (who: Set<Heard>, open: number) => who.forEach((l) => { try { l(open); } catch (e) { console.error('[Scarlett Shell] menu', e); } });
/** One look at Steam's menus for everybody who wants to know. */
function menusChanged() {
  const main = sideMenu(), any = main || anyMenu();
  if (main !== wasSide) { wasSide = main; tellAll(menuListeners, main); }
  if (any !== wasAny) { wasAny = any; tellAll(anyListeners, any); }
}
function hear(who: Set<Heard>, listener: Heard): () => void {
  who.add(listener);
  if (menuTimer === undefined) { wasSide = sideMenu(); wasAny = anyMenu(); menuTimer = setInterval(menusChanged, 40); }
  return () => { who.delete(listener); if (!anyListeners.size && !menuListeners.size) { clearInterval(menuTimer); menuTimer = undefined; } };
}
/** Told when a menu opens or closes in any of Steam's windows. */
export const onAnyMenu = (listener: Heard) => hear(anyListeners, listener);
/** Told at once when the Steam menu or Quick Access of the main window opens or closes. */
export const onSideMenu = (listener: Heard) => hear(menuListeners, listener);
