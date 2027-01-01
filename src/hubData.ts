import { fetchNoCors } from '@decky/api';
import { storeNumber } from './store';
import { Game, front, isShortcut, openPage } from './steam';
import { Navigation } from '@decky/ui';

/*
 * What the page below a game on Home has to show. All of it comes from Steam on this PC, apart from the news, for which the store is asked with
 * the game's number. Anything that isn't there is null, and its card is left out.
 */
export interface Feat { name: string; image: string; done: boolean }
export interface Feats { done: number; total: number; next: string; some: Feat[] }
export interface News { title: string; image: string; at: number; url: string }

const w = window as any;
const late = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((done) => { setTimeout(() => done(null), ms); })]);

/** Keeps an answer for a while. A question that fails is asked again next time. */
function kept<T>(ms: number, ask: (g: Game) => Promise<T | null>) {
  const known = new Map<number, { at: number; answer: Promise<T | null> }>();
  return (g: Game): Promise<T | null> => {
    const old = known.get(g.appid);
    if (old && Date.now() - old.at < ms) return old.answer;
    const answer = late(ask(g), 9000).catch(() => null);
    known.set(g.appid, { at: Date.now(), answer });
    answer.then((x) => { if (x === null && known.get(g.appid)?.answer === answer) known.set(g.appid, { at: Date.now() - ms + 20000, answer }); });
    return answer;
  };
}

/** Minutes in the last two weeks, or 0. */
export const lately = (g: Game): number => Number(g.overview?.minutes_playtime_last_two_weeks) || 0;

export const featsOf = kept<Feats>(60000, async (g) => {
  if (isShortcut(g)) return null; // Steam keeps none for games from elsewhere
  const all: any[] = (await w.SteamClient?.Apps?.GetMyAchievementsForApp?.(String(g.appid)))?.data?.rgAchievements ?? [];
  if (!all.length) return null;
  const done = all.filter((x) => x.bAchieved).sort((a, b) => (b.rtUnlocked ?? 0) - (a.rtUnlocked ?? 0));
  const part = (x: any) => (x.flMaxProgress > 0 ? x.flCurrentProgress / x.flMaxProgress : 0);
  const open = all.filter((x) => !x.bAchieved && !x.bHidden).sort((a, b) => part(b) - part(a)); // the one that is nearest comes first
  const two = done.slice(0, Math.max(2, 5 - open.length));
  const some = [...two, ...open.slice(0, 5 - two.length)].map((x) => ({ name: x.strName ?? '', image: x.strImage ?? '', done: !!x.bAchieved }));
  return { done: done.length, total: all.length, next: open[0]?.strName ?? '', some };
});

/** Screenshots of a game that isn't from Steam are kept under a shorter number, of which the last three bytes are the same. */
const sameGame = (g: Game, id: number) => id === g.appid || (isShortcut(g) && (id & 0xffffff) === (g.appid & 0xffffff));
export const shotsOf = kept<string[]>(5000, async (g) => {
  const shots = w.SteamClient?.Screenshots;
  const all: any[] = (await (shots?.GetAllAppsLocalScreenshots ?? shots?.GetAllLocalScreenshots)?.call(shots)) ?? [];
  const own = all.filter((x) => sameGame(g, Number(x.nAppID)) && x.strUrl && !x.bSpoilers).sort((a, b) => b.nCreated - a.nCreated).slice(0, 3);
  return own.length ? own.map((x) => (/^https?:|^data:/.test(x.strUrl) ? x.strUrl : `https://steamloopback.host/${x.strUrl}`)) : null;
});

export const newsOf = kept<News>(30 * 60000, async (g) => {
  const id = isShortcut(g) ? await storeNumber(g.name) : g.appid;
  if (!id) return null;
  const res = await fetchNoCors(`https://store.steampowered.com/events/ajaxgetpartnereventspageable/?clan_accountid=0&appid=${id}&offset=0&count=5&l=english`);
  const e = ((await res.json())?.events ?? []).find((x: any) => x?.gid && x.event_name && !x.hidden && !x.unlisted);
  if (!e) return null;
  let image = '';
  try {
    const more = JSON.parse(e.jsondata || '{}'), name = more.localized_capsule_image?.[0] || more.localized_title_image?.[0], clan = Number(e.announcement_body?.clanid);
    if (clan && /^[\w.-]+$/.test(name ?? '')) image = `https://clan.akamai.steamstatic.com/images/${clan}/${name}`;
  } catch { /* then without a picture */ }
  return { title: String(e.event_name), image, at: Number(e.rtime32_start_time) || 0, url: `https://store.steampowered.com/news/app/${id}/view/${e.gid}` };
});

/** Asks for everything ahead, so that the page is complete when it opens. */
export const readyHub = (g: Game) => { featsOf(g); shotsOf(g); newsOf(g); };

export type Card = 'time' | 'feats' | 'shots' | 'news';
export function openCard(g: Game, card: Card, news?: News | null) {
  if (card === 'news' && news) return Navigation.NavigateToSteamWeb(news.url);
  if (card === 'feats') return Navigation.Navigate(`/library/app/${g.appid}/achievements/my/individual`);
  const media = front()?.Navigator?.Media;
  if (card === 'shots' && typeof media?.Grid === 'function') return media.Grid({ state: { filter: { listSource: { type: 'app', gameid: g.gameid }, mediaType: 'all' } } });
  return openPage(g);
}

// ---- whether the page is open ----

let shown: { id: number; card: Card | null } | null = null;
let close: (() => void) | null = null;
/** The game whose page was left through one of its cards: coming back to Home leads to it again. */
export const hubOf = () => shown;
export const setHub = (to: typeof shown) => { shown = to; };
export const onLeaveHub = (f: (() => void) | null) => { close = f; };
/** For the Steam button. True if the page was open and goes. */
export const leaveHub = (): boolean => { if (!shown || !close) return false; close(); return true; };
