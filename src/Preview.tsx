import { POWER, Power } from './power';
import { BatterySign, batteryNow, percentOn } from './battery';
import { CSSProperties, Component, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { BACKGROUNDS, roundness } from './colors';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { LightMode, MODES, glowOf } from './lights';
import { Picture } from './Picture';
import { knownSpot, spotStyle } from './heroSpot';
import { Settings, useSettings } from './settings';
import { Game, artFor, recentGames } from './steam';
import { TILE_STYLES, TileStyle, shapeAbove, shapeOf } from './tiles';

/*
 * A small screen in Help, under "What options do". It shows the part of Steam that the selected option is about, and goes through what that
 * option can be: on and off, or a few of its values. Nothing is changed by it. It is drawn by itself, with your own games' artwork; nothing of Steam is copied or opened.
 */
export type Scene = 'home' | 'hub' | 'bar' | 'library' | 'downloads' | 'install' | 'quick' | 'pause' | 'load' | 'saved' | 'clock' | 'welcome' | 'sound' | 'menu' | 'keys' | 'art' | 'page';
export interface Spot { of: string; scene: Scene; label: string; hint: string }

const pic = (kind: 'hero' | 'wide' | 'tall', g?: Game) => (g ? artFor(g)[kind] : []);
const Art = ({ g, kind, className = '', style }: { g?: Game; kind: 'hero' | 'wide' | 'tall'; className?: string; style?: CSSProperties }) => <div className={`pv-art ${className}`}>{g && <Picture sources={pic(kind, g)} style={style} />}</div>;
/** A game whose large picture comes closer, to show that; without one, a picture that is made to. */
const closer = (games: Game[]) => games.map((g) => ({ g, spot: pic('hero', g).map((u) => knownSpot(u)).find((s) => s && s.zoom > 1.05) })).sort((a, b) => (b.spot?.zoom ?? 1) - (a.spot?.zoom ?? 1))[0];

function Bar({ s, on, of }: { s: Settings; on?: boolean; of?: string }) {
  if (!s.topBar) return null;
  const icons: [string, IconName][] = [['Library', 'library'], ['Store', 'store'], ['Friends & Chat', 'friends'], ['Media', 'photo'], ['Downloads', 'download'], ['Wi-Fi', 'wifi'], ['Controller', 'gamepad'], ['Settings', 'settings'], ['My profile', 'user'], ['Power', 'power']];
  return <div key={`${s.barHide}`} className={`pv-dock pv-clear${on && s.barHide ? ' pv-hides' : ''}`}><i className="pv-now"><Icon name="home" /></i>{icons.filter(([n]) => !s.tabsHidden.includes(n)).map(([n, i]) => <i key={n}><Icon name={i} /></i>)}{(of === 'batteryPercent' || batteryNow()) && !s.tabsHidden.includes('Battery') && <i className="pv-bat"><BatterySign b={{ ...(batteryNow() ?? { level: 76, plugged: false }), percent: percentOn() }} /></i>}</div>;
}
const Hints = ({ s, text }: { s: Settings; text: string }) => <div className={`pv-hints${s.glassFooter ? ' pv-clear' : ' pv-flat'}`}><b>A</b>{text}</div>;

function Home({ s, games: all, of }: { s: Settings; games: Game[]; of: string }) {
  const near = of === 'heroCrop' ? closer(all) : undefined, games = near ? [near.g, ...all.filter((x) => x !== near.g)] : all;
  const top = s.homeLayout === 'top', shape = top ? shapeAbove(s.tileSize) : shapeOf(s.tileStyle, s.tileSize), g = games[0], big = s.moments && /^(moments|goMiddle)$/.test(of);
  const [w, h] = big ? shape.large : shape.open, size = ([a, b]: readonly [number, number]) => ({ width: `${a / 10}em`, height: `${b / 10}em` });
  const picture = (x: Game, open: boolean) => <Art g={x} kind={shape.picture === 'wide' || (open && shape.picture === 'opens') || (open && big) ? 'wide' : 'tall'} />;
  return <>
    <Art g={g} kind="hero" className={`pv-hero${s.heroZoom && s.animations && !near ? ' pv-zoom' : ''}`} style={near && s.heroCrop ? spotStyle(near.spot ?? { zoom: 1.3, side: 0.5 }) : undefined} /><div className="pv-shade" />
    {of === 'hideTop' || !s.topBar ? !s.hideTop && <div className="pv-top"><Icon name="search" />Search</div> : null}
    {(of !== 'hideTop' || s.hideTop) && <Bar s={s} on={of === 'barHide'} of={of} />}
    <div className="pv-time">21:40</div>
    <div className={`pv-low${top ? ' pv-above' : ''}`}>
      {s.logos && g ? <Picture className="pv-logo" sources={artFor(g).logo} /> : <div className="pv-name">{g?.name ?? 'Your game'}</div>}
      {!s.minimal && !top && <div className="pv-sub">Jump back in</div>}
      <div className="pv-row">
        <div className="pv-tile" style={size([w, h])}>
          {s.glow && <div className={`pv-glow${s.pulse && s.animations ? ' pv-pulse' : ''}`}>{picture(g, true)}</div>}{picture(g, true)}<span className="pv-ring" />
          {big && <div className={`pv-two${s.goMiddle ? ' pv-mid' : ''}`}><b>Resume</b><b>Close</b></div>}
        </div>
        {games.slice(1, Math.max(2, s.games)).map((x) => <div key={x.appid} className="pv-tile" style={size(shape.rest)}>{picture(x, false)}</div>)}
      </div>
    </div>
    <Hints s={s} text={s.tileOpens === 'play' ? 'Play' : 'Game page'} />
  </>;
}

const HubCards = ({ games }: { games: Game[] }) => <div className="pv-hub"><div className="pv-pill pv-white">Play</div><div className="pv-cards"><div className="pv-glass"><small>Time played</small><strong>{Math.max(1, Math.round((games[0]?.minutes ?? 0) / 60))}</strong>hours</div>
  <div className="pv-glass"><small>Achievements</small><span className="pv-round" /></div><Art g={games[0]} kind="wide" /><Art g={games[0]} kind="hero" /></div></div>;
function HubScene({ s, games }: { s: Settings; games: Game[] }) {
  if (s.homeLayout === 'top') return <div className={`pv-same${s.hub ? ' pv-down-here' : ''}`}><Home s={s} games={games} of="" />{s.hub && <HubCards games={games} />}</div>;
  return <div className={`pv-two-pages${s.hub ? ' pv-down' : ''}`}>
    <div><Home s={s} games={games} of="" /></div>
    <div><Art g={games[0]} kind="hero" className="pv-hero" /><div className="pv-shade" />
      <HubCards games={games} /></div>
  </div>;
}

const Library = ({ s, games }: { s: Settings; games: Game[] }) => <>
  <div className="pv-plain" style={s.ownLibrary && s.coverTint ? { background: 'radial-gradient(120% 95% at 62% 0%, rgb(112 52 70), rgb(50 26 38) 60%, rgb(24 16 24))' } : undefined} /><Bar s={s} />
  {s.ownLibrary ? <div className="pv-lib"><div className="pv-glass pv-list">{['All games', 'Installed', 'Favorites', 'Steam', 'Epic'].map((n, i) => <span key={n} className={i ? '' : 'pv-sel'}>{n}</span>)}</div>
    <div className="pv-grid" style={{ gridTemplateColumns: `repeat(${s.libraryColumns}, 1fr)` }}>{Array.from({ length: s.libraryColumns * 2 }, (_, i) => <Art key={i} g={games[i % games.length]} kind="tall" />)}</div>
    {s.letters && <div className="pv-abc">{'ADGJMPTW'.split('').map((c) => <i key={c}>{c}</i>)}</div>}</div>
    : <div className="pv-steam"><div className="pv-tabs">All Games&ensp; Installed&ensp; Steam</div><div className="pv-grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>{Array.from({ length: 14 }, (_, i) => <Art key={i} g={games[i % games.length]} kind="tall" />)}</div></div>}
</>;

const Downloads = ({ s, games }: { s: Settings; games: Game[] }) => <><div className="pv-plain" />
  <div className={s.ownDownloads ? 'pv-glass pv-dl' : 'pv-dl pv-old'}><Art g={games[0]} kind="wide" /><div><b>{games[0]?.name ?? 'Your game'}</b><small>12 of 30 GB</small><u><i /></u></div></div></>;

const Install = ({ s, games }: { s: Settings; games: Game[] }) => <><Art g={games[1]} kind="hero" className="pv-hero" /><div className="pv-dim" />
  <div className={`pv-win ${s.installWindow ? 'pv-glass' : 'pv-old'}`}>{s.installWindow && <Art g={games[1]} kind="tall" />}<div><b>Install {games[1]?.name ?? 'this game'}</b><small>30 GB · Internal drive</small><span className="pv-pill pv-white">Install</span></div></div></>;

const GAME = ['#5B45C8', '#C8459A', '#FF5A5A', '#FFA04A']; // as from a picture of an evening
function Quick({ s, games, of }: { s: Settings; games: Game[]; of: string }) {
  const game = of === 'liveGlass' || of === 'quickFrost', gpu = of === 'quickGpu', tabs = ([['0', 'bell'], ['3', 'friends'], ['4', 'settings'], ['5', 'bar'], ['7', 'music'], ['999', 'panel'], ['6', 'help']] as [string, IconName][]).filter(([id]) => !s.quickHidden.includes(id));
  const lit = /^lights/.test(of);
  const at = of === 'quickSmart' && s.quickSmart ? 0 : gpu ? 2 : 1, lies = ['0', '4', '5'][at];
  return <><Art g={games[0]} kind="hero" className="pv-hero" />{!game && <div className="pv-shade" />}
    <div className={`pv-quick${s.floatQuick ? '' : ' pv-flatq'}${s.floatQuick && s.quickTabs === 'side' ? ' pv-beside' : ''}`} style={{ '--q': game ? (s.quickFrost ? 0.45 : 0.9 - s.liveGlass / 100) : undefined, '--qb': game && !s.quickFrost ? 'none' : undefined } as CSSProperties}>
      <div className="pv-rail">{tabs.map(([id, t]) => <i key={t} className={id === lies ? 'pv-now' : ''}><Icon name={t} /></i>)}</div>
      <div className={`pv-card${s.quickAdaptive ? '' : ' pv-tall'}`}>
        {at === 0 ? <><b>Notifications</b><p /><p /></> : gpu ? <><b>Performance</b>{s.quickGpu ? <div className="pv-tiles"><span>46°</span><span>8 W</span><span>Off</span><span>1%</span></div> : <p />}<p /><p /></> : <>
          <b>Quick Settings</b>
          {s.quickGames && games.slice(0, 3).map((g) => <div key={g.appid} className="pv-game"><Art g={g} kind="tall" />{g.name}</div>)}
          {s.quickDownload && <div className="pv-load"><i /></div>}
          <div className="pv-bar"><i style={{ width: '60%' }} /></div>{s.quickBright && <div className="pv-bar"><i style={{ width: '80%' }} /></div>}
          {s.quickTiles ? <div className="pv-tiles"><span className="pv-on">Wi-Fi</span><span>Bluetooth</span><span>Airplane</span><span className="pv-on">Night</span></div> : <><p /><p /><p /></>}
          {s.quickTiles && !s.quickClean && <><p /><p /></>}
          {lit && s.lights && <div className="pv-lights" style={{ background: glowOf(s, GAME) }}>Lights<small>{MODES[s.lightsMode][0]}</small></div>}</>}
      </div>
    </div>{lit && s.lights && <div className="pv-strip"><i style={{ background: glowOf(s, GAME), width: `${of === 'lightsCount' ? s.lightsCount / 0.6 : 100}%` }} /></div>}</>;
}

const Pause = ({ s, games }: { s: Settings; games: Game[] }) => <>
  <Art g={games[0]} kind="hero" className={`pv-hero${s.pauseFrame ? ' pv-blur' : ''}${s.pauseFrame && s.pauseLive && s.animations ? ' pv-moves' : ''}`} />{!s.pauseFrame && <div className="pv-dim" />}
  {s.gameBar && <Bar s={s} />}
  <div className="pv-menu pv-pause">{['Resume', 'Game page', 'Controller', 'Close game'].map((n, i) => <span key={n} className={i ? '' : 'pv-sel'}>{n}</span>)}</div></>;

const Load = ({ s, games, of }: { s: Settings; games: Game[]; of: string }) => (of === 'returnHome' ? (s.returnHome ? <Home s={s} games={games} of="" /> : <Page s={s} games={games} />)
  : <><div className="pv-black" />{s.curtain && <Art g={games[0]} kind="hero" className="pv-hero" />}{s.curtain && s.intro && games[0] ? <div key={String(s.intro)} className="pv-intro"><Picture sources={artFor(games[0]).logo} /></div> : <div className="pv-spin" />}</>);

const Saved = ({ s, games }: { s: Settings; games: Game[] }) => <><Home s={s} games={games} of="" />{s.cloudNote && <div className="pv-glass pv-note"><Icon name="cloud" />Saved to the cloud</div>}</>;
const Clock = ({ s, games }: { s: Settings; games: Game[] }) => <><Art g={games[1]} kind="hero" className={`pv-hero${s.clockScreen ? ' pv-zoom' : ''}`} />{s.clockScreen ? <div className="pv-clock">21:40</div> : <Home s={s} games={games} of="" />}</>;
const Welcome = ({ s, games, of }: { s: Settings; games: Game[]; of: string }) => (of === 'homeRise' ? <div key={String(s.homeRise)} className={s.homeRise ? 'pv-rise' : ''}><Home s={s} games={games} of="" /></div>
  : s.welcome ? <><div className="pv-night" /><div className="pv-rings"><i /><i /><i /></div><div className="pv-hello">Welcome back</div></> : <Home s={s} games={games} of="" />);

const Sound = ({ s, of }: { s: Settings; of: string }) => <><div className="pv-plain" />{of === 'volumePopup' ? s.volumePopup && <div className="pv-glass pv-vol"><Icon name="sound" /><u><i style={{ width: '60%' }} /></u></div>
  : <div className={`pv-wave${s.sounds === 'steam' ? ' pv-old' : ''}`} style={{ '--v': s.sounds === 'steam' ? 0.5 : s.soundVolume / 100 } as CSSProperties}>{[3, 6, 9, 5, 10, 7, 4, 8, 5, 3].map((h, i) => <i key={i} style={{ '--h': h, '--i': i } as CSSProperties} />)}</div>}</>;

const Menu = ({ s, games }: { s: Settings; games: Game[] }) => <><Home s={s} games={games} of="" /><div className="pv-dim" />
  <div className={s.menus ? 'pv-menu pv-gamemenu' : 'pv-old pv-corner'}>{['Play', 'Game page', 'Manage', 'Change artwork'].map((n, i) => <span key={n} className={i ? '' : 'pv-sel'}>{n}</span>)}</div></>;
const Keys = ({ s }: { s: Settings }) => <><div className="pv-plain" /><div className={`pv-keys ${s.glassKeys ? 'pv-glass' : 'pv-old'}`}>{Array.from({ length: 30 }, (_, i) => <i key={i} className={i === 13 ? 'pv-sel' : ''}>{'qwertyuiopasdfghjkl;zxcvbnm,.?'[i]}</i>)}</div></>;
const Page = ({ s, games }: { s: Settings; games: Game[] }) => <><Art g={games[0]} kind="hero" className="pv-hero" /><div className="pv-shade" /><div className={`pv-page ${s.gamePage ? 'pv-glass' : 'pv-old'}`}><span className={`pv-pill${s.gamePage ? ' pv-white' : ' pv-green'}`}>Play</span><small>84 hours played</small></div></>;

const Art2 = ({ s, games }: { s: Settings; games: Game[] }) => <><div className={s.sgdb ? 'pv-plain' : 'pv-dark'} /><div className={`pv-find${s.sgdb ? '' : ' pv-square'}`}><div className={s.sgdb ? 'pv-glass' : 'pv-old'}>Filter</div><div className={s.sgdb ? 'pv-glass' : 'pv-old'}><u><i /></u></div></div>
  <div className={`pv-grid pv-pick${s.sgdb ? '' : ' pv-square'}`} style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>{Array.from({ length: 14 }, (_, i) => <Art key={i} g={games[i % games.length]} kind="tall" className={i === 2 ? 'pv-picked' : ''} />)}</div></>;

const SCENES: Record<Scene, (p: { s: Settings; games: Game[]; of: string }) => any> = { home: Home, hub: HubScene, bar: Home, library: Library, downloads: Downloads, install: Install, quick: Quick, pause: Pause, load: Load, saved: Saved, clock: Clock, welcome: Welcome, sound: Sound, menu: Menu, keys: Keys, art: Art2, page: Page };
/** What has to be on for a setting to be seen. */
const NEEDS: Record<string, Partial<Settings>> = { tileStyle: { homeLayout: 'classic' }, liveGlass: { quickFrost: false }, pulse: { glow: true }, moments: { homeLayout: 'classic' }, goMiddle: { moments: true, homeLayout: 'classic' }, heroCrop: { homeLayout: 'top' }, pauseLive: { pauseFrame: true }, intro: { curtain: true } };
const FIRST: Spot = { of: '', scene: 'home', label: 'Your look', hint: 'Go through the list to see what each option does.' };

/** What a setting can be, where it isn't on or off: a few of its values, and how they are called. */
const SOME: Record<string, [any, string][]> = {
  power: (Object.keys(POWER) as Power[]).map((k) => [k, POWER[k]]),
  corner: [[0, '0 px'], [14, '14 px'], [28, '28 px'], [40, '40 px']],
  homeLayout: [['classic', 'Classic'], ['top', 'Games on top']],
  tileStyle: (Object.keys(TILE_STYLES) as TileStyle[]).map((k) => [k, TILE_STYLES[k].label]), tileSize: [[85, '85%'], [100, '100%'], [130, '130%']], games: [[5, '5'], [15, '15']],
  tileOpens: [['play', 'Plays it'], ['page', 'Opens its page']], quickTabs: [['top', 'Above'], ['side', 'Beside']], libraryColumns: [[5, '5'], [6, '6'], [8, '8']], soundVolume: [[20, '20%'], [100, '100%']],
  lightsMode: (Object.keys(MODES) as LightMode[]).map((k) => [k, MODES[k][0]]), lightsCount: [[20, '20 lights'], [40, '40 lights'], [60, '60 lights']],
  ...Object.fromEntries(['glass', 'gameGlass', 'pauseGlass', 'barClear'].map((k) => [k, [[10, '10%'], [45, '45%'], [80, '80%']]])), liveGlass: [[0, '0%'], [30, '30%'], [60, '60%']],
};

/** Steam marks what is selected with a class of its own, whichever way you got there; a mouse only has to point. */
function Screen() {
  const own = useSettings(), ref = useRef<HTMLDivElement>(null), [spot, setSpot] = useState(FIRST);
  const games = useMemo(() => recentGames(15), []);
  useEffect(() => {
    const doc = ref.current!.ownerDocument; let was: Element | null = null;
    const see = (x?: Element | null) => { const d = x?.closest<HTMLElement>('[data-pv]'); if (!d?.dataset.pv || d === was) return; was = d; setSpot({ of: d.dataset.pv!, scene: (d.dataset.scene as Scene) || 'home', label: d.dataset.label ?? '', hint: d.dataset.hint ?? '' }); };
    const over = (e: Event) => see(e.target as Element);
    const t = setInterval(() => { const all = doc.querySelectorAll('[data-pv] .gpfocus, [data-pv].gpfocus'); if (all.length) see(all[all.length - 1]); }, 120);
    doc.addEventListener('mouseover', over); doc.addEventListener('focusin', over);
    return () => { clearInterval(t); doc.removeEventListener('mouseover', over); doc.removeEventListener('focusin', over); };
  }, []);
  // It goes through what the setting can be, one after the other, and starts with the next: so the difference shows by itself.
  const [turn, setTurn] = useState(0);
  useEffect(() => { setTurn(0); const t = setInterval(() => setTurn((n) => n + 1), /^(hub|homeLayout|barHide|intro|curtain)$/.test(spot.of) ? 5000 : 2200); return () => clearInterval(t); }, [spot.of]);
  const page = own.tabsHidden.includes(spot.of) || /^[A-Z]/.test(spot.of) && spot.scene === 'bar';
  const mark = /^quick-(\d+)$/.exec(spot.of)?.[1];
  const ways: [any, string][] | null = SOME[spot.of] ?? (page || mark || typeof (own as any)[spot.of] === 'boolean' ? [[true, 'On'], [false, 'Off']] : null), way = ways?.[turn % ways.length];
  const s: Settings = !way ? own : mark ? { ...own, quickHidden: way[0] ? own.quickHidden.filter((x) => x !== mark) : [...own.quickHidden, mark] } : page ? { ...own, tabsHidden: way[0] ? own.tabsHidden.filter((x) => x !== spot.of) : [...own.tabsHidden, spot.of] } : { ...own, [spot.of]: way[0], ...NEEDS[spot.of] };
  // The list goes by under it. It fades out there instead of being covered, so that the panel's own glass stays whole.
  useEffect(() => {
    const el = ref.current!, doc = el.ownerDocument, win = doc.defaultView!; let asked = 0;
    // Decky's own line with the name of the plugin stays at the top as well: this stands below it.
    let over = 0;
    for (let x: Element | null = el; x && !over; x = x.parentElement) for (let y = x.previousElementSibling; y; y = y.previousElementSibling) if (win.getComputedStyle(y).position === 'sticky') over = (y as HTMLElement).offsetHeight;
    el.style.top = `${over}px`;
    const fade = () => {
      asked = 0; const end = el.getBoundingClientRect().bottom;
      for (let x = el.nextElementSibling as HTMLElement | null; x; x = x.nextElementSibling as HTMLElement | null) {
        const b = x.getBoundingClientRect(), seen = b.top + b.height * 0.4 < end ? '0' : '';
        if (x.style.opacity !== seen) x.style.opacity = seen;
      }
    };
    const soon = () => { asked ||= win.requestAnimationFrame(fade); };
    doc.addEventListener('scroll', soon, true); fade();
    return () => { doc.removeEventListener('scroll', soon, true); win.cancelAnimationFrame(asked); };
  }, []);
  const Draw = SCENES[spot.scene] ?? Home, back = BACKGROUNDS.find((b) => b.data === s.background)?.swatch ?? s.background, clear = (n: number) => 1 - Math.max(0, n) / 100;
  return (
    <div ref={ref} className="pv">
      <style>{previewCss}</style>
      <div className={`pv-screen${s.liquid ? ' pv-liquid' : ''}${s.animations ? '' : ' pv-still'}`} style={{ '--b': back, '--r': `${s.corner / 10}em`, '--k': roundness(s.corner), '--p': roundness(s.corner) < 1 ? `${roundness(s.corner) * 2.8}em` : '99em', '--g': clear(s.glass), '--gg': clear(s.gameGlass < 0 ? s.glass : s.gameGlass), '--gp': clear(s.pauseGlass < 0 ? s.glass : s.pauseGlass), '--gb': clear(s.barClear) } as CSSProperties}>
        <div key={spot.scene} className="pv-scene"><Draw s={s} games={games} of={spot.of} /></div>
      </div>
      <div className="pv-says"><b>{spot.label}{way && <span className={`pv-way${way[1] === 'Off' ? ' pv-no' : ''}`}>{way[1]}</span>}</b>{spot.hint}</div>
    </div>
  );
}

/** The settings must work whatever happens to their picture. */
class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) { console.error('[Scarlett Shell] preview:', e); }
  render() { return this.state.failed ? null : this.props.children; }
}
export const Preview = () => <Safe><Screen /></Safe>;

