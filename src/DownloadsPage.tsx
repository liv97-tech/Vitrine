import { Focusable, NavEntryPositionPreferences } from '@decky/ui';
import { ReactNode, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { pagesCss } from './Library';
import { Picture } from './Picture';
import { Item, Now, bytes, downloadNow, enqueue, left, moveUp, pauseAll, resumeAll, takeOff, useDownloads } from './downloads';
import { Other, cancelOther, clearOther, gameOf, useOthers } from './others';
import { useFollow } from './follow';
import { openLibrary, openSteams } from './pages';
import { useSettings } from './settings';
import { artFor, gameById, modalOpen, openPage, play } from './steam';
import { still } from './styles';
import { onBumper, select, toBar } from './tabs';
import { TopBar, topBarCss } from './OneBar';

const UP = 9;

const Follow = createContext<(el: HTMLElement | null) => void>(() => {});

function Button({ icon, label, run, main }: { icon: IconName; label: string; run: () => void; main?: boolean }) {
  const follow = useContext(Follow);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Focusable ref={ref} noFocusRing className="scs-btn" focusClassName="scs-focus" aria-label={label} {...(main ? { 'data-scs-main': '', preferredFocus: true, autoFocus: true } : {})}
      onGamepadFocus={() => follow(ref.current?.closest<HTMLElement>('.scs-dl, .scs-dl-head') ?? null)}
      onActivate={() => { try { run(); } catch (e) { console.error(`[Scarlett Shell] ${label}:`, e); } }} onOKActionDescription={label}>
      <Icon name={icon} />{label}
    </Focusable>
  );
}

function Entry({ appid, name, eyebrow, note, children, big, part }: { appid: number; name?: string; eyebrow?: string; note: ReactNode; children: ReactNode; big?: boolean; part?: number }) {
  const game = useMemo(() => gameById(appid), [appid]);
  const art = useMemo(() => (game ? artFor(game).wide : []), [game]);
  return (
    <Focusable className={`scs-dl${big ? ' scs-big' : ''}`} flow-children="row" navEntryPreferPosition={big ? NavEntryPositionPreferences.PREFERRED_CHILD : NavEntryPositionPreferences.FIRST}
      onOptionsButton={game ? () => openPage(game) : undefined} onOptionsActionDescription={game ? 'Game page' : undefined}>
      <div className="scs-dl-art"><Icon name="gamepad" /><Picture sources={art} /></div>
      <div className="scs-dl-text">
        {eyebrow && <div className="scs-dl-eyebrow">{eyebrow}</div>}
        <div className="scs-dl-name">{game?.name || name || `App ${appid}`}</div>
        <div className="scs-dl-note">{note}</div>
        {part !== undefined && <div className="scs-dl-bar"><div style={{ width: `${Math.max(0, Math.min(1, part)) * 100}%` }} /></div>}
      </div>
      {children}
    </Focusable>
  );
}

function describe(now: Now): string {
  const percent = `${Math.floor(Math.max(0, Math.min(1, now.part)) * 100)}%`;
  if (now.state === 'Unpacking') return `Unpacking · ${percent}`;
  const size = now.total > 0 ? `${bytes(now.got)} of ${bytes(now.total)}` : '';
  return [now.state || percent, now.state && now.part > 0 ? percent : '', now.state ? '' : `${bytes(now.speed)}/s`, size, now.state ? '' : left(now.left)].filter(Boolean).join(' · ');
}

const PHASES: Record<string, string> = { preparing: 'Preparing', extracting: 'Unpacking', installing: 'Installing', verifying: 'Checking files', finalizing: 'Finishing', manual: "Continues in the store's own app" };
function describeOther(o: Other): string {
  if (o.state === 'queued') return `Queued · ${o.storeName}`;
  const phase = PHASES[o.phase] ?? '';
  return [phase, `${Math.floor(o.part * 100)}%`, !phase && o.speed > 0 ? `${bytes(o.speed)}/s` : '', o.total > 0 ? `${bytes(o.got)} of ${bytes(o.total)}` : '', phase ? '' : left(o.left)].filter(Boolean).join(' · ');
}

