import { CURVE, FADE, MOVE } from './motion';
import { Focusable } from '@decky/ui';
import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { barClearCss } from './barClear';
import { Card, Feats, News, featsOf, hubOf, lately, newsOf, onLeaveHub, openCard, setHub, shotsOf } from './hubData';
import { Icon } from './Icon';
import { openOptions } from './Options';
import { Picture } from './Picture';
import { Title } from './Title';
import { useSettings } from './settings';
import { Game, ago, artFor, notHere, play, usePoll } from './steam';
import { select } from './tabs';

const UP = 9, DOWN = 10, LEFT = 11, RIGHT = 12;
const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** undefined while it is being asked for, null when there is nothing. */
function useAnswer<T>(game: Game, ask: (g: Game) => Promise<T | null>): T | null | undefined {
  const [now, setNow] = useState<{ id: number; x: T | null } | null>(null);
  useEffect(() => { let gone = false; ask(game).then((x) => { if (!gone) setNow({ id: game.appid, x }); }); return () => { gone = true; }; }, [game.appid]);
  return now?.id === game.appid ? now.x : undefined;
}

function Played({ game }: { game: Game }) {
  const m = game.minutes, two = lately(game), h = (x: number) => (x < 60 ? `${x} min` : `${Math.round(x / 60)} h`);
  return <>
    <div className="scs-hub-t">Time played</div>
    <div className="scs-hub-big">{m < 60 ? m : Math.round(m / 60)}</div>
    <div className="scs-hub-unit">{m < 60 ? (m === 1 ? 'minute' : 'minutes') : Math.round(m / 60) === 1 ? 'hour' : 'hours'}</div>
    {two > 0 && <div className="scs-hub-sub scs-hub-low">{h(two)} in the last two weeks</div>}
  </>;
}

const ROUND = 2 * Math.PI * 52;
function Achievements({ x }: { x: Feats }) {
  return <>
    <div className="scs-hub-t">Achievements</div>
    <div className="scs-hub-feats">
      <svg viewBox="0 0 118 118" fill="none" strokeWidth="11"><circle cx="59" cy="59" r="52" stroke="rgba(255,255,255,.18)" />
        {x.done > 0 && <circle cx="59" cy="59" r="52" stroke="#fff" strokeLinecap="round" strokeDasharray={`${(ROUND * x.done) / x.total} 400`} transform="rotate(-90 59 59)" />}</svg>
      <div><b>{x.done}</b> <span className="scs-hub-sub">of {x.total}</span><div className="scs-hub-sub scs-hub-next">{x.done === x.total ? 'All of them' : x.next && `Next: ${x.next}`}</div></div>
    </div>
    <div className="scs-hub-icons">{x.some.map((f) => <img key={f.name + f.image} className={f.done ? '' : 'scs-hub-open'} src={f.image} alt="" draggable={false} />)}</div>
  </>;
}

const Shots = ({ x }: { x: string[] }) => <>
  <div className={`scs-hub-shots scs-hub-n${x.length}`}>{x.map((src) => <div key={src}><Picture sources={[src]} /></div>)}</div>
  <span className="scs-hub-tag">Screenshots</span>
</>;

const Latest = ({ x, game }: { x: News; game: Game }) => <>
  <div className="scs-hub-pic"><Picture sources={[x.image, ...artFor(game).wide].filter(Boolean)} /></div>
  <div className="scs-hub-head">{x.title}</div>
  <div className="scs-hub-sub scs-hub-when">News{x.at ? ` · ${ago(x.at).replace(/^Played /, '')}` : ''}</div>
</>;

