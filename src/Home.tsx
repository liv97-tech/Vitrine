import { Focusable, NavEntryPositionPreferences } from '@decky/ui';
import { lookAhead } from './quickPanes';
import { Empty, Safe } from './Safe';
import { shell } from './shell';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { isOff } from './guard';
import { Icon } from './Icon';
import { Hero, getReady, heroFor } from './hero';
import { Hub, LEAVES, hubCss } from './Hub';
import { hubOf, readyHub, setHub } from './hubData';
import { openOptions } from './Options';
import { usePlaces } from './coverPlace';
import { tintFor } from './coverTint';
import { Picture } from './Picture';
import { Spot } from './heroPlace';
import { spotSoon, spotStyle, useSpots } from './heroSpot';
import { useMoments, forget, want } from './moments';
import { useRowMotion } from './rowMotion';
import { getSettings, useSettings } from './settings';
import { Game, ago, artFor, hours, notHere, openPage, play, recentGames, remember, remembered, runningIds, usePoll } from './steam';
import { homeCss, still } from './styles';
import { onBumper, toBar, toGames, returning } from './tabs';
import { TopBar, topBarCss } from './OneBar';
import { shapeAbove, shapeOf } from './tiles';
import { Title } from './Title';


interface Layer { key: number; id: number; hero: Hero | null; spot?: Spot | null }

/** Each new picture fades in over the old one, which only goes away once it is fully covered. */
function Backdrop({ game, clear }: { game: Game; clear: string }) {
  const next = useRef(0);
  const moved = useRef(0);
  const [layers, setLayers] = useState<Layer[]>([]);
  useEffect(() => {
    let gone = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (f: () => void, ms: number) => timers.push(setTimeout(f, ms));
    const show = (hero: Hero | null, spot?: Spot | null) => setLayers((l) => {
      const top = l[l.length - 1];
      return top && top.id === game.appid && top.hero?.url === hero?.url && top.spot?.zoom === spot?.zoom && top.spot?.side === spot?.side ? l : [...l.slice(-3), { key: next.current++, id: game.appid, hero, spot }];
    });
    // Asked for afresh each time: Steam may only learn where a game's artwork is some seconds after Home opens.
    const look = async (retries: number) => {
      let answered = false;
      later(() => { if (!answered && retries === 2) show(null); }, 900); // slow network: don't sit on the last game's picture
      const hero = await heroFor(game);
      const spot = hero && !hero.soft ? await spotSoon(hero.url) : null;
      answered = true;
      if (gone) return;
      if (hero || retries === 2) show(hero, spot);
      if ((!hero || hero.soft) && retries) later(() => look(retries - 1), 4000);
    };
    // At once for a single step; while you run along the row, artwork you only pass over is left out.
    const now = Date.now(), running = now - moved.current < 220;
    moved.current = now;
    if (running) later(() => look(2), 110); else look(2);
    return () => { gone = true; timers.forEach(clearTimeout); };
  }, [game.appid, clear]);
  const covered = (key: number) => setTimeout(() => setLayers((l) => l.filter((x) => x.key >= key)), 320);
  return (
    <div className="scs-backdrop">
      {layers.map((l) => (l.hero
        ? <Picture key={l.key} className={`scs-hero${l.hero.soft ? ' scs-soft' : ''}`} style={spotStyle(l.spot)} sources={[l.hero.url]} onReady={() => { covered(l.key); lookAhead(); }} />
        : <div key={l.key} className="scs-hero scs-plain" onAnimationEnd={() => covered(l.key)} />))}
      <div className="scs-shade" />
    </div>
  );
}

