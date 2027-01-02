import { CURVE, FADE } from './motion';
import { Focusable, ModalRoot, Navigation, NavEntryPositionPreferences, showModal } from '@decky/ui';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { classesOf } from './classes';
import { Picture } from './Picture';
import { report } from './report';
import { past } from './OneBar';
import { iconFor } from './rowIcons';
import { getSettings } from './settings';
import { left as timeLeft, useDownloads } from './downloads';
import { artFor, gameById, runningIds } from './steam';
import { LEAVE_MS, panelCss, still } from './styles';
import { around } from './tabs';
import { lift, undim } from './topLayer';

/** The menus of the bar on Home. They unfold from the button that opened them and fold back into it. */
export interface Row { icon: IconName; label: string; run: () => void; /** Asked first while a game is running. */ risky?: boolean; key?: string; /** Said at the end of the row. */ note?: string; /** The menu stays open. */ stay?: boolean }
interface Anchor { x: number; bottom: number; width: number }
/** `centre` hangs the menu right below its button; `head` shows a game at the top of it. */
interface DropLook { centre?: boolean; head?: { art: string[]; plain: string[]; title: string; note: string }; /** The rows as they are now, asked for while the menu is open. */ live?: () => Row[]; watch?: () => () => void; wide?: number; /** The current download at the top of it. */ loading?: boolean; /** A line or two above the rows, as they are now. */ top?: () => { title: string; note: string } }

const system = () => (window as any).SteamClient?.System ?? {};

const POWER: [IconName, string, string, boolean?][] = [
  ['moon', 'Sleep', 'SuspendPC'], ['power', 'Shut down', 'ShutdownPC', true], ['restart', 'Restart', 'RestartPC', true],
];
/**
 * Steam versions differ in how they are asked for the desktop. Where the direct call is missing, the entry in Steam's own Power menu
 * is opened and pressed instead; if it can't be found there, that menu simply stays open to choose from.
 */
function toDesktop(button: HTMLElement) {
  const at = system();
  const names = new Set<string>(['SwitchToDesktop']);
  for (let o = at; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) Object.getOwnPropertyNames(o).forEach((n) => { if (/^switchto\w*desktop$/i.test(n)) names.add(n); });
  const call = [...names].find((n) => typeof at[n] === 'function');
  report('Desktop', call ?? "through Steam's Power menu");
  if (call) return void at[call]();
  if (!Navigation.OpenPowerMenu) return past(() => Navigation.OpenMainMenu());
  const doc = button.ownerDocument;
  (Navigation.OpenPowerMenu as any)(button, () => {});
  const item = classesOf('contextMenu')?.('contextMenuItem') ?? '[role="menuitem"]';
  let tries = 30;
  const look = () => {
    const row = Array.from(doc.querySelectorAll<HTMLElement>(item)).find((x) => iconFor(x.textContent ?? '') === 'desktop');
    if (row) row.click();
    else if (--tries) setTimeout(look, 50);
  };
  setTimeout(look, 50);
}
export const powerRows = (button: HTMLElement): Row[] => [
  ...POWER.filter(([, , call]) => typeof system()[call] === 'function').map(([icon, label, call, risky]) => ({ icon, label, risky, run: () => system()[call]() })),
  { icon: 'desktop', label: 'Switch to Desktop', risky: true, run: () => toDesktop(button) },
];

/** What is being downloaded right now, and how far it is. Keeps the last one when it is done. */
function Loading() {
  const { now } = useDownloads();
  const last = useRef(now);
  if (now) last.current = now;
  const it = last.current, game = it ? gameById(it.appid) : null;
  if (!it) return null;
  const part = now ? Math.max(0, Math.min(1, it.part)) : 1;
  return (
    <div className="scs-drop-load">
      <div className="scs-drop-load-art">{game && <Picture key={game.appid} sources={artFor(game).tall} />}</div>
      <div><b>{game?.name ?? 'Download'}</b><span>{now ? [`${Math.floor(part * 100)}%`, it.state || timeLeft(it.left)].filter(Boolean).join(' · ') : 'Done'}</span><i><i style={{ width: `${part * 100}%` }} /></i></div>
    </div>
  );
}