export function DownloadsPage() {
  const { animations } = useSettings();
  const { items, now, paused } = useDownloads();
  const root = useRef<HTMLDivElement>(null);
  const others = useOthers(1000), running = others.filter((o) => o.state === 'running'), queued = others.filter((o) => o.state === 'queued');
  const ended = others.filter((o) => o.state === 'done' || o.state === 'failed').sort((a, b) => b.ended - a.ended).slice(0, 6);
  const [sure, setSure] = useState('');
  const list = useFollow();
  const all = items ?? [];
  const currentId = now?.appid || all.find((i) => i.active && !i.done)?.appid || all.find((i) => !i.done && i.at === 0)?.appid || 0;
  const rest = all.filter((i) => i.appid !== currentId);
  const next = rest.filter((i) => !i.done && i.at >= 0).sort((a, b) => a.at - b.at);
  const waiting = rest.filter((i) => !i.done && i.at < 0);
  const finished = rest.filter((i) => i.done).sort((a, b) => b.doneAt - a.doneAt).slice(0, 10);
  const item = all.find((i) => i.appid === currentId);
  const held = paused || !!now?.paused;
  const open = next.length + waiting.length + (currentId ? 1 : 0) + running.length + queued.length, steams = next.length + waiting.length + (currentId ? 1 : 0);

  // A finished download takes its buttons with it, and the selection would be nowhere.
  const shape = `${currentId} ${next.map((i) => i.appid)} ${waiting.map((i) => i.appid)} ${finished.length} ${items === null} ${others.map((o) => o.id + o.state)}`;
  useEffect(() => {
    const t = setTimeout(() => { const el = root.current; if (el && !modalOpen() && !el.querySelector('.scs-focus')) select(el.querySelector('[data-scs-main]') ?? el.querySelector('.scs-btn')); }, 80);
    return () => clearTimeout(t);
  }, [shape]);

  const size = (i: Item) => (i.error ? i.error : i.total > 0 ? `${i.got > 0 ? `${bytes(i.got)} of ` : ''}${bytes(i.total)}` : '');
  return (
    <Follow.Provider value={list.follow}>
    <Focusable ref={root} className={`scs-home scs-lib scs-dls${still(animations)}`} flow-children="column" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD} onButtonDown={onBumper as any}>
      <style>{topBarCss + pagesCss + downloadsCss}</style>
      <TopBar here="Downloads" />
      <div className="scs-dl-page">
        <div className="scs-view" ref={list.view} onWheel={list.onWheel}>
          <Focusable ref={list.inner} className="scs-inner" flow-children="column" navEntryPreferPosition={NavEntryPositionPreferences.PREFERRED_CHILD}>
            <Focusable className="scs-dl-head" flow-children="row" onGamepadDirection={((e: any) => e?.detail?.button === UP && toBar(root.current)) as any}>
              <h1>{open === 1 ? '1 download' : `${open || 'No'} downloads`}</h1>
              {steams > 0 && (held ? <Button icon="play" label="Resume all" run={() => resumeAll(currentId)} /> : <Button icon="pause" label="Pause all" run={pauseAll} />)}
              <Button icon="swap" label="Steam's page" run={() => openSteams('downloads')} />
            </Focusable>
            {currentId > 0 && (
              <Entry key={currentId} appid={currentId} big eyebrow={now?.kind ?? 'Download'} part={now ? now.part : undefined} note={now ? describe(now) : item ? size(item) : ''}>
                {held ? <Button icon="play" label="Resume" main run={() => resumeAll(currentId)} /> : <Button icon="pause" label="Pause" main run={pauseAll} />}
                <Button icon="close" label="Take off list" run={() => takeOff(currentId)} />
              </Entry>
            )}
            {running.map((o) => (
              <Entry key={o.id} appid={o.appid} name={o.title} big={!currentId} eyebrow={`${o.storeName} · ${o.update ? 'Updating' : 'Installing'}`} part={o.part} note={describeOther(o)}>
                {/* Other stores can't be paused, only stopped, so this asks once more. */}
                <Button icon="close" label={sure === o.id ? 'Really stop?' : 'Stop'} main={!currentId} run={() => { if (sure === o.id) { setSure(''); cancelOther(o); } else setSure(o.id); }} />
              </Entry>
            ))}
            {next.length + queued.length > 0 && <h2>Up next</h2>}
            {next.map((i, n) => (
              <Entry key={i.appid} appid={i.appid} note={['Queued', size(i)].filter(Boolean).join(' · ')}>
                <Button icon="download" label="Download now" run={() => downloadNow(i)} />
                {n > 0 && <Button icon="up" label="Move up" run={() => moveUp(i)} />}
                <Button icon="close" label="Take off list" run={() => takeOff(i.appid)} />
              </Entry>
            ))}
            {queued.map((o) => (
              <Entry key={o.id} appid={o.appid} name={o.title} note={describeOther(o)}>
                <Button icon="close" label="Take off list" run={() => cancelOther(o)} />
              </Entry>
            ))}
            {waiting.length > 0 && <h2>Not in the queue</h2>}
            {waiting.map((i) => (
              <Entry key={i.appid} appid={i.appid} note={['Waiting', size(i)].filter(Boolean).join(' · ')}>
                <Button icon="download" label="Download now" run={() => downloadNow(i)} />
                <Button icon="add" label="Add to queue" run={() => enqueue(i)} />
              </Entry>
            ))}
            {finished.length + ended.length > 0 && <h2>Finished</h2>}
            {ended.map((o) => {
              const g = gameOf(o);
              return (
                <Entry key={o.id} appid={o.appid} name={o.title} note={o.state === 'failed' ? `Failed · ${o.storeName}${o.error ? ` · ${o.error.slice(0, 90)}` : ''}` : `Ready to play · ${o.storeName}`}>
                  {g && o.state === 'done' && <Button icon="play" label="Play" run={() => play(g)} />}
                  {g && <Button icon="page" label="Game page" run={() => openPage(g)} />}
                  <Button icon="close" label="Remove" run={() => clearOther(o)} />
                </Entry>
              );
            })}
            {finished.map((i) => {
              const g = gameById(i.appid);
              return (
                <Entry key={i.appid} appid={i.appid} note="Ready to play">
                  {g && <Button icon="play" label="Play" run={() => play(g)} />}
                  {g && <Button icon="page" label="Game page" run={() => openPage(g)} />}
                </Entry>
              );
            })}
            {items !== null && !open && !finished.length && !ended.length && (
              <div className="scs-dl-none"><Icon name="check" /><p>Everything is up to date</p><Button icon="library" label="Open library" main run={openLibrary} /></div>
            )}
          </Focusable>
        </div>
      </div>
    </Focusable>
    </Follow.Provider>
  );
}

