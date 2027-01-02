import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HEARD } from './ClockScreen';
import { CALL, COMES, W, H, call, dust, quiet } from './dust';
import { BH, BW, grain, lights } from './frostBack';
import { report } from './report';
import { getSettings, useSettings } from './settings';
import { playWake } from './sounds';
import { Icon } from './Icon';
import { anyMenu, runningIds } from './steam';
import { still } from './styles';
import { lift } from './topLayer';

/*
 * Two ways in. After the PC has slept: your picture in a ring of light and "Welcome back", until a button is pressed, the Steam button too. After Steam's
 * startup video: Home comes up out of the dark the video ends in. Neither shows while a game runs, and nothing covers Steam's lock screen.
 */
const LEAVES = 950, SWALLOW = 450, SLEPT = 12_000, DIM = 180_000;
let ask: (() => void) | null = null;
export const showWelcome = () => ask?.();
let dismiss: (() => void) | null = null, left = 0;
/** Steam wants to open a menu, for the Steam button or "...". While the welcome shows, that press only sends it away. */
export function welcomeAnswers(): boolean {
  if (dismiss) { dismiss(); return true; }
  return Date.now() - left < 1200; // one press can ask more than once, and again when it is let go
}

const steam = () => window as any;
/** Steam asks for the PIN when it wakes: that has to stay in sight. */
export const locked = (): boolean => { try { const s = steam().securitystore?.GetSettings?.(); return !!(s?.bLockOnWake && s?.strPIN); } catch { return false; } };
/** Steam's own setting to play the startup video after sleep as well: then that is what you chose. */
const ownVideo = (): boolean => { try { return !!steam().settingsStore?.m_ClientSettings?.startup_movie_used_for_resume; } catch { return false; } };

