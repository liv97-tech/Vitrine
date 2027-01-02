import { CURVE } from './motion';
import { ambient } from './ambient';
import { ConfirmModal, Focusable, NavEntryPositionPreferences, TextField, showModal } from '@decky/ui';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { openOptions } from './Options';
import { Picture } from './Picture';
import { coverTintCss, sideGlassCss, useCoverTint } from './coverTint';
import { useAhead } from './ahead';
import { useFollow } from './follow';
import { openDownloads } from './pages';
import { report } from './report';
import { setSettings, useSettings } from './settings';
import { Game, Shelf, artFor, countInstalled, gameById, install, installed, isShortcut, notHere, onThisPc, openPage, runningIds, shelves, showAgain, usePoll } from './steam';
import { Empty } from './Safe';
import { comeBack, onBumper, select, toBar } from './tabs';
import { Sign } from './signs';
import { still } from './styles';
import { signOf, storeOf } from './stores';
import { TopBar, topBarCss } from './OneBar';

export const COLUMNS = [5, 6, 7, 8];
const SORTS = { recent: 'Recently played', name: 'A to Z', played: 'Most played' } as const;
type Sort = keyof typeof SORTS;
const UP = 9, LT = 7, RT = 8;

// Where you were, for when you come back from a game's page.
let lastShelf = 'all';
let lastGame: number | null = null;

function sorted(ids: number[], by: Sort): Game[] {
  const games = ids.map((id) => gameById(id)).filter((g): g is Game => !!g);
  const name = (g: Game) => String(g.overview.sort_as || g.name);
  const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const names = (a: Game, b: Game) => order.compare(name(a), name(b));
  return games.sort(by === 'name' ? names : by === 'played' ? (a, b) => b.minutes - a.minutes || names(a, b) : (a, b) => b.lastPlayed - a.lastPlayed || names(a, b));
}
/** Under which letter a game stands when they are sorted by name. */
const letterOf = (g: Game) => { const c = plainText(String(g.overview.sort_as || g.name)).trim()[0] ?? ''; return /[a-z]/.test(c) ? c.toUpperCase() : '#'; };
const ALL = '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const plainText = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f™®©]/g, '').toLowerCase();

function SearchBox({ was, done, left, closeModal }: { was: string; done: (text: string) => void; left: () => void; closeModal?: () => void }) {
  const [text, setText] = useState(was);
  const finish = (t: string) => { closeModal?.(); done(t.trim()); };
  return (
    <ConfirmModal strTitle="Search library" strOKButtonText="Search" strCancelButtonText="Cancel" closeModal={() => { left(); closeModal?.(); }}
      onOK={() => finish(text)} onCancel={() => { left(); closeModal?.(); }}>
      <TextField label="Name of the game" value={text} focusOnMount onChange={(e: any) => setText(e.target.value)} />
    </ConfirmModal>
  );
}

interface CoverProps { game: Game; store?: string; ready: boolean; on: boolean; live: boolean; hidden: boolean; glow: boolean; first: boolean; focus: (g: Game, el: EventTarget | null) => void }
const Cover = memo(({ game, store, ready: here, on, live, hidden, glow, first, focus }: CoverProps) => {
  const sign: IconName | null = signOf(store) ?? (!isShortcut(game) ? 'steam' : null); // anything else stays without one
  const art = useMemo(() => artFor(game).tall, [game.appid]);
  const known = here || (!store && installed(game)); // Steam isn't sure: then its own menu for the game is the safe choice
  const away = !here && notHere(game); // A asks to install it; its page is in the menu
  const menu = hidden ? () => showAgain(game) : known || away ? () => openOptions(game, live) : () => install(game);
  return (
    <Focusable noFocusRing className={`scs-cover${here ? '' : ' scs-away'}`} focusClassName="scs-focus" preferredFocus={on} autoFocus={first && on}
      {...(on ? { 'data-scs-main': '' } : {})} onGamepadFocus={((e: any) => focus(game, e?.currentTarget ?? e?.target ?? null)) as any}
      onActivate={() => (away ? install(game) : openPage(game))} onOKActionDescription={away ? 'Install' : 'Open'}
      onMenuButton={menu} onMenuActionDescription={hidden ? 'Show again' : known || away ? 'Options' : 'Install'}>
      {on && glow && <div className="scs-glow-box"><Picture className="scs-cover-glow" sources={art} /></div>}
      <div className="scs-cover-art">
        <Picture sources={art} />
        <div className="scs-cover-name">{game.name}</div>
      </div>
      {live && <div className="scs-badge">Running</div>}
      {sign && <div className="scs-cover-store" data-store={sign}><Icon name={sign} /></div>}
      {!here && <div className="scs-cover-get"><Icon name="download" /></div>}
    </Focusable>
  );
}, (a, b) => a.game.appid === b.game.appid && a.store === b.store && a.ready === b.ready && a.on === b.on && a.live === b.live && a.hidden === b.hidden && a.glow === b.glow && a.focus === b.focus);