/** The page below a game on Home: Play, and what there is to know about the game. The artwork behind it is Home's own. */
export function Hub({ game, running, logos, above, leaving, onClose }: { game: Game; running: boolean; logos: boolean; above: boolean; leaving: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null), left = useRef(false);
  left.current = leaving;
  const time = usePoll(clock, 2000);
  const feats = useAnswer(game, featsOf), shots = useAnswer(game, shotsOf), news = useAnswer(game, newsOf);
  const last = useRef<Card | null>(hubOf()?.id === game.appid ? hubOf()!.card : null);

  const part = (q: string) => ref.current?.querySelector(q);
  const toPlay = () => select(part('.scs-hub-play'));
  const toCards = () => select((last.current && part(`[data-card="${last.current}"]`)) || part('[data-card]'));
  useEffect(() => {
    onLeaveHub(onClose);
    // Steam knows the new buttons a moment after they are drawn. Coming back from a card's page leads to that card.
    const back = last.current, first = () => { if (ref.current?.isConnected && !left.current && !part('.scs-focus')) (back && toCards()) || toPlay(); };
    const t = [0, 80, 260].map((ms) => setTimeout(first, ms));
    return () => { t.forEach(clearTimeout); onLeaveHub(null); };
  }, []);
  // A card that turns out to have nothing in it takes the selection with it.
  useEffect(() => { const t = setTimeout(() => { if (ref.current && !left.current && !part('.scs-focus') && !ref.current.ownerDocument.querySelector('.scs-layer')) toCards() || toPlay(); }, 60); return () => clearTimeout(t); }, [feats === null, shots === null, news === null]);

  // All four directions end here, so that nothing of Home behind this page is ever selected.
  const direction = (e: any): boolean => {
    const b = e?.detail?.button, low = !!(e?.target as Element | null)?.closest?.('.scs-hub-cards');
    if (b === UP) { if (low) toPlay(); else onClose(); return true; }
    if (b === DOWN) { if (!low) toCards(); return true; }
    return b === LEFT || b === RIGHT;
  };
  const card = (name: Card, x: unknown, draw: () => ReactNode, i: number) => x !== null && (
    <Focusable key={name} noFocusRing data-card={name} className={`scs-hub-card scs-hub-${name}${x === undefined ? ' scs-hub-wait' : ''}`} focusClassName="scs-focus" style={{ '--i': i } as CSSProperties}
      onGamepadFocus={() => { last.current = name; }} onOKActionDescription="Open"
      onActivate={() => { if (x === undefined) return; setHub({ id: game.appid, card: name }); openCard(game, name, news); }}>{x !== undefined && draw()}</Focusable>
  );
  const { barClear } = useSettings();
  const start = () => { play(game); if (!notHere(game)) setTimeout(onClose, 600); };
  return (
    <Focusable ref={ref} className={`scs-hub${leaving ? ' scs-hub-going' : ''}`} flow-children="column" onGamepadDirection={direction as any} onCancelButton={onClose} onCancelActionDescription={above ? 'Back' : 'Home'}>
      <style>{barClearCss(barClear, '.scs-hub')}</style>
      {!above && <>
        <div className="scs-one-time">{time}</div>
        <div className="scs-hub-up" onClick={onClose}><Icon name="up" />Home</div>
        <div className="scs-hub-title"><Title key={game.appid} game={game} logos={logos} /></div>
      </>}
      <Focusable className="scs-hub-acts" flow-children="row">
        <Focusable noFocusRing className="scs-hub-play" focusClassName="scs-focus" onActivate={start} onOKActionDescription={running ? 'Resume' : notHere(game) ? 'Install' : 'Play'}>
          <Icon name={notHere(game) ? 'download' : 'play'} />{running ? 'Resume' : notHere(game) ? 'Install' : 'Play'}</Focusable>
        <Focusable noFocusRing className="scs-hub-more" focusClassName="scs-focus" onActivate={() => openOptions(game, running)} onOKActionDescription="Options"><i /><i /><i /></Focusable>
      </Focusable>
      <Focusable className="scs-hub-cards" flow-children="row">
        {card('time', game.minutes > 0 ? game : null, () => <Played game={game} />, 0)}
        {card('feats', feats, () => <Achievements x={feats!} />, 1)}
        {card('shots', shots, () => <Shots x={shots!} />, 2)}
        {card('news', news, () => <Latest x={news!} game={game} />, 3)}
      </Focusable>
    </Focusable>
  );
}

