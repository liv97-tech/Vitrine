import { CURVE, MOVE } from './motion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Picture } from './Picture';
import { report } from './report';
import { getSettings } from './settings';
import { Game, artFor, gameById, isShortcut, runningIds } from './steam';
import { still } from './styles';
import { lift } from './topLayer';

/*
 * After a game with Steam Cloud has closed: whether its save has reached the cloud, so that you know when the PC can be turned off.
 * Said only when Steam itself says so. It takes no button presses and goes by itself.
 */
const SAVED = 3, BUSY = [4, 6, 7], WRONG = [5, 8, 9, 10]; // Steam's numbers: checking, uploading, downloading; out of step, failed, conflict, waiting elsewhere
type Told = { game: Game; what: 'busy' | 'saved' | 'wrong' };
const WORDS: Record<Told['what'], [IconName, string]> = {
  busy: ['cloud', 'Saving to the cloud…'], saved: ['check', 'Saved to the cloud, safe to turn off'], wrong: ['cloud', 'Not in the cloud yet. Its page tells more'],
};
const STILL = 5000, LONGEST = 180_000;

/** Follows one game's save from the moment it closed. `tell(null)` ends it. */
function followSave(game: Game, tell: (t: Told | null) => void): () => void {
  const apps = (window as any).SteamClient?.Apps, began = Date.now();
  let sub: any, status = 0, on = false, changed = began, busy = false, over = false, said = '', bye = 0;
  const say = (what: Told['what']) => { if (said !== what) { said = what; tell({ game, what }); } };
  const stop = () => { over = true; clearInterval(timer); clearTimeout(bye); try { sub?.unregister?.(); } catch { /* already gone */ } };
  const end = (ms: number) => { clearInterval(timer); bye = window.setTimeout(() => { if (!over) { tell(null); stop(); } }, ms); };
  const timer = window.setInterval(() => {
    if (runningIds().length) { if (runningIds()[0] !== game.appid || Date.now() - began > 8000) { tell(null); stop(); } return; } // playing again
    if (Date.now() - began > LONGEST) { tell(null); return stop(); }
    if (!on || !status) return;
    if (BUSY.includes(status)) { busy = true; if (Date.now() - began > 1500) say('busy'); return; }
    // Steam may need a moment after the game to notice that there is something to save.
    if (Date.now() - changed < (busy ? 600 : STILL)) return;
    if (status === SAVED) { say('saved'); end(6000); } else if (WRONG.includes(status)) { say('wrong'); end(9000); } else { tell(null); stop(); }
  }, 300);
  try {
    sub = apps.RegisterForAppDetails(game.appid, (d: any) => {
      on = !!d?.bCloudAvailable && !!d?.bCloudEnabledForAccount && !!d?.bCloudEnabledForApp;
      const s = Number(d?.eCloudStatus) || 0;
      if (s !== status) { status = s; changed = Math.max(Date.now(), began); report('Cloud', `${game.name}: ${s}`); }
    });
  } catch (e) { report('Cloud', String(e)); stop(); }
  return stop;
}

export function SavedNote() {
  const box = useRef<HTMLDivElement>(null);
  const [told, setTold] = useState<Told | null>(null);
  useEffect(() => {
    let stop = () => {}, handle: any;
    try {
      handle = (window as any).SteamClient.GameSessions.RegisterForAppLifetimeNotifications((n: any) => {
        stop(); setTold(null);
        const game = n?.bRunning || !getSettings().cloudNote ? null : gameById(Number(n?.unAppID) >>> 0);
        if (game && !isShortcut(game)) stop = followSave(game, setTold);
      });
    } catch (e) { report('Cloud', String(e)); }
    return () => { stop(); try { handle?.unregister?.(); } catch { /* already gone */ } };
  }, []);
  useLayoutEffect(() => { if (box.current) lift(box.current); }, [!told]);
  if (!told) return null;
  const [icon, words] = WORDS[told.what];
  return (
    <div ref={box} className={`scs-saved${still(getSettings().animations)}`} role="status">
      <style>{savedCss}</style>
      <div className="scs-saved-card">
        <div className="scs-saved-art"><Picture sources={artFor(told.game).wide} /></div>
        <div><b>{told.game.name}</b><span><Icon name={icon} />{words}</span></div>
      </div>
    </div>
  );
}

const savedCss = `
.scs-saved { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: #fff; pointer-events: none; overflow: hidden; font-size: calc(min(100vw / 1280, 100vh / 720) * 10); }
.scs-saved-card { position: absolute; left: 50%; top: 7.9em; translate: -50% 0; display: flex; align-items: center; gap: 1.4em; box-sizing: border-box; max-width: 56em; padding: 1.1em 2.4em 1.1em 1.1em; border-radius: var(--scs-corner, 2.4em); white-space: nowrap;
  background: var(--scs-sheen,) var(--scs-menu); backdrop-filter: var(--scs-blur); box-shadow: var(--scs-rim), 0 .8em 3em rgba(0,0,0,.3); animation: scs-saved-in ${MOVE} ${CURVE}; }
@keyframes scs-saved-in { from { opacity: 0; transform: translateY(-2em); } }
.scs-saved-art { flex: none; width: 10.6em; height: 5.8em; border-radius: calc(1.4em * var(--scs-k, 1)); overflow: hidden; background: rgba(255,255,255,.1); } .scs-saved-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.scs-saved b { display: block; font-size: 1.6em; line-height: 1.3; font-weight: 600; overflow: hidden; text-overflow: ellipsis; } .scs-saved span { display: flex; align-items: center; gap: .5em; margin-top: .25em; font-size: 1.35em; line-height: 1.3; opacity: .88; } .scs-saved span svg { flex: none; width: 1.4em; height: 1.4em; }
`;