function Side({ icon, label, count, note, hint = 'Show', now, open, focus, up }: { icon: IconName; label: string; count?: number; note?: string; hint?: string; now?: boolean; open: () => void; focus: (el: HTMLElement) => void; up?: () => boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Focusable ref={ref} noFocusRing className={`scs-side${now ? ' scs-now' : ''}`} focusClassName="scs-focus" preferredFocus={now} aria-label={label}
      onGamepadFocus={() => focus(ref.current!)} onActivate={open} onOKActionDescription={hint}
      onGamepadDirection={up ? (((e: any) => e?.detail?.button === UP && up()) as any) : undefined}>
      <Icon name={icon} /><span>{label}</span>{(note ?? count) !== undefined && <b>{note ?? count}</b>}
    </Focusable>
  );
}

const ICONS: Record<string, IconName> = { installed: 'download', owned: 'gamepad', all: 'library', favorite: 'star', nonsteam: 'link', apps: 'tools', hidden: 'eyeoff' };

export function Library() {
  const { librarySort, libraryColumns, glow, animations, letters, coverTint, barClear, liquid } = useSettings();
  const columns = COLUMNS.includes(libraryColumns) ? libraryColumns : 6;
  const lists = usePoll<Shelf[]>(shelves, 5000);
  const running = usePoll(runningIds, 1500);
  const [shelfId, setShelf] = useState(lastShelf);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<number | null>(lastGame);
  const root = useRef<HTMLDivElement>(null);
  const grid = useFollow();
  const side = useFollow();
  const entered = useRef(true);

  if (!lists.length) throw new Empty('no games known'); // Safe shows Steam's own library until there are some
  const shelf = lists.find((l) => l.id === shelfId) ?? lists[0];
  const games = useMemo(() => {
    const words = plainText(query).split(/\s+/).filter(Boolean);
    // A search looks through everything you own, whatever list is open.
    const ids = words.length ? lists.find((l) => l.id === 'all')?.ids ?? shelf.ids : shelf.ids;
    return sorted(ids, librarySort).filter((g) => { const n = plainText(g.name); return words.every((x) => n.includes(x)); });
  }, [shelf, query, librarySort, lists]);

  const index = Math.max(0, games.findIndex((g) => g.appid === chosen));
  const current = games[index];
  const tint = useRef<HTMLDivElement>(null);
  useCoverTint(tint, current, coverTint, () => [index + 1, index - 1, index + columns, index - columns, index + 2, index + 2 * columns].map((i) => games[i]).filter(Boolean));
  // Rows are added as you get near them: a library can hold thousands of games.
  const [depth, setDepth] = useState(0);
  const count = Math.max(depth, Math.floor(index / columns) + 7);
  useEffect(() => { if (count > depth) setDepth(count); }, [count]);
  /** A wheel moves the page but not the selection, so it has to ask for more rows itself. */
  const wheel = (e: { deltaY: number }) => {
    grid.onWheel(e);
    const v = grid.view.current, n = grid.inner.current;
    if (e.deltaY > 0 && v && n && count * columns < games.length && n.getBoundingClientRect().bottom < v.getBoundingClientRect().bottom + v.clientHeight) setDepth(count + 4);
  };
  const lettered = letters && librarySort === 'name' && !query && games.length > columns * 4;
  const firsts = useMemo(() => { const m = new Map<string, Game>(); if (lettered) games.forEach((g) => { const l = letterOf(g); if (!m.has(l)) m.set(l, g); }); return m; }, [games, lettered]);
  const letter = lettered && current ? letterOf(current) : '';
  // The large letter comes only while you rush through: three rows within a moment.
  const large = useRef<HTMLDivElement>(null), passed = useRef<number[]>([]), hideLarge = useRef<any>(0), line = Math.floor(index / columns);
  useEffect(() => {
    if (!lettered || !large.current) { passed.current = []; return; }
    const t = Date.now();
    passed.current = [...passed.current.filter((x) => t - x < 900), t];
    if (passed.current.length < 4) return;
    large.current.setAttribute('data-on', '');
    clearTimeout(hideLarge.current);
    hideLarge.current = setTimeout(() => large.current?.removeAttribute('data-on'), 650);
  }, [line, lettered]);
  useEffect(() => () => clearTimeout(hideLarge.current), []);
  useAhead(games, count * columns);
  const rows: Game[][] = [];
  for (let i = 0; i < games.length && rows.length < count; i += columns) rows.push(games.slice(i, i + columns));

  const focus = useRef((g: Game, el: EventTarget | null) => {
    lastGame = g.appid;
    setChosen(g.appid);
    grid.follow((el as HTMLElement | null)?.closest?.('.scs-lib-row') as HTMLElement);
  }).current;

  /** To the chosen cover, once Steam knows the covers that were just drawn. */
  const toMain = () => [30, 160].forEach((ms) => setTimeout(() => {
    const el = root.current;
    if (el && !el.querySelector('.scs-cover.scs-focus')) select(el.querySelector('[data-scs-main]'));
  }, ms));
  const top = () => { setDepth(0); setChosen(null); lastGame = null; grid.move(0); };
  const show = (id: string) => { lastShelf = id; setShelf(id); setQuery(''); top(); toMain(); };
  const step = (way: number) => { const i = lists.indexOf(shelf); const next = lists[i + way]; if (next) show(next.id); };
  // Without a search the cover you were on is selected again; Steam would go to the list at the left.
  const search = () => { const on = !!root.current?.querySelector('[data-scs-main].scs-focus, [data-scs-main] .scs-focus'), doc = root.current?.ownerDocument; showModal(<SearchBox was={query} left={() => { if (on) comeBack(doc); }} done={(t) => { setQuery(t); top(); setTimeout(toMain, 200); }} />); };
  const sort = () => { const all = Object.keys(SORTS) as Sort[]; setSettings({ librarySort: all[(all.indexOf(librarySort) + 1) % all.length] }); top(); toMain(); };

  // Back from a game's page: the cover you left is in view before anything is drawn.
  useEffect(() => {
    grid.follow(root.current?.querySelector('[data-scs-main]')?.closest('.scs-lib-row') as HTMLElement);
    side.follow(root.current?.querySelector('.scs-side.scs-now') as HTMLElement);
    entered.current = false;
    report('Library', `${lists.map((l) => `${l.id.slice(0, 12)} ${l.ids.length}`)
      .slice(0, 8).join(', ')}; ${countInstalled()}`);
  }, []);
  useEffect(() => { side.follow(root.current?.querySelector('.scs-side.scs-now') as HTMLElement); }, [shelf.id]);

  const buttons = (e: any): boolean => {
    const b = e?.detail?.button;
    if (b === LT || b === RT) { step(b === LT ? -1 : 1); return true; }
    return onBumper(e);
  };
  // Covers of another size: the chosen one moves to another row.
  useEffect(() => { grid.follow(root.current?.querySelector('[data-scs-main]')?.closest('.scs-lib-row') as HTMLElement); }, [columns]);
  const up = () => toBar(root.current);
  const groups = [...new Set(lists.map((l) => l.group))];

  return (
    <Focusable ref={root} className={`scs-home scs-lib${still(animations)}`} flow-children="column" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}
      onButtonDown={buttons as any} onSecondaryButton={sort} onSecondaryActionDescription="Sort" onOptionsButton={search} onOptionsActionDescription="Search"
      {...(query ? { onCancelButton: () => { setQuery(''); top(); toMain(); }, onCancelActionDescription: 'Clear search' } : {})}>
      <style>{topBarCss + libraryCss + coverTintCss + sideGlassCss(barClear, liquid)}</style>
      {coverTint && <div ref={tint} className="scs-lib-tint" />}
      <TopBar here="Library" />
      <Focusable className="scs-lib-body" flow-children="row" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}>
        <div className="scs-lib-side">
          <div className="scs-lib-keys"><Sign of="lt" className="scs-bumper" /><Sign of="rt" className="scs-bumper" />Section</div>
          <div className="scs-view" ref={side.view} onWheel={side.onWheel}>
            <Focusable ref={side.inner} className="scs-inner" flow-children="column" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}>
              {groups.map((name, n) => (
                <div key={name}>
                  <div className="scs-lib-group">{name}</div>
                  {lists.filter((l) => l.group === name).map((l, i) => (
                    <Side key={l.id} icon={ICONS[l.id] ?? (l.group === 'Stores' ? (l.id === 'store-steam' ? 'steam' : signOf(l.id.slice(6)) ?? 'store') : 'folder')} label={l.label} count={l.ids.length} now={!query && l.id === shelf.id}
                      open={() => show(l.id)} focus={side.follow} up={n || i ? undefined : up} />
                  ))}
                </div>
              ))}
              <div className="scs-lib-group">More</div>
              <Side icon="download" label="Downloads" open={openDownloads} focus={side.follow} />
              <Side icon="resize" label="Cover size" note={`${columns} in a row`} hint="Change" open={() => setSettings({ libraryColumns: COLUMNS[(COLUMNS.indexOf(columns) + 1) % COLUMNS.length] })} focus={side.follow} />
            </Focusable>
          </div>
        </div>
        <div className="scs-lib-main">
          <div className="scs-lib-head">
            <div>{games.length} {games.length === 1 ? 'game' : 'games'} · {query ? 'Search' : shelf.label}</div>
            <div className={`scs-lib-search${query ? ' scs-has' : ''}`} onClick={search}><Icon name="search" /><span>{query || 'Search library'}</span><Sign of="y" className="scs-key" /></div>
            <div className="scs-lib-sort" onClick={sort}><Sign of="x" className="scs-key" />{SORTS[librarySort]}</div>
          </div>
          <div className="scs-view" ref={grid.view} onWheel={wheel}>
            <Focusable ref={grid.inner} className="scs-inner" flow-children="column" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}>
              {rows.map((line, r) => (
                <Focusable key={`${shelf.id} ${r}`} className="scs-lib-row" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} flow-children="row" navEntryPreferPosition={NavEntryPositionPreferences.MAINTAIN_X}
                  preferredFocus={r === Math.floor(index / columns)} onGamepadDirection={r ? undefined : (((e: any) => e?.detail?.button === UP && up()) as any)}>
                  {line.map((g) => (
                    <Cover key={g.appid} game={g} store={storeOf(g.appid)} ready={onThisPc(g)} on={g === current} live={running.includes(g.appid)} hidden={shelf.id === 'hidden' && !query} glow={glow}
                      first={entered.current} focus={focus} />
                  ))}
                </Focusable>
              ))}
            </Focusable>
            {lettered && <div ref={large} className="scs-lib-large" aria-hidden="true">{letter}</div>}
            {!games.length && <div className="scs-lib-none">{query ? `Nothing found for “${query}”` : 'Nothing here yet'}</div>}
          </div>
          {lettered && <div className="scs-lib-rail">{ALL.map((l) => <span key={l} className={l === letter ? 'scs-now' : firsts.has(l) ? '' : 'scs-unused'}
            onClick={() => { const g = firsts.get(l); if (g) { lastGame = g.appid; setChosen(g.appid); toMain(); } }}>{l}</span>)}</div>}
        </div>
      </Focusable>
    </Focusable>
  );
}