function Drop({ rows: first, at, from, look = {}, closeModal }: { rows: Row[]; at: Anchor; from: HTMLElement; look?: DropLook; closeModal?: () => void }) {
  const [asking, ask] = useState<Row | null>(null);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const [rows, setRows] = useState(first);
  useEffect(() => {
    if (!look.live) return;
    const stop = look.watch?.();
    const t = setInterval(() => setRows(look.live!()), 500);
    return () => { clearInterval(t); stop?.(); };
  }, []);
  const layer = useRef<HTMLDivElement>(null);
  const { animations } = getSettings();
  useLayoutEffect(() => { if (!layer.current) return; lift(layer.current); return undim(layer.current); }, []);
  // The button stays lit for as long as its menu is there.
  useLayoutEffect(() => { from.setAttribute('data-open', ''); return () => from.removeAttribute('data-open'); }, []);

  const leave = (after?: () => void) => {
    if (left.current) return;
    left.current = true;
    const done = () => { closeModal?.(); try { after?.(); } catch (e) { console.error('[Scarlett Shell]', e); } };
    if (!animations) return done();
    setLeaving(true);
    setTimeout(done, LEAVE_MS);
  };
  const back = () => (asking ? ask(null) : leave());
  const shown: Row[] = asking
    ? [{ icon: 'back', label: 'Keep playing', run: () => ask(null) }, { ...asking, risky: false }]
    : rows;
  const pick = (r: Row) => () => {
    if (r.risky && runningIds().length) ask(r);
    else if (asking && r.icon === 'back') ask(null);
    else if (r.stay) { try { r.run(); } catch (e) { console.error('[Scarlett Shell]', e); } if (look.live) setRows(look.live()); }
    else leave(r.run);
  };
  const [worded, setWorded] = useState(false);
  // An entry of the bar can come or go while the menu is open, such as Steam's bell: the menu stays below its button.
  const [x, setX] = useState(at.x);
  useEffect(() => {
    const dock = from.parentElement, win = from.ownerDocument.defaultView as any;
    if (!look.centre || !dock || !win?.ResizeObserver) return;
    const see = new win.ResizeObserver(() => { const b = from.getBoundingClientRect(); if (from.isConnected && b.width) setX(b.left + b.width / 2); });
    see.observe(dock);
    return () => see.disconnect();
  }, []);
  const right = at.x > at.width / 2;
  const wide = look.wide ?? (look.head ? 34 : 24);
  const place = look.centre
    ? { left: `clamp(2.4em, calc(${x}px - ${wide / 2}em), calc(100vw - ${wide + 2.4}em))`, right: 'auto', width: `${wide}em`, transformOrigin: '50% 0' }
    : { ...(right ? { right: '2.4em', left: 'auto' } : { left: '2.4em', right: 'auto' }), transformOrigin: right ? 'calc(100% - var(--to)) 0' : 'var(--to) 0' };
  return (
    <ModalRoot className="scs-modal" modalClassName="scs-modal" bHideCloseIcon closeModal={() => leave()}>
      <style>{panelCss + dropCss}</style>
      <div ref={layer} className="scs-layer">
        <div className={`scs-scrim scs-light${leaving ? ' scs-leaving' : ''}${still(animations)}`} onClick={() => leave()} />
        <Focusable className={`scs-panel scs-drop${look.head && !asking ? ' scs-pause' : ''}${leaving ? ' scs-leaving' : ''}${still(animations)}`} flow-children="column"
          style={{ top: `calc(${at.bottom}px + ${look.centre ? 1.8 : 1}em)`, '--to': `calc(${right ? at.width - at.x : at.x}px - 2.4em)`, ...place } as any}
          navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}
          onCancelButton={back} onCancelActionDescription={asking ? 'Back' : 'Close'}>
          {look.loading && !asking && <Loading />}
          {look.head && !asking && (
            <div className={`scs-drop-game${worded ? ' scs-worded' : ''}`}>
              {worded ? <Picture key="plain" sources={look.head.plain} /> : <Picture key="logo" sources={look.head.art} onNone={() => setWorded(true)} />}
              <div><b>{look.head.title}</b><span>{look.head.note}</span></div>
            </div>
          )}
          {look.top && !asking && (() => { const t = look.top!(); return <div className="scs-panel-head scs-mid"><div className="scs-panel-title">{t.title}</div>{t.note && <div className="scs-note">{t.note}</div>}</div>; })()}
          {asking && (
            <div className="scs-panel-head">
              <div className="scs-panel-title">A game is running</div>
              <div className="scs-note">Unsaved progress will be lost.</div>
            </div>
          )}
          {shown.map((r, i) => (
            <Focusable key={`${asking ? 'ask' : 'row'} ${r.key ?? r.label}`} noFocusRing className="scs-prow" focusClassName="scs-focus" style={{ animationDelay: `${40 + i * 25}ms` }}
              autoFocus={i === 0} preferredFocus={i === 0} onGamepadDirection={around as any} onActivate={pick(r)} onOKActionDescription="Select">
              <span className="scs-picon"><Icon name={r.icon} /></span>
              <span className="scs-ptext"><span className="scs-plabel">{r.label}</span></span>
              {r.note && <span className="scs-pnote">{r.note}</span>}
            </Focusable>
          ))}
        </Focusable>
      </div>
    </ModalRoot>
  );
}