interface Me { name: string; face: string }
/** Yourself in Steam's friends list: name and picture as they are now, also when they were changed on another device. */
function persona(): Me {
  try {
    const p = steam().friendStore?.m_FriendsUIFriendStore?.m_self?.m_persona, hash = String(p?.m_strAvatarHash ?? '');
    return { name: String(p?.m_strPlayerName ?? ''), face: /[1-9a-f]/.test(hash) ? String(p?.avatar_url_full ?? '') : '' };
  } catch { return { name: '', face: '' }; }
}
async function whoAmI(doc: Document): Promise<Me> {
  const live = persona();
  if (live.name && live.face) return live;
  // Offline or just started: the list of who signed in here, which only changes when you sign in.
  let name = live.name;
  if (!name) try {
    const list: any[] = await steam().SteamClient.User.GetLoginUsers(), account = steam().App?.m_CurrentUser?.strAccountName;
    // Never the account's name: that is half of how one signs in.
    name = String((list.find((u) => u.accountName === account) ?? (list.length === 1 ? list[0] : null))?.personaName ?? '');
  } catch { /* then without a name */ }
  const src = [...Array.from(doc.querySelectorAll<HTMLImageElement>('img.scs-one-face, #header img')), ...Array.from(doc.images)].map((i) => i.src).find((s) => /\/avatars?\//i.test(s) && !/frame/i.test(s)) ?? '';
  return { name, face: live.face || src.replace(/(?:_medium|_full)?(\.\w+)$/, '_full$1') };
}

function Welcome({ gone, me }: { gone: () => void; me: Me }) {
  const { animations } = useSettings();
  const layer = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null), rings = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false), [failed, setFailed] = useState(''), [now, setNow] = useState(() => new Date()), [dim, setDim] = useState(false), [pane, setPane] = useState('');
  const first = useRef(me.face), rest = useRef(false);
  rest.current = dim;
  const face = me.face && failed === me.face ? me.face.replace('_full', '') : me.face;
  const leave = useRef(() => {});
  leave.current = () => { if (dismiss) left = Date.now(); dismiss = null; setLeaving(true); };
  useEffect(() => { const own = () => leave.current(); dismiss = own; return () => { if (dismiss === own) dismiss = null; }; }, []);
  useEffect(() => {
    const from = Date.now();
    const t = setInterval(() => {
      setNow((was) => { const d = new Date(); return d.getMinutes() === was.getMinutes() ? was : d; });
      if (Date.now() - from > DIM) setDim(true); // easier on the TV
      if (runningIds().length || locked()) leave.current(); // started from elsewhere: not in its way
    }, 1000);
    return () => clearInterval(t);
  }, []);
  useLayoutEffect(() => { if (layer.current) lift(layer.current); }, []);
  useEffect(() => {
    const win = layer.current?.ownerDocument.defaultView, c = canvas.current?.getContext('2d'), b = back.current?.getContext('2d'), o = rings.current?.getContext('2d');
    if (!win || !c || !b || !o) return undefined;
    setPane(grain(win.document));
    // As sharp as the TV is, up to 4K.
    const wide = Math.round(Math.min(2 * W, Math.max(W, win.innerWidth * (win.devicePixelRatio || 1))));
    c.canvas.width = wide; c.canvas.height = Math.round((wide * H) / W);
    o.canvas.width = o.canvas.height = Math.round((wide * CALL) / W);
    const from = win.performance.now(), calm = !animations;
    let frame = 0, closed = false, last = -1, behind = -1;
    const draw = (at: number) => {
      if (closed) return;
      const t = calm ? 12 : Math.max(0, at - from) / 1000;
      if (t - behind > 0.1) { behind = t; lights(b, t); }
      // Every picture while the ring is drawn; then 60 in a second will do, also on a faster TV.
      if (t < 2 || t - last > 0.0145) { last = t; dust(c, t, 0.25, 1.15, 146); call(o, t - COMES - 1.1); }
      // Nobody has come for a while: it stands still once the ring is gone, rather than drawing all night. The clock goes on.
      if (rest.current && quiet(t - COMES - 1.1)) { report('Welcome back', 'stands still'); return; }
      if (!calm) frame = win.requestAnimationFrame(draw);
    };
    draw(from);
    return () => { closed = true; win.cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => { if (!leaving) return undefined; const t = setTimeout(gone, animations ? LEAVES : 0); return () => clearTimeout(t); }, [leaving]);
  useEffect(() => {
    const win = layer.current?.ownerDocument.defaultView as any;
    if (!win) return undefined;
    let pressed = 0;
    // The press that sends it away does nothing else.
    const used = (e: Event) => { const now = Date.now(); if (!pressed) { pressed = now; leave.current(); } if (now - pressed < SWALLOW) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } };
    HEARD.forEach((n) => win.addEventListener(n, used, { capture: true, passive: false }));
    return () => HEARD.forEach((n) => win.removeEventListener(n, used, true));
  }, []);
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div ref={layer} className={`scs-welcome${leaving ? ' scs-leaving' : ''}${dim ? ' scs-dim' : ''}${still(animations)}`} role="status">
      <style>{welcomeCss}</style>
      <canvas ref={back} width={BW} height={BH} />
      <div className="scs-welcome-pane" style={pane ? { backgroundImage: `url(${pane})` } : undefined} />
      <canvas ref={canvas} width={W} height={H} />
      <div className="scs-welcome-words">Welcome back</div>
      {face && <img key={me.face} className={me.face === first.current ? '' : 'scs-new'} src={face} alt="" draggable={false} onError={(e) => { if (/_full/.test(face)) setFailed(me.face); else e.currentTarget.style.visibility = 'hidden'; }} />}
      {me.name && <div className="scs-welcome-name">{me.name}</div>}
      <div className="scs-welcome-time">{time}</div>
      <div className="scs-welcome-go" role="img" aria-label="Press the Steam button"><canvas ref={rings} width={CALL} height={CALL} /><Icon name="steam" /></div>
    </div>
  );
}