/** Shared by the library and the downloads page. */
export const pagesCss = `
body:has(.scs-lib) #Footer { background: transparent !important; box-shadow: none !important; border: 0 !important; }
.scs-lib { position: fixed; inset: 0; overflow: hidden; overflow: clip; color: #fff; background: ${ambient()}; box-sizing: border-box;
  font-size: calc(min(100vw / 1280, 100vh / 720) * 10); padding: 8em 0 calc(40px + .6em); display: flex; flex-direction: column; animation: scs-page-in .15s ease-out; }
.scs-still.scs-lib, .scs-still.scs-lib * { animation: none !important; transition: none !important; }
@keyframes scs-page-in { from { opacity: 0 } }
.scs-lib-body { flex: 1; min-height: 0; display: flex; }
/* Room for rings and glow around the outermost things. */
.scs-view { position: relative; flex: 1; min-height: 0; overflow: hidden; overflow: clip; margin: 0 -1.2em; padding: 0 1.2em; }
.scs-inner { position: relative; padding: .8em 0 1.6em; transition: transform .18s ${CURVE}; will-change: transform; }
.scs-key.scs-cap { padding: 0 .45em; border-radius: .45em; }
.scs-key { display: inline-grid; place-items: center; min-width: 1.7em; height: 1.7em; box-sizing: border-box; border: .12em solid currentColor; border-radius: 1em; font-size: .85em; font-weight: 700; }
`;
const libraryCss = `${pagesCss}
.scs-lib-side { position: relative; flex: none; width: 21em; margin: 0 4em 0 4.4em; display: flex; flex-direction: column; min-height: 0; }
.scs-lib-side::before { content: ""; position: absolute; inset: -.4em -1.2em -.4em; border-radius: var(--scs-corner, 2.4em); background: var(--scs-sheen,) rgba(16,18,26,.3); box-shadow: var(--scs-rim); pointer-events: none; }
.scs-lib-keys { display: flex; align-items: center; justify-content: center; gap: .6em; height: 3.83em; color: #C5C5C5; font-size: 1.2em; }
.scs-lib-keys .scs-bumper { font-size: .95em; }
.scs-lib-group { padding: 1.1em 1em .5em; font-size: 1.25em; color: #A9A9A9; text-align: center; }
.scs-side { position: relative; display: flex; align-items: center; gap: 1.1em; height: 4.2em; padding: 0 1.4em; border-radius: calc(1.4em * var(--scs-k, 1)); cursor: pointer; transition: background-color .12s, color .12s; }
.scs-side svg { flex: none; width: 1.9em; height: 1.9em; opacity: .8; }
.scs-side span { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 1.45em; font-weight: 500; }
.scs-side b { font-size: 1.3em; font-weight: 400; opacity: .65; }
.scs-side.scs-now { background: rgb(var(--scs-raised, 40 40 40)); }
.scs-side.scs-now::before { content: ""; position: absolute; left: 0; top: 1em; bottom: 1em; width: .35em; border-radius: 1em; background: var(--scs-accent); }
.scs-side.scs-focus { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); } .scs-side.scs-focus::before { display: none; }
/* The glow of the covers in the top row reaches up here, and what is scrolled away fades out instead of ending in a line. */
.scs-lib-main .scs-view { margin: -3em -3.8em 0; padding: 3em 3.8em 0; -webkit-mask: linear-gradient(transparent, #000 3em, #000 calc(100% - 1.4em), transparent); mask: linear-gradient(transparent, #000 3em, #000 calc(100% - 1.4em), transparent); }
/* A to Z, in the margin on the right. */
.scs-lib-rail { position: absolute; right: -3.7em; top: .2em; bottom: .6em; width: 2.7em; box-sizing: border-box; padding: .9em 0; border-radius: min(2em, var(--scs-pill-r, 99px)); display: flex; flex-direction: column; background: var(--scs-sheen,) rgba(16,18,26,.3); box-shadow: var(--scs-rim); }
.scs-lib-rail span { flex: 1; min-height: 0; display: grid; place-items: center; font-size: 1.05em; line-height: 1; font-weight: 500; opacity: .65; cursor: pointer; } .scs-lib-rail .scs-unused { opacity: .22; cursor: default; } .scs-lib-rail .scs-now { opacity: 1; font-size: 1.5em; font-weight: 700; }
.scs-lib-large { position: absolute; z-index: 3; left: 50%; top: 45%; width: 1.7em; height: 1.7em; margin: -.85em 0 0 -.85em; display: grid; place-items: center; font-size: 10em; line-height: 1; font-weight: 600; border-radius: .4em; background: var(--scs-sheen,) var(--scs-menu); backdrop-filter: var(--scs-blur); box-shadow: var(--scs-rim); opacity: 0; transition: opacity .16s ease-out; pointer-events: none; } .scs-lib-large[data-on] { opacity: 1; transition: none; }
.scs-lib-main { position: relative; flex: 1; min-width: 0; margin-right: 4.4em; display: flex; flex-direction: column; }
.scs-lib-head { position: relative; z-index: 1; display: flex; align-items: center; height: 4.6em; margin-bottom: .6em; }
.scs-lib-head > div { font-size: 1.35em; color: #C5C5C5; } .scs-lib-head > div:first-child, .scs-lib-sort { flex: 1; }
.scs-lib-search { flex: none; width: 24em; height: 2.7em; box-sizing: border-box; padding: 0 .7em 0 1em; border-radius: min(2em, var(--scs-pill-r, 99px)); display: flex; align-items: center; gap: .9em; background: rgb(var(--scs-raised, 40 40 40)); cursor: pointer; }
.scs-lib-search svg { width: 1.5em; height: 1.5em; } .scs-lib-search span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .scs-lib-search.scs-has { color: #fff; box-shadow: inset 0 0 0 .13em var(--scs-accent); }
.scs-lib-sort { display: flex; align-items: center; justify-content: flex-end; gap: .6em; cursor: pointer; }
.scs-lib-row { display: grid; gap: 1.6em; margin-bottom: 1.6em; }
.scs-cover { position: relative; aspect-ratio: 2 / 3; border-radius: calc(1.3em * var(--scs-k, 1)); cursor: pointer; }
.scs-cover-art { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; background: #2C2C2C; }
.scs-cover-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 15%; opacity: 0; transition: opacity .14s ease-out; }
.scs-cover-art img.scs-ready { opacity: 1; }
.scs-cover-name { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: .8em; font-size: 1.4em; font-weight: 600; }
.scs-cover-art img.scs-ready ~ .scs-cover-name { opacity: 0; }
.scs-away .scs-cover-art img.scs-ready { opacity: .5; } .scs-away.scs-focus .scs-cover-art img.scs-ready { opacity: .9; }
.scs-cover-get { position: absolute; right: .7em; bottom: .7em; width: 2.6em; height: 2.6em; border-radius: 50%; display: grid; place-items: center; background: rgba(10,10,10,.75); } .scs-cover-get svg { width: 1.7em; height: 1.7em; }
.scs-cover::after { content: ""; position: absolute; inset: -.55em; border: .3em solid var(--scs-ring, #fff); border-radius: calc(1.2em * var(--scs-k, 1)); opacity: 0; transition: opacity .12s; pointer-events: none; }
.scs-cover.scs-focus::after { opacity: 1; } 
.scs-glow-box { z-index: -1; position: absolute; inset: 0; border-radius: inherit; } .scs-cover-glow { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; filter: blur(1.8em) saturate(1.5); opacity: 0; transition: opacity .16s ease-out; } .scs-cover-glow.scs-ready { opacity: .55; }
.scs-lib .scs-badge { position: absolute; z-index: 2; top: .7em; left: .7em; font-size: 1.1em; font-weight: 600; padding: .25em .7em; border-radius: calc(.7em * var(--scs-k, 1)); background: rgba(10,10,10,.8); box-shadow: inset 0 0 0 1px var(--scs-accent); }
.scs-cover-store { position: absolute; z-index: 2; left: .7em; bottom: .7em; width: 2.6em; height: 2.6em; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(10,10,10,.75); } .scs-cover-store svg { width: 1.6em; height: 1.6em; } .scs-cover-store[data-store="steam"] svg { width: 1.8em; height: 1.8em; }
.scs-lib-none { position: absolute; inset: 0; display: grid; place-items: center; font-size: 1.8em; color: #A9A9A9; }
`;