export function openDrop(button: HTMLElement, rows: Row[], look?: DropLook) {
  const box = button.getBoundingClientRect(), win = button.ownerDocument.defaultView!;
  // The bar may still be on its way in: the menu belongs below the place where it will stand.
  const dock = button.closest('.scs-dock'), away = dock ? /^matrix\((?:[^,]+,){5}\s*(-?[\d.]+)/.exec(win.getComputedStyle(dock).transform) : null;
  showModal(<Drop rows={rows} from={button} look={look} at={{ x: box.left + box.width / 2, bottom: box.bottom - (away ? parseFloat(away[1]) : 0), width: win.innerWidth }} />);
}

export const dropCss = `
.scs-panel.scs-drop { bottom: auto; margin: 0; width: 28em; padding: 1.2em; max-height: calc(100vh - 10em);
  animation: scs-drop ${FADE} ${CURVE}; }
@keyframes scs-drop { from { opacity: 0; transform: translateY(-3em) scale(.12, .04); border-radius: 4em; } 45% { opacity: 1; } }
.scs-panel.scs-drop.scs-leaving { animation: none; opacity: 0; transform: translateY(-3em) scale(.12, .04); transition: transform ${LEAVE_MS}ms cubic-bezier(.3, 0, .8, .6), opacity ${LEAVE_MS}ms ease-out; }
.scs-drop-game { position: relative; height: 15.8em; margin: -1.2em -1.2em 1em; border-radius: var(--scs-corner, 1.6em) var(--scs-corner, 1.6em) 0 0; overflow: hidden; background: rgba(255,255,255,.08); }
.scs-drop-game img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .14s ease-out; } .scs-drop-game img.scs-ready { opacity: 1; }
.scs-drop-game::after { content: ""; position: absolute; inset: 20% 0 0; background: linear-gradient(transparent, rgba(0,0,0,.55) 55%, rgba(0,0,0,.85)); }
.scs-drop-game:not(.scs-worded) > div, .scs-drop-game:not(.scs-worded)::after { display: none; }
.scs-drop-game div { position: absolute; z-index: 1; left: 1.8em; right: 1.8em; bottom: 1.2em; } .scs-drop-game b { display: block; font-size: 2em; line-height: 1.25; font-weight: 700; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .scs-drop-game span { font-size: 1.3em; opacity: .85; }
.scs-drop-load { display: flex; align-items: center; gap: 1.6em; padding: .4em .4em 1.4em; } .scs-drop-load > div:last-child { flex: 1; min-width: 0; padding-right: .8em; }
.scs-drop-load-art { flex: none; width: 6.4em; height: 9.6em; border-radius: calc(1.2em * var(--scs-k, 1)); overflow: hidden; background: rgba(255,255,255,.1); } .scs-drop-load-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.scs-drop-load b { display: block; font-size: 1.7em; line-height: 1.3; font-weight: 600; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .scs-drop-load span { display: block; margin: .3em 0 .9em; font-size: 1.35em; opacity: .75; font-variant-numeric: tabular-nums; }
.scs-drop-load i { display: block; height: .7em; border-radius: 1em; background: rgba(255,255,255,.2); overflow: hidden; } .scs-drop-load i > i { height: 100%; background: #fff; transition: width .4s linear; }
.scs-drop .scs-prow { animation: scs-row-in .14s ease-out backwards; min-height: 4.6em; }
.scs-panel.scs-drop.scs-pause { background: var(--scs-sheen,) var(--scs-pause); backdrop-filter: var(--scs-pause-blur); }
.scs-pnote { margin-left: auto; padding-left: 1em; flex: none; max-width: 12em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.3em; opacity: .65; } .scs-drop .scs-plabel { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.scs-drop .scs-panel-head { margin: 1.2em 1.6em; } .scs-drop .scs-panel-head.scs-mid { text-align: center; }
@keyframes scs-row-in { from { opacity: 0; transform: translateY(-.8em) } }
`;