const downloadsCss = `
.scs-dl-page { flex: 1; min-height: 0; display: flex; margin: 0 9em; }
.scs-dl-head { display: flex; align-items: center; gap: 1em; margin-bottom: 1.6em; }
.scs-dl-head h1 { flex: 1; margin: 0; font-size: 2.6em; line-height: 1.3; font-weight: 600; }
.scs-dls h2 { margin: 1.6em 0 .7em .2em; font-size: 1.4em; line-height: 1.3; font-weight: 500; color: #A9A9A9; }
.scs-dl { display: flex; align-items: center; gap: 1em; padding: 1em; margin-bottom: 1em; border-radius: calc(1.8em * var(--scs-k, 1)); transition: background-color .12s; }
.scs-dl:has(.scs-focus) { background: rgba(255,255,255,.08); }
.scs-dl-art { position: relative; flex: none; width: 14em; aspect-ratio: 460 / 215; border-radius: calc(.7em * var(--scs-k, 1)); overflow: hidden; background: rgba(255,255,255,.07); display: grid; place-items: center; }
.scs-dl-art svg { width: 3em; height: 3em; opacity: .3; } .scs-dl-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .2s; } .scs-dl-art img.scs-ready { opacity: 1; }
.scs-dl-text { flex: 1; min-width: 0; margin: 0 .8em; }
.scs-dl-name { font-size: 1.8em; line-height: 1.3; font-weight: 600; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.scs-dl-eyebrow { font-size: 1.3em; color: #A9A9A9; } .scs-dl-note { font-size: 1.35em; margin-top: .3em; color: #C5C5C5; font-variant-numeric: tabular-nums; }
.scs-dl.scs-big { padding: 1.4em; gap: 1.2em; } .scs-big .scs-dl-art { width: 34em; } .scs-big .scs-dl-name { font-size: 2.6em; }
.scs-dl-bar { height: .5em; margin-top: 1.6em; border-radius: 1em; background: rgba(255,255,255,.15); overflow: hidden; } .scs-dl-bar div { height: 100%; border-radius: inherit; background: var(--scs-accent); transition: width .5s linear; }
.scs-btn { flex: none; display: flex; align-items: center; gap: .6em; height: 2.8em; padding: 0 1.2em; border-radius: min(2em, var(--scs-pill-r, 99px)); font-size: 1.4em; font-weight: 500; white-space: nowrap; cursor: pointer; background: rgba(255,255,255,.1); transition: background-color .12s, color .12s; }
.scs-btn svg { width: 1.4em; height: 1.4em; } .scs-btn.scs-focus { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); }
.scs-dl-none { display: grid; justify-items: center; gap: 1.4em; margin-top: 17em; } .scs-dl-none > svg { width: 6em; height: 6em; opacity: .5; } .scs-dl-none p { margin: 0; font-size: 1.9em; color: #C5C5C5; }
`;