const SLIDE = CURVE;
/** How long it takes to fade away below the games. */
export const LEAVES = 220;
const SOFT = '.42s cubic-bezier(.22, 1, .36, 1)';
export const hubCss = `
/* Home's own rows stay where they are, out of sight, so that they are there again at once. */
.scs-home.scs-hubbed:not(.scs-above) > :is(.scs-info, .scs-label, .scs-row) { opacity: 0; transform: translateY(-6em); visibility: hidden; pointer-events: none; transition: opacity .16s ease-in, transform .22s ease-in, visibility 0s .22s; }
.scs-hub { position: absolute; inset: 0; z-index: 2; }
/* With the games above, they stay: only the logo makes room, and the other covers step back. */
.scs-above > .scs-info { transition: opacity .16s ease-out, transform .22s ${SLIDE}; }
.scs-above.scs-hubbed > .scs-info { opacity: 0; transform: translateY(-6em); pointer-events: none; transition: opacity .12s ease-in, transform .22s ease-in; }
.scs-above .scs-tile > :is(.scs-art, .scs-halo-box, .scs-badge) { transition: opacity .2s ease-out; } .scs-above.scs-hubbed .scs-tile:not(.scs-sel) > :is(.scs-art, .scs-halo-box, .scs-badge) { opacity: .55; }
.scs-above.scs-hubbed .scs-track .scs-ring { opacity: .45; } .scs-above.scs-hubbed .scs-does { visibility: hidden; }
.scs-above .scs-hub-acts { animation: scs-hub-soft ${SOFT} both; } .scs-above .scs-hub-card { animation: scs-hub-soft ${SOFT} calc(.05s + var(--i) * .045s) both; }
.scs-above .scs-hub-going :is(.scs-hub-acts, .scs-hub-card) { animation: scs-hub-away ${LEAVES}ms ease-in both; } .scs-above .scs-hub-going::before { animation: scs-hub-away ${LEAVES}ms ease-in both; }
.scs-above > .scs-hub.scs-hub-going, .scs-above > .scs-hub.scs-hub-going > * { pointer-events: none; }
@keyframes scs-hub-away { to { opacity: 0; transform: translateY(3em); } }
@keyframes scs-hub-soft { from { opacity: 0; transform: translateY(6em); } }
.scs-above > .scs-hub { pointer-events: none; } .scs-above > .scs-hub:not(.scs-hub-going) > * { pointer-events: auto; }
.scs-hub::before { content: ""; position: absolute; inset: 0; background: linear-gradient(rgb(var(--scs-bg, 10 10 10) / 0) 35%, rgb(var(--scs-bg, 10 10 10) / .55)); animation: scs-in ${FADE} ease-out; pointer-events: none; }
.scs-hub-up { position: absolute; left: 50%; top: 2em; translate: -50% 0; display: flex; align-items: center; gap: .5em; height: 2.5em; padding: 0 1.2em 0 .9em; border-radius: min(2em, var(--scs-pill-r, 99px)); font-size: 1.4em; cursor: pointer;
  background: var(--scs-sheen,) var(--scs-pill); backdrop-filter: var(--scs-pill-blur); box-shadow: var(--scs-pill-rim); animation: scs-in ${FADE} ease-out; } .scs-hub-up svg { width: 1.3em; height: 1.3em; }
.scs-hub-title { position: absolute; left: 6.4em; bottom: 44em; height: 15em; display: flex; align-items: flex-end; animation: scs-hub-rise ${MOVE} ${SLIDE} both; }
.scs-hub-title .scs-logo { max-width: 32em; max-height: 15em; }
.scs-hub-acts { position: absolute; left: 6.4em; bottom: 36.2em; display: flex; align-items: center; gap: 1.2em; animation: scs-hub-rise ${MOVE} ${SLIDE} .03s both; }
.scs-hub-play { display: flex; align-items: center; gap: .7em; height: 2.7em; padding: 0 1.9em 0 1.5em; border-radius: min(2em, var(--scs-pill-r, 99px)); font-size: 1.85em; font-weight: 600; cursor: pointer; } .scs-hub-play svg { width: 1.2em; height: 1.2em; }
.scs-hub-more { width: 5em; height: 5em; border-radius: 50%; display: flex; align-items: center; justify-content: center; gap: .42em; cursor: pointer; } .scs-hub-more i { width: .5em; height: .5em; border-radius: 50%; background: currentColor; }
.scs-hub-play, .scs-hub-more { color: #fff; background: var(--scs-pill-sheen,) rgb(14 18 30 / .5); backdrop-filter: var(--scs-lens, blur(18px)); box-shadow: var(--scs-pill-rim); transition: background-color .12s, color .12s; }
.scs-hub-play.scs-focus, .scs-hub-more.scs-focus { background: rgba(255,255,255,.95); color: #15171f; box-shadow: 0 0 3em rgba(255,255,255,.25); }
.scs-hub-cards { position: absolute; left: 6.4em; right: 6.4em; bottom: 9.4em; height: 22.4em; display: flex; gap: 1.6em; }
.scs-hub-card { position: relative; flex: 1 1 0; min-width: 0; box-sizing: border-box; padding: 1.9em; border-radius: var(--scs-corner, 16px); overflow: hidden; cursor: pointer; text-shadow: 0 1px 3px rgba(0,0,0,.35);
  background: var(--scs-sheen,) rgb(var(--scs-page, 28 28 28) / .45); backdrop-filter: blur(22px) saturate(1.3); box-shadow: var(--scs-rim); animation: scs-hub-rise ${MOVE} ${SLIDE} calc(.03s + var(--i) * .02s) both; }
.scs-hub-time { flex: 0 0 19.4em; } .scs-hub-feats { max-width: 46em; } .scs-hub-card.scs-hub-feats { flex-grow: 1.1; } .scs-hub-shots { flex-grow: 1.5; } .scs-hub-card.scs-hub-shots { max-width: 62em; } .scs-hub-news { max-width: 42em; }
.scs-hub-card::after { content: ""; position: absolute; inset: 0; z-index: 3; border-radius: inherit; pointer-events: none; opacity: 0; box-shadow: inset 0 0 0 2px rgba(255,255,255,.95); transition: opacity .12s; } .scs-hub-card.scs-focus::after { opacity: 1; }
.scs-hub-card.scs-focus { background: var(--scs-sheen,) rgba(255,255,255,.2); }
.scs-hub-wait { opacity: .6; }
.scs-hub-t { font-size: 1.5em; color: rgba(255,255,255,.8); } .scs-hub-sub { font-size: 1.35em; color: rgba(255,255,255,.72); }
.scs-hub-big { font-size: 7em; line-height: 1; font-weight: 600; letter-spacing: -.03em; margin-top: .3em; font-variant-numeric: tabular-nums; } .scs-hub-unit { font-size: 1.75em; margin-top: .3em; }
.scs-hub-low { position: absolute; left: 1.4em; right: 1em; bottom: 1.3em; }
.scs-hub-card > .scs-hub-feats { display: flex; align-items: center; gap: 1.8em; margin-top: 1.5em; } .scs-hub-feats > svg { flex: none; width: 7.8em; height: 7.8em; } .scs-hub-feats > div { min-width: 0; } .scs-hub-feats b { font-size: 3em; font-weight: 600; }
.scs-hub-next { margin-top: .2em; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.scs-hub-icons { position: absolute; left: 1.9em; right: 1.9em; bottom: 1.9em; display: flex; gap: .7em; overflow: hidden; } .scs-hub-icons img { flex: 0 1 4.3em; min-width: 0; aspect-ratio: 1; border-radius: calc(.95em * var(--scs-k, 1)); object-fit: cover; } .scs-hub-icons .scs-hub-open { opacity: .4; filter: grayscale(1); }
.scs-hub-card > .scs-hub-shots { position: absolute; inset: 0; display: grid; gap: .4em; } .scs-hub-shots.scs-hub-n2 { grid-template-columns: 1fr 1fr; } .scs-hub-shots.scs-hub-n3 { grid-template: 1fr 1fr / 2fr 1fr; } .scs-hub-n3 > div:first-child { grid-row: 1 / 3; }
.scs-hub-shots > div, .scs-hub-pic { position: relative; overflow: hidden; } .scs-hub-card img { background: none; } .scs-hub-shots img, .scs-hub-pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; } .scs-hub-card img.scs-ready { opacity: 1; animation: scs-in .2s ease-out; }
.scs-hub-tag { position: absolute; left: 1.1em; top: 1em; font-size: 1.35em; padding: .35em .95em; border-radius: min(2em, var(--scs-pill-r, 99px)); background: rgb(14 18 30 / .6); }
.scs-hub-pic { height: 12.3em; margin: -1.9em -1.9em 0; background: rgba(0,0,0,.25); }
.scs-hub-head { font-size: 1.6em; line-height: 1.3; font-weight: 500; margin-top: .75em; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; } .scs-hub-when { position: absolute; left: 1.4em; bottom: 1.1em; }
@keyframes scs-hub-rise { from { opacity: 0; transform: translateY(7em); } }
`;