const glass = (a: string) => `background: linear-gradient(rgba(255,255,255,.14), rgba(255,255,255,.04)), color-mix(in srgb, var(--b) calc(${a} * 100%), transparent); backdrop-filter: blur(1.6em) saturate(1.3);`;
const previewCss = `
/* Stays in view while the settings go by below it. */
.pv { position: sticky; top: 0; z-index: 5; margin: 0 0 12px; padding: 4px 0 8px; } .pv ~ * { transition: opacity .1s linear; } [data-pv] { scroll-margin-top: 290px; }
.pv-screen { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: #0a0a0c; box-shadow: 0 0 0 1px rgba(255,255,255,.2), 0 6px 20px rgba(0,0,0,.4); color: #fff; }
.pv-scene { position: absolute; inset: 0; font-size: .78125cqw; line-height: 1.25; animation: pv-in .2s ease-out; } .pv-scene * { box-sizing: border-box; }
@keyframes pv-in { from { opacity: 0 } } .pv-still, .pv-still * { animation: none !important; transition: none !important; }
.pv-way { float: right; font-size: 11px; line-height: 1.2; font-weight: 600; padding: 2px 9px; border-radius: 10px; background: #fff; color: #15171f; } .pv-way.pv-no { background: rgba(255,255,255,.16); color: #fff; }
.pv-says { min-height: 46px; margin-top: 8px; font-size: 12px; line-height: 1.35; color: rgba(255,255,255,.88); } .pv-says b { display: block; font-size: 13px; color: #fff; font-weight: 600; }
.pv-art { position: relative; overflow: hidden; background: linear-gradient(135deg, #47405c, #2a2f45); } .pv-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pv-hero, .pv-shade, .pv-dim, .pv-plain, .pv-black, .pv-night { position: absolute; inset: 0; } .pv-hero img { position: absolute; object-position: center 20%; }
.pv-shade { background: linear-gradient(transparent 35%, color-mix(in srgb, var(--b) 90%, #000)); } .pv-dim { background: rgba(0,0,0,.4); } .pv-black { background: #000; }
.pv-plain { background: radial-gradient(circle at 75% 30%, rgba(120,70,60,.55), transparent 55%), radial-gradient(circle at 20% 80%, rgba(80,60,140,.5), transparent 55%), var(--b); } .pv-night { background: radial-gradient(circle at 50% 45%, #3a3350, #0c0b12 70%); }
.pv-zoom img { animation: pv-zoom 6s ease-in-out infinite alternate; } @keyframes pv-zoom { to { transform: scale(1.14) } } .pv-blur img { filter: blur(1.6em); scale: 1.08; } .pv-moves img { animation: pv-move 4s ease-in-out infinite alternate; } @keyframes pv-move { from { transform: translateX(-3%) } to { transform: translateX(3%) } }
.pv-glass { ${glass('var(--g)')} border-radius: var(--r); } .pv-clear { ${glass('var(--gb)')} } .pv-menu { ${glass('var(--g)')} border-radius: var(--r); } .pv-gamemenu { --g: var(--gg); } .pv-pause { --g: var(--gp); }
.pv-liquid :is(.pv-glass, .pv-clear, .pv-menu, .pv-rail, .pv-card) { box-shadow: inset 0 .2em 0 rgba(255,255,255,.4), inset 0 0 0 .15em rgba(255,255,255,.16); } .pv-old { background: #23262e !important; border-radius: .4em; }
.pv-dock { position: absolute; left: 50%; top: 2em; translate: -50% 0; display: flex; gap: .6em; padding: .9em 1.2em; border-radius: min(5em, var(--p)); } .pv-dock .pv-bat { width: auto; min-width: 5em; } .pv-dock i:not(.pv-bat) { width: 5em; } .pv-dock i { height: 4.6em; display: grid; place-items: center; border-radius: min(3em, var(--p)); } .pv-dock svg { width: 3em; height: 3em; } .pv .pv-now { background: rgba(255,255,255,.28); }
.pv-hides { animation: pv-hide 4s ease-in-out infinite; } @keyframes pv-hide { 0%, 45% { transform: none; opacity: 1 } 60%, 90% { transform: translateY(-10em); opacity: 0 } }
.pv-time { position: absolute; left: 3em; top: 3em; font-size: 2.6em; line-height: 1; top: 1.3em; left: 1.5em; font-weight: 600; } .pv-top { position: absolute; inset: 0 0 auto; height: 6em; background: #fff; color: #333; display: flex; align-items: center; gap: .6em; padding: 0 2em; z-index: 2; } .pv-top svg { width: 3em; }
.pv-hints { position: absolute; right: 3em; bottom: 2em; font-size: 2em; padding: .4em .9em; border-radius: min(3em, var(--p)); display: flex; gap: .5em; align-items: center; } .pv-hints b { width: 1.4em; height: 1.4em; border: .1em solid; border-radius: 50%; display: grid; place-items: center; font-size: .8em; } .pv-hints.pv-flat { background: #000; right: 0; bottom: 0; left: 0; border-radius: 0; justify-content: flex-end; }
.pv-low { position: absolute; left: 6em; right: 0; bottom: 9em; } .pv-logo { display: block; max-width: 30em; max-height: 10em; object-fit: contain; object-position: left bottom; } .pv-name { font-size: 4em; font-weight: 700; } .pv-sub { font-size: 2em; margin-top: .8em; opacity: .85; }
.pv-row { display: flex; align-items: flex-end; gap: 1.6em; margin-top: 1.8em; } .pv-tile { position: relative; flex: none; transition: width .3s, height .3s; } .pv-tile > .pv-art { position: absolute; inset: 0; border-radius: calc(1.5em * var(--k)); } .pv-ring { position: absolute; inset: -.5em; border: .45em solid #fff; border-radius: calc(1.9em * var(--k)); }
.pv-glow { position: absolute; inset: -1em; filter: blur(2.4em) saturate(1.6); opacity: .8; } .pv-glow .pv-art { position: absolute; inset: 0; } .pv-pulse { animation: pv-pulse 1.6s ease-in-out infinite alternate; } @keyframes pv-pulse { from { opacity: .35 } to { opacity: 1 } }
.pv-two { position: absolute; left: 0; right: 0; bottom: 1.5em; display: flex; justify-content: center; gap: 1em; } .pv-two.pv-mid { bottom: 50%; translate: 0 50%; } .pv-two b { font-size: 1.9em; padding: .35em 1em; border-radius: min(2em, var(--p)); background: rgba(20,22,32,.7); } .pv-two b:first-child { background: #fff; color: #15171f; }
.pv-low.pv-above { position: static; } .pv-above > :is(.pv-logo, .pv-name) { position: absolute; left: 6em; bottom: 9em; } .pv-above > .pv-row { position: absolute; left: 6em; top: 10em; margin: 0; align-items: flex-start; }
.pv-same { position: absolute; inset: 0; } .pv-down-here > .pv-hub { animation: pv-below 5s ease-in-out infinite; } .pv-down-here :is(.pv-logo, .pv-name) { animation: pv-gone 5s ease-in-out infinite; } .pv-still .pv-down-here :is(.pv-logo, .pv-name) { opacity: 0; }
@keyframes pv-below { 0%, 25% { opacity: 0; transform: translateY(8em) } 37%, 85% { opacity: 1; transform: none } 97%, 100% { opacity: 0; transform: translateY(8em) } } @keyframes pv-gone { 0%, 25% { opacity: 1 } 33%, 88% { opacity: 0 } 100% { opacity: 1 } }
.pv-two-pages { position: absolute; inset: 0; } .pv-two-pages > div { position: absolute; inset: 0; } .pv-two-pages > div + div { opacity: 0; } .pv-down > div:first-child { animation: pv-up 5s ease-in-out infinite; } .pv-down > div + div { animation: pv-come 5s ease-in-out infinite; } .pv-still .pv-down > div + div { opacity: 1; }
@keyframes pv-up { 0%, 22% { transform: none; opacity: 1 } 34%, 86% { transform: translateY(-16em); opacity: 0 } } @keyframes pv-come { 0%, 22% { transform: translateY(16em); opacity: 0 } 34%, 86% { transform: none; opacity: 1 } }
.pv-hub { position: absolute; left: 6em; right: 6em; bottom: 9em; } .pv-pill { display: inline-block; font-size: 2.4em; padding: .35em 1.3em; border-radius: min(2em, var(--p)); background: rgba(255,255,255,.2); } .pv .pv-white { background: #fff; color: #15171f; font-weight: 600; } .pv-green { background: #59bf40; border-radius: calc(.2em * var(--k)); }
.pv-cards { display: grid; grid-template-columns: 2fr 3fr 4fr 3fr; gap: 1.6em; height: 24em; margin-top: 2.4em; } .pv-cards > * { border-radius: var(--r); padding: 1.8em; font-size: 1em; overflow: hidden; } .pv-cards > .pv-glass:first-child { font-size: 1.7em; padding: 1em; border-radius: calc(var(--r) / 1.7); } .pv-cards small { display: block; font-size: 2em; opacity: .8; } .pv-cards > .pv-glass:first-child small { font-size: 1.1em; } .pv-cards strong { display: block; font-size: 4em; line-height: 1.1; } .pv-round { display: block; width: 9em; height: 9em; margin-top: 2em; border-radius: 50%; border: 1.3em solid rgba(255,255,255,.25); border-top-color: #fff; }
.pv-lib { position: absolute; inset: 11em 4em 0; display: flex; gap: 2.4em; } .pv-list { width: 26em; height: 50em; padding: 1.6em; } .pv-list span, .pv-menu span, .pv-old span { display: block; font-size: 2em; padding: .45em .8em; border-radius: calc(.7em * var(--k)); } .pv .pv-sel { background: rgba(255,255,255,.26); box-shadow: inset 0 0 0 .1em rgba(255,255,255,.7); } .pv .pv-old .pv-sel { background: #fff; color: #222; }
.pv-grid { flex: 1; display: grid; gap: 1.4em; align-content: start; } .pv-grid .pv-art { aspect-ratio: 2 / 3; border-radius: calc(1em * var(--k)); } .pv-abc { display: flex; flex-direction: column; justify-content: space-between; height: 50em; } .pv-abc i { font-style: normal; font-size: 2em; opacity: .8; } .pv-steam { position: absolute; inset: 0; background: #1a1e24; padding: 2em 3em; } .pv-tabs { font-size: 2em; text-align: center; margin: .5em 0 1em; }
.pv-dl { position: absolute; left: 14em; right: 14em; top: 22em; display: flex; gap: 3em; padding: 2.4em; align-items: center; } .pv-dl .pv-art { width: 34em; height: 16em; border-radius: calc(1.4em * var(--k)); } .pv-dl > div + div { flex: 1; } .pv-dl b, .pv-win b { display: block; font-size: 2.8em; } .pv-dl small, .pv-win small, .pv-page small { display: block; font-size: 2em; opacity: .75; margin: .4em 0 .8em; }
.pv-dl u, .pv-vol u { display: block; flex: 1; height: 1.2em; border-radius: calc(1em * var(--k)); background: rgba(255,255,255,.2); overflow: hidden; } .pv-dl u i, .pv-vol u i { display: block; width: 40%; height: 100%; background: #fff; border-radius: calc(1em * var(--k)); } .pv-dl u i { animation: pv-load 3s ease-in-out infinite; } @keyframes pv-load { from { width: 20% } to { width: 90% } }
.pv-win { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: 76em; display: flex; gap: 3em; padding: 2.6em; align-items: center; } .pv-win .pv-art { width: 20em; height: 30em; border-radius: calc(1.4em * var(--k)); flex: none; }
.pv-quick { position: absolute; right: 3em; top: 3em; bottom: 3em; width: 46em; display: flex; flex-direction: column; gap: 1.4em; } .pv-rail, .pv-card { ${glass('var(--q, var(--g))')} border-radius: var(--r); } .pv-quick :is(.pv-rail, .pv-card) { backdrop-filter: var(--qb, blur(1.6em)); } .pv-rail { display: flex; justify-content: space-around; padding: .9em; border-radius: min(4em, var(--p)); flex: none; } .pv-rail i { width: 5em; height: 4.6em; display: grid; place-items: center; border-radius: min(3em, var(--p)); } .pv-rail svg { width: 2.8em; height: 2.8em; }
.pv-card { padding: 2em; overflow: hidden; } .pv-card.pv-tall { flex: 1; } .pv-card b { display: block; font-size: 2.4em; margin-bottom: .6em; } .pv-card p { height: 4em; margin: 0 0 1em; border-radius: calc(1.2em * var(--k)); background: rgba(255,255,255,.1); } .pv-beside { flex-direction: row-reverse; } .pv-beside .pv-rail { flex-direction: column; justify-content: flex-start; gap: 1em; align-self: flex-start; } .pv-beside .pv-card { flex: 1; align-self: flex-start; } .pv-beside .pv-tall { align-self: stretch; } .pv-flatq { right: 0; top: 0; bottom: 0; gap: 0; flex-direction: row; } .pv-flatq .pv-rail { flex-direction: column; justify-content: flex-start; border-radius: 0; background: #0e141b; } .pv-flatq .pv-card { flex: 1; border-radius: 0; background: #1a1e24; }
.pv-lights { font-size: 2em; font-weight: 600; padding: .7em .8em; border-radius: calc(.8em * var(--k)); text-shadow: 0 0 .3em rgba(0,0,0,.5); } .pv-lights small { display: block; font-weight: 400; } .pv-strip { position: absolute; left: 6em; right: 55%; bottom: 8em; height: 1.6em; border-radius: calc(1em * var(--k)); background: rgba(0,0,0,.5); } .pv-strip i { display: block; height: 100%; border-radius: inherit; transition: width .4s; filter: brightness(1.15); box-shadow: 0 0 3em rgba(255,255,255,.35); }
.pv-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 1em; margin-bottom: 1em; } .pv-tiles span { font-size: 2em; padding: .7em .8em; border-radius: calc(.8em * var(--k)); background: rgba(255,255,255,.12); } .pv .pv-on { background: rgba(255,255,255,.9); color: #15171f; } .pv-bar { height: 5em; margin-bottom: 1.1em; border-radius: min(3em, var(--p)); background: rgba(255,255,255,.14); overflow: hidden; } .pv-bar i { display: block; height: 100%; background: rgba(255,255,255,.9); border-radius: min(3em, var(--p)); } .pv-load { height: 1em; margin-bottom: 1.4em; border-radius: calc(1em * var(--k)); background: rgba(255,255,255,.16); } .pv-load i { display: block; height: 100%; border-radius: calc(1em * var(--k)); background: #fff; animation: pv-load 3s ease-in-out infinite; } .pv-game { display: flex; align-items: center; gap: .6em; font-size: 2em; margin-bottom: .5em; white-space: nowrap; } .pv-game .pv-art { width: 2.2em; height: 2.2em; border-radius: calc(.5em * var(--k)); flex: none; }
.pv-pause { position: absolute; left: 5em; top: 14em; width: 38em; padding: 1.4em; } .pv-gamemenu { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: 40em; padding: 1.4em; } .pv-corner { position: absolute; left: 30em; top: 20em; width: 34em; }
.pv-intro { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(6,7,12,.5); } .pv-intro img { width: 46em; height: 26em; object-fit: contain; animation: pv-logo 2.6s cubic-bezier(.16, 1, .3, 1) infinite; } @keyframes pv-logo { 0% { opacity: 0; transform: scale(.8) } 40%, 90% { opacity: 1; transform: none; filter: drop-shadow(0 0 2em rgba(255,255,255,.5)) } 100% { opacity: 0 } }
.pv-spin { position: absolute; left: 50%; top: 50%; width: 10em; height: 10em; margin: -5em; border-radius: 50%; border: .9em solid rgba(255,255,255,.2); border-top-color: #fff; animation: pv-turn 1s linear infinite; } @keyframes pv-turn { to { transform: rotate(1turn) } }
.pv-note { position: absolute; right: 3em; top: 10em; display: flex; align-items: center; gap: .6em; font-size: 2.2em; padding: .7em 1.1em; border-radius: min(3em, var(--p)); right: 1.2em; top: 5em; } .pv-note svg { width: 1.4em; } .pv-clock { position: absolute; left: 6em; bottom: 4em; font-size: 1em; left: .5em; bottom: .3em; font-size: 15em; font-weight: 600; line-height: 1; color: rgba(255,255,255,.55); text-shadow: 0 0 .05em #fff; }
.pv-rings i { position: absolute; left: 50%; top: 42%; width: 20em; height: 20em; margin: -10em; border-radius: 50%; border: .4em solid rgba(255,255,255,.7); animation: pv-ring 3s ease-out infinite; } .pv-rings i + i { animation-delay: 1s; } .pv-rings i + i + i { animation-delay: 2s; } @keyframes pv-ring { from { transform: scale(.5); opacity: 0 } 40% { opacity: .9 } to { transform: scale(1.7); opacity: 0 } } .pv-hello { position: absolute; left: 0; right: 0; bottom: 3.4em; text-align: center; font-size: 3.4em; } .pv-rise { position: absolute; inset: 0; animation: pv-in 1.6s ease-out; }
.pv-vol { position: absolute; left: 50%; top: 8em; translate: -50% 0; width: 50em; display: flex; align-items: center; gap: 2em; padding: 1.8em 2.4em; border-radius: min(4em, var(--p)); } .pv-vol svg { width: 4em; } .pv-wave { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 1.6em; } .pv-wave.pv-old { background: none !important; } .pv-wave i { width: 1.8em; height: calc(var(--h) * var(--v) * 5em + 1.8em); border-radius: calc(1em * var(--k)); background: #fff; animation: pv-wave .9s ease-in-out calc(var(--i) * -.13s) infinite alternate; } .pv-wave.pv-old i { background: rgba(255,255,255,.35); } @keyframes pv-wave { to { transform: scaleY(.45) } }
.pv-dark { position: absolute; inset: 0; background: #0e141b; } .pv-find { position: absolute; left: 4em; right: 4em; top: 4em; height: 6em; display: flex; gap: 1.6em; } .pv-find > div { border-radius: min(3em, var(--p)); padding: 1em 2em; font-size: 1em; display: flex; align-items: center; } .pv-find > div:first-child { font-size: 2em; padding: 0 1.2em; } .pv-find > div + div { flex: 1; } .pv-find u { flex: 1; height: .8em; border-radius: calc(1em * var(--k)); background: rgba(255,255,255,.25); } .pv-find u i { display: block; width: 50%; height: 100%; border-radius: calc(1em * var(--k)); background: #fff; } .pv-pick { position: absolute; inset: 13em 4em auto; } .pv .pv-square > * { border-radius: 0; } .pv-picked { box-shadow: 0 0 0 .4em #fff; }
.pv-keys { position: absolute; left: 8em; right: 8em; bottom: 4em; padding: 2em; display: grid; grid-template-columns: repeat(10, 1fr); gap: 1em; } .pv-keys i { font-style: normal; text-align: center; font-size: 2.4em; padding: .45em 0; border-radius: calc(.5em * var(--k)); background: rgba(255,255,255,.12); } .pv-page { position: absolute; left: 6em; right: 6em; bottom: 8em; padding: 2em; display: flex; align-items: center; gap: 3em; } .pv-page small { margin: 0; }
`;