/** Home out of the dark, once its picture is there. */
function Rise({ gone }: { gone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  useLayoutEffect(() => { if (ref.current) lift(ref.current); }, []);
  useEffect(() => {
    const doc = ref.current?.ownerDocument, from = Date.now();
    const t = setInterval(() => {
      const home = doc?.querySelector('.scs-home'), art = home?.querySelector<HTMLImageElement>('img.scs-hero, .scs-hero img');
      if (Date.now() - from > 2500 || (home && (!art || (art.complete && art.naturalWidth)))) { clearInterval(t); setUp(true); }
    }, 50);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (!up) return undefined; const t = setTimeout(gone, LEAVES); return () => clearTimeout(t); }, [up]);
  return <div ref={ref} className={`scs-rise${up ? ' scs-leaving' : ''}`}><style>{welcomeCss}</style></div>;
}

/** Steam's startup video, while it plays. */
const startup = (doc: Document) => Array.from(doc.querySelectorAll('video')).find((v) => /startup|\/uioverrides\/movies\/|startupmovies/i.test(v.currentSrc || v.src) && v.getBoundingClientRect().width > 200 && !v.closest('[role="dialog"], [role="radio"], button'));

export function Entrance() {
  const { welcome, homeRise } = useSettings();
  const mark = useRef<HTMLSpanElement>(null);
  const [me, setMe] = useState<Me | null>(null), [rise, setRise] = useState(false);

  // Changed your picture or name meanwhile, also from another device: it follows.
  useEffect(() => {
    const doc = mark.current?.ownerDocument;
    if (!me || !doc) return undefined;
    let off = false;
    const same = () => whoAmI(doc).then((m) => { if (!off) setMe((was) => (was && ((m.face && m.face !== was.face) || (m.name && m.name !== was.name)) ? { name: m.name || was.name, face: m.face || was.face } : was)); }).catch(() => {});
    same();
    const t = setInterval(same, 3000);
    return () => { off = true; clearInterval(t); };
  }, [!me]);

  useEffect(() => {
    const doc = mark.current?.ownerDocument;
    if (!doc) return undefined;
    let known: Me = { name: '', face: '' }, off = false, asleep = false, ahead = Date.now() - performance.now(), shown = 0, timer: ReturnType<typeof setTimeout>;
    const learn = () => whoAmI(doc).then((m) => { known = { name: m.name || known.name, face: m.face || known.face }; if (known.face) new Image().src = known.face; }).catch(() => {});
    const later = setTimeout(learn, 8000);
    const show = (why: string) => { shown = Date.now(); if (!off) { setMe({ ...known }); playWake(); report('Welcome back', why); } };
    let woke = 0;
    /** Slept, and is back. The picture may take a moment longer than Steam does. */
    const wake = (how: string) => { if (welcome && !off && now() - shown > 20_000) { woke = now(); report('Waking', how); } };
    const now = () => Date.now();
    const look = () => {
      const store = steam().SuspendResumeStore;
      // One clock stands still while the PC sleeps and the other doesn't. Just after the start the time may still be put right.
      const jumped = now() - performance.now() - ahead > SLEPT && performance.now() > 90_000;
      ahead = now() - performance.now();
      if (store?.m_bSuspending && !asleep) { asleep = true; learn(); }
      if (!woke && (jumped || (asleep && (store?.m_bShowResumeUI || store?.m_bResuming)))) wake(jumped ? 'by the clock' : 'by its state');
      if (!store?.m_bSuspending) asleep = false;
      if (woke) {
        const never = runningIds().length ? 'a game is running' : locked() ? 'Steam asks for the PIN' : ownVideo() ? "Steam's video instead" : '';
        const hidden = doc.visibilityState !== 'visible';
        if (never || (hidden && now() - woke > 15_000)) { report('Welcome back', never || 'not in sight'); shown = now(); woke = 0; } else if (!hidden) { woke = 0; show('shown'); }
      }
      timer = setTimeout(look, asleep || woke ? 60 : 700);
    };
    // Steam's own word for it, which also holds for a short sleep and right after the start.
    const heard: any[] = [];
    try {
      const from = now(), user = steam().SteamClient.User;
      heard.push(user.RegisterForPrepareForSystemSuspendProgress?.(() => learn()));
      heard.push(user.RegisterForResumeSuspendedGamesProgress?.(() => { if (now() - from > 500) wake("by Steam's signal"); }));
    } catch (e) { report('Waking', String(e)); }
    look();
    ask = () => { learn().then(() => { let n = 0; const t = setInterval(() => { if (!anyMenu() || ++n > 40) { clearInterval(t); show('asked for'); } }, 150); }); };
    return () => { off = true; ask = null; heard.forEach((h) => { try { h?.unregister?.(); } catch { /* gone already */ } }); clearTimeout(timer); clearTimeout(later); setMe(null); };
  }, [welcome]);

  useEffect(() => {
    const doc = mark.current?.ownerDocument;
    if (!doc || !homeRise || !getSettings().animations) return undefined;
    // Only right after the start: later, videos are something else.
    let watched: HTMLVideoElement | undefined, watch: MutationObserver | undefined, stopped = false;
    const from = Date.now();
    const end = () => { if (stopped) return; stop(); setRise(true); report('Home after the startup video', 'faded in'); };
    const find = () => {
      if (!watched && (watched = startup(doc))) {
        watched.addEventListener('ended', end);
        // Before the next picture is drawn, so nothing flashes. Also when a button ends the video early.
        watch = new (doc.defaultView as any).MutationObserver(() => { if (!watched!.isConnected) end(); });
        watch!.observe(doc.body, { childList: true, subtree: true });
      } else if (!watched && Date.now() - from > 10_000) stop();
    };
    const timer = setInterval(find, 100);
    const stop = () => { stopped = true; clearInterval(timer); watch?.disconnect(); watched?.removeEventListener('ended', end); };
    find();
    return stop;
  }, [homeRise]);

  return <><span ref={mark} style={{ display: 'none' }} />{me && <Welcome me={me} gone={() => setMe(null)} />}{rise && <Rise gone={() => setRise(false)} />}</>;
}

const welcomeCss = `
.scs-welcome, .scs-rise { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: #000; color: #fff; }
.scs-welcome { font-size: calc(min(100vw / 1920, 100vh / 1080) * 10); cursor: none; } .scs-rise { pointer-events: none; }
.scs-welcome.scs-leaving, .scs-rise.scs-leaving { opacity: 0; transition: opacity .9s ease-in-out; }
.scs-welcome canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: scs-welcome-in .7s ease-out; }
.scs-welcome img { position: absolute; left: 50%; top: 50%; width: 24.8em; height: 24.8em; margin: -12.4em 0 0 -12.4em; border-radius: 50%; object-fit: cover; animation: scs-welcome-in .6s .8s ease-out both; }
.scs-welcome img.scs-new { animation: scs-welcome-in .5s ease-out; }
.scs-welcome-words, .scs-welcome-name { position: absolute; left: 0; right: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.scs-welcome-words { top: calc(50% - 5.45em); font-size: 6.2em; line-height: 1.3; font-weight: 300; letter-spacing: -.01em; animation: scs-welcome-up .6s .5s ease-out both; }
.scs-welcome-name { top: calc(50% + 5.7em); padding: 0 4em; font-size: 3.4em; line-height: 1.4; font-weight: 600; animation: scs-welcome-up .6s 1s ease-out both; }
.scs-welcome-time { position: absolute; left: 1.8em; top: 1.2em; font-size: 3em; font-weight: 500; animation: scs-welcome-in .6s .9s ease-out both; }
.scs-welcome-pane { position: absolute; inset: 0; }
.scs-welcome-go { position: absolute; left: 50%; bottom: 9.4em; width: 8.4em; height: 8.4em; margin-left: -4.2em; color: #fff; animation: scs-welcome-in 1.2s ${COMES}s ease-in-out both; }
.scs-welcome-go svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; filter: drop-shadow(0 0 1.2em rgba(255,236,220,.5)); animation: scs-welcome-pulse 3s ${COMES + 1.1}s infinite; }
.scs-welcome .scs-welcome-go canvas { inset: -13.8em; width: 36em; height: 36em; animation: none; }
@keyframes scs-welcome-pulse { 0%, 34%, 100% { transform: none; animation-timing-function: ease-out; } 6% { transform: scale(.9); animation-timing-function: ease-out; } 16% { transform: scale(1.06); animation-timing-function: ease-in-out; } }
@keyframes scs-welcome-in { from { opacity: 0; } }
@keyframes scs-welcome-up { from { opacity: 0; transform: translateY(.25em); } }
.scs-still.scs-welcome, .scs-still.scs-welcome * { animation: none !important; transition: none !important; }
`;