function Home() {
  const settings = useSettings();
  const ids = usePoll(() => recentGames(getSettings().games).map((g) => g.appid), 5000);
  const games = useMemo(() => recentGames(settings.games), [ids, settings.games]);
  const art = useMemo(() => new Map(games.map((g) => [g.appid, artFor(g)])), [games]);
  const running = usePoll(runningIds, 1500);
  const [selected, setSelected] = useState<number | null>(remembered);
  const [ending, setEnding] = useState(false); // on Close, next to Resume
  const row = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(() => !!hubOf() && hubOf()!.id === remembered()); // the page below the game

  const index = Math.max(0, games.findIndex((g) => g.appid === selected));
  const game = games[index];

  const above = settings.homeLayout === 'top';
  const shape = useMemo(() => (above ? shapeAbove(settings.tileSize) : shapeOf(settings.tileStyle, settings.tileSize)), [above, settings.tileStyle, settings.tileSize]);
  const placed = usePlaces(games, shape.rest);
  useSpots(games, above && settings.heroCrop);
  const moments = useMoments();
  // Only a game that is running gets the large tile and its picture; the picture goes when the game is closed. With the games above it stays a square: A and X do it.
  const grows = settings.moments && !above;
  const large = useMemo(() => new Set(grows ? games.flatMap((g, i) => (running.includes(g.appid) ? [i] : [])) : []), [games, running, grows]);
  useEffect(() => { (async () => { await forget(running); if (grows) for (const id of running) await want(id); })(); }, [running, grows]);
  const live0 = !!game && running.includes(game.appid);
  useEffect(() => setEnding(false), [game?.appid, live0]);
  const shots = useMemo(() => new Set([...large].filter((i) => !!moments.get(games[i]?.appid)?.src)), [large, games, moments]);
  useRowMotion(row, index, shape, large, shots, games, settings.animations);

  // The games next to it, so that their artwork and logo are there the moment you get to them.
  useEffect(() => { const t = setTimeout(() => [1, -1, 2].forEach((d) => games[index + d] && getReady(games[index + d], settings.logos)), 150); return () => clearTimeout(t); }, [index, games, settings.logos]);

  const open = below && settings.hub && !!game;
  // With the games above, they can be selected while the hub is there: that closes it. Not while it is only just opening.
  const back = useRef<ReturnType<typeof setTimeout>[]>([]), since = useRef(Date.now()), goes = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [going, setGoing] = useState<Game | null>(null), [times, setTimes] = useState(0);
  useEffect(() => () => clearTimeout(goes.current), []);
  useEffect(() => { since.current = Date.now(); }, [open]);
  // Asked for while you rest on a game, so that the page is complete when it opens.
  useEffect(() => { const t = setTimeout(() => game && settings.hub && readyHub(game), 500); return () => clearTimeout(t); }, [game?.appid, settings.hub]);
  useEffect(() => { const t = setTimeout(() => game && settings.coverTint && tintFor(game), 400); return () => clearTimeout(t); }, [game?.appid, settings.coverTint]); // for its options menu
  useEffect(() => { if (!open) setHub(null); else if (game && hubOf()?.id !== game.appid) setHub({ id: game.appid, card: null }); }, [open, game?.appid]);

  if (!game) throw new Empty('no recent games'); // Safe shows Steam's own Home until there are some

  const select = (g: Game) => { remember(g.appid); setSelected(g.appid); };
  const isRunning = live0;
  const toHub = () => { if (!settings.hub) return false; since.current = Date.now(); back.current.forEach(clearTimeout); clearTimeout(goes.current); setGoing(null); setTimes((n) => n + 1); setBelow(true); return true; };
  // With the games above, it fades away on the same page, so it is drawn a moment longer.
  const closeHub = () => { if (above && settings.animations && open) { setGoing(game); clearTimeout(goes.current); goes.current = setTimeout(() => setGoing(null), LEAVES); } setBelow(false); };
  // The selection goes back to the game at once, while the hub still fades; unless it has been opened again by then.
  const fromHub = () => { closeHub(); back.current = [0, 30, 120, 300].map((ms) => setTimeout(() => { const home = row.current?.closest('.scs-home'), at = home?.querySelector('.scs-focus'); if (home && (!at || at.closest('.scs-hub')) && !home.ownerDocument.querySelector('.scs-layer')) toGames(home); }, ms)); };
  const start = (g: Game) => (settings.tileOpens === 'play' || notHere(g) ? play(g) : openPage(g));

  return (
    <Focusable className={`scs-home RecentGamesContainer${settings.glow ? ' scs-glow' : ''}${settings.heroZoom ? ' scs-zoom' : ''}${running.length ? ' scs-busy' : ''}${open ? ' scs-hubbed' : ''}${above ? ' scs-above' : ''}${still(settings.animations)}`} flow-children="column"
      navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD} onButtonDown={onBumper as any}>
      <style>{homeCss + topBarCss + hubCss}</style>
      <Backdrop game={game} clear={`${above && settings.heroCrop} ${settings.tileSize}`} />
      {(!open || above) && <TopBar />}
      {(open || going) && <Hub key={`${(open ? game : going!).appid} ${times}`} game={open ? game : going!} running={running.includes((open ? game : going!).appid)} logos={settings.logos} above={above} leaving={!open} onClose={fromHub} />}
      <div className={`scs-info${settings.minimal ? ' scs-min' : ''}`}>
        <div className="scs-title"><Title key={game.appid} game={game} logos={settings.logos} /></div>
        {!settings.minimal && !isRunning && ( // the badge on the tile says that it runs
          <div className="scs-meta">
            {ago(game.lastPlayed)}
            {game.minutes > 0 && <span className="scs-time"><Icon name="clock" />{hours(game.minutes)}</span>}
          </div>
        )}
      </div>
      {!settings.minimal && !above && <div className="scs-label">Jump back in</div>}
      <div ref={row} className={`scs-row scs-all-${shape.picture}`} style={{ height: `${(shots.has(index) ? shape.large : large.has(index) ? shape.whole : shape.open)[1] / 10 + 4}em` }}>
      <Focusable className="scs-track" flow-children="row" preferredFocus
        onGamepadDirection={((e: any) => (e?.detail?.button === 9 ? toBar(row.current?.closest('.scs-home')) : e?.detail?.button === 10 && toHub())) as any}
        navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}>
        {games.map((g, i) => {
          const a = art.get(g.appid)!;
          const on = i === index;
          const live = running.includes(g.appid);
          const big = large.has(i);
          const shot = big ? moments.get(g.appid)?.src : '';
          const two = on && big;
          const end = two && ending;
          const askEnd = () => openOptions(g, live, 'close');
          return (
            <Focusable key={g.appid} noFocusRing className={`scs-tile${on ? ' scs-sel' : ''}`} focusClassName="scs-focus"
              preferredFocus={on} autoFocus={on}
              onGamepadFocus={() => { select(g); setEnding(false); if (open && above && !returning() && Date.now() - since.current > 600) closeHub(); }}
              onActivate={() => (end ? askEnd() : on ? start(g) : select(g))}
              onGamepadDirection={((e: any) => { const to = e?.detail?.button; if (!two || !(ending ? to === 11 : to === 12)) return false; setEnding(!ending); return true; }) as any}
              onOKActionDescription={end ? 'Close game' : !live && notHere(g) ? 'Install' : settings.tileOpens === 'page' ? 'Details' : live ? 'Resume' : 'Play'}
              onSecondaryButton={live ? askEnd : undefined}
              onSecondaryActionDescription={live ? 'Close game' : undefined}
              onOptionsButton={() => openPage(g)} onOptionsActionDescription="Game page"
              onMenuButton={() => openOptions(g, live)} onMenuActionDescription="Options">
              {settings.glow && <div className="scs-halo-box"><Picture className="scs-halo" sources={shot && on ? [shot] : shape.picture === 'wide' ? a.wide : a.tall} /></div>}
              <div className="scs-art" style={{ '--scs-high': placed(g) } as any}>
                {shape.picture !== 'wide' && <Picture className="scs-tall" sources={a.tall} />}
                {(shape.picture !== 'cover' || big) && <Picture className="scs-wide" sources={a.wide} />}
                {shot && <Picture className="scs-wide scs-moment" sources={[shot]} />}
                <div className="scs-fallback">{g.name}</div>
              </div>
              {live && <div className="scs-badge">Running</div>}
              {two && (
                <div className={`scs-does${settings.goMiddle ? ' scs-mid' : ''}`}>
                  <div className={`scs-go${!end ? ' scs-at' : ''}`} onClick={(e) => { e.stopPropagation(); play(g); }}><Icon name="play" />Resume</div>
                  <div className={`scs-go scs-end${end ? ' scs-at' : ''}`} onClick={(e) => { e.stopPropagation(); askEnd(); }}><Icon name="close" />Close</div>
                </div>
              )}
            </Focusable>
          );
        })}
        <div className="scs-ring" />
      </Focusable>
      </div>
    </Focusable>
  );
}

export function HomeSwitch({ original }: { original: ReactNode }) {
  const { home } = useSettings();
  return shell(home && !isOff('home') ? <Safe part="home" fallback={original} ready={() => recentGames(1).length > 0}><Home /></Safe> : original);
}
