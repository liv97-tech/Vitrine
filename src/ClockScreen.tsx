import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { every } from './guard';
import { Hero, heroFor, logoFor } from './hero';
import { DOWNLOADS, LIBRARY } from './pages';
import { softLights } from './lights';
import { Picture } from './Picture';
import { report } from './report';
import { getSettings, useSettings } from './settings';
import { currentPath, onSideMenu, recentGames, runningIds, sideMenu } from './steam';
import { still } from './styles';
import { lift } from './topLayer';

/*
 * A while without anyone at the controller: the artwork of your games, one after the other, and the time in digits of glass. Logo and
 * time change places with every game, so that nothing burns into the screen. In between nothing moves, so the graphics card rests.
 */
const NEXT = 45_000, WOKEN = 450;
export const HEARD = ['vgp_onbuttondown', 'vgp_onbuttonup', 'vgp_ondirection', 'vgp_onok', 'vgp_oncancel', 'vgp_onsecondaryaction', 'vgp_onoptions', 'vgp_onmenu', 'keydown', 'pointerdown', 'mousedown', 'click', 'touchstart', 'wheel'];
const calm = () => !runningIds().length && sideMenu() === 0 && (currentPath() === '/library/home' || [LIBRARY, DOWNLOADS].some((p) => currentPath().startsWith(p)));

let ask: (() => void) | null = null;
export const showClock = () => ask?.();

interface Scene { n: number; hero: Hero; logo: string | null; name: string }

/**
 * Digits cut out of glass. Two pictures of the same words: one says where the pane is, which blurs and tints what lies behind it; the
 * other is the light that catches on its edges. Drawn once a minute.
 */
function GlassTime({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<{ pane: string; rim: string; wide: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current, win = el?.ownerDocument.defaultView;
    if (!el || !win) return;
    const style = win.getComputedStyle(el), k = win.devicePixelRatio || 1, size = parseFloat(style.fontSize) * k, H = Math.ceil(size * 0.86);
    const canvas = () => { const c = el.ownerDocument.createElement('canvas'); c.height = H; return c; };
    const SLIM = 0.86; // narrower than the typeface has them, as on a phone
    const font = `600 ${size}px ${style.fontFamily}`;
    const measure = canvas().getContext('2d')!; measure.font = font;
    // Every digit gets the same room, so that the time doesn't shift from minute to minute.
    const digit = Math.max(...'0123456789'.split('').map((d) => measure.measureText(d).width)) * SLIM * 0.99, dots = measure.measureText(':').width * SLIM * 0.95;
    const pad = Math.ceil(size * 0.03), W = Math.ceil([...text].reduce((w, c) => w + (c === ':' ? dots : digit), 0)) + pad * 2;
    const words = (how: (g: CanvasRenderingContext2D, c: string, x: number, y: number) => void, g: CanvasRenderingContext2D) => {
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let x = pad;
      for (const c of text) { const w = c === ':' ? dots : digit; g.save(); g.translate(x + w / 2, H - size * 0.065 - (c === ':' ? size * 0.09 : 0)); if (c !== ':') g.scale(SLIM, 1); how(g, c, 0, 0); g.restore(); x += w; }
    };
    const pane = canvas(); pane.width = W; const p = pane.getContext('2d')!; p.fillStyle = '#fff'; words((g, c, x, y) => g.fillText(c, x, y), p);
    // The edge is taken from the finished shape, as some digits are drawn from pieces that overlap: everything around the digits, moved a
    // little inwards from all sides. What falls outside them is cut away.
    const round = canvas(); round.width = W; const o = round.getContext('2d')!; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'destination-out'; o.drawImage(pane, 0, 0);
    const edge = (by: number, color: string | CanvasGradient, blur = 0) => {
      const c = canvas(); c.width = W; const g = c.getContext('2d')!;
      if (blur) g.filter = `blur(${blur}px)`;
      for (let i = 0; i < 24; i++) g.drawImage(round, Math.cos((i / 12) * Math.PI) * by, Math.sin((i / 12) * Math.PI) * by);
      g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(pane, 0, 0);
      return c;
    };
    const rim = canvas(); rim.width = W; const r = rim.getContext('2d')!;
    const light = r.createLinearGradient(0, 0, W * 0.12, H);
    [[0, .95], [.3, .45], [.65, .3], [1, .8]].forEach(([at, a]) => light.addColorStop(at, `rgba(255,255,255,${a})`));
    r.drawImage(edge(size * 0.012, 'rgba(255,255,255,.2)', size * 0.012), 0, 0);
    r.drawImage(edge(Math.max(1, size * 0.006), light), 0, 0);
    setMade({ pane: pane.toDataURL(), rim: rim.toDataURL(), wide: W / H });
  }, [text]);
  return (
    <div ref={box} className="scs-clock-time" role="img" aria-label={text} style={made ? { aspectRatio: String(made.wide) } : undefined}>
      {made && <><div className="scs-clock-glass" style={{ WebkitMaskImage: `url(${made.pane})`, maskImage: `url(${made.pane})` }} /><img src={made.rim} alt="" /></>}
    </div>
  );
}

function Clock({ gone }: { gone: () => void }) {
  const { animations } = useSettings();
  const layer = useRef<HTMLDivElement>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [now, setNow] = useState(() => new Date());
  useLayoutEffect(() => { if (layer.current) lift(layer.current); }, []);
  useEffect(() => {
    const games = recentGames(12);
    let at = 0, n = 0, off = false, timer: ReturnType<typeof setTimeout>;
    const next = async () => {
      if (layer.current?.ownerDocument.visibilityState === 'hidden') { timer = setTimeout(next, 5000); return; } // the TV is asleep
      // Games without a sharp picture are passed over.
      for (let tries = 0; tries < games.length && !off; tries++) {
        const g = games[at++ % games.length];
        const hero = await heroFor(g).catch(() => null);
        if (!hero || hero.soft) continue;
        const logo = await logoFor(g).catch(() => null);
        if (off) return;
        const scene = { n: n++, hero, logo, name: g.name };
        setScenes((l) => [...l.slice(-1), scene]);
        break;
      }
      if (!off) timer = setTimeout(next, NEXT);
    };
    next();
    const tick = setInterval(() => setNow((was) => { const d = new Date(); return d.getMinutes() === was.getMinutes() ? was : d; }), 1000);
    const watch = setInterval(() => { if (!calm()) gone(); }, 500);
    return () => { off = true; clearTimeout(timer); clearInterval(tick); clearInterval(watch); };
  }, []);
  const last = scenes[scenes.length - 1];
  return (
    <div ref={layer} className={`scs-clock${last && last.n % 2 ? ' scs-other' : ''}${still(animations)}`}>
      <style>{clockCss}</style>
      {scenes.map((s) => <Picture key={s.n} className="scs-clock-art" sources={[s.hero.url]} />)}
      <div className="scs-clock-shade" />
      <div key={last?.n ?? -1} className="scs-clock-row">
        <GlassTime text={`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`} />
        {last && (last.logo ? <Picture key={last.logo} className="scs-clock-logo" sources={[last.logo]} /> : <div className="scs-clock-name">{last.name}</div>)}
      </div>
    </div>
  );
}

export function ClockScreen() {
  const { clockScreen } = useSettings();
  const mark = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const win = mark.current?.ownerDocument.defaultView as any;
    if (!win) return undefined;
    let last = Date.now(), looked = last, showing = false, woken = 0;
    const hide = () => { if (!showing) return; showing = false; last = Date.now(); setOn(false); softLights(false); };
    const show = () => { if (!showing) { showing = true; setOn(true); softLights(true); report('Clock screen', 'shown'); } };
    // The press that wakes the screen does nothing else.
    const used = (e: Event) => {
      last = Date.now();
      if (showing) { woken = last; hide(); }
      if (last - woken < WOKEN) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }
    };
    let x = -1, y = -1;
    const moved = (e: MouseEvent) => { if (Math.abs(e.screenX - x) + Math.abs(e.screenY - y) < 6) return; const first = x < 0; x = e.screenX; y = e.screenY; if (!first) { last = Date.now(); hide(); } };
    HEARD.forEach((n) => win.addEventListener(n, used, { capture: true, passive: false }));
    win.addEventListener('mousemove', moved, { capture: true, passive: true });
    const timer = clockScreen ? every(win, 'home', () => {
      const t = Date.now();
      if (t - looked > 20_000) last = t; // a game was running, or the PC was asleep
      looked = t;
      if (!calm()) last = t;
      else if (!showing && t - last > getSettings().clockAfter * 60_000 && win.document.visibilityState === 'visible') show();
    }, 5000) : undefined;
    const closed = onSideMenu((open) => { last = Date.now(); if (open) hide(); });
    ask = () => { let n = 0; const t = setInterval(() => { if (calm()) { clearInterval(t); x = -1; show(); } else if (++n > 40) clearInterval(t); }, 250); };
    setGone.current = hide;
    return () => {
      ask = null; closed(); clearInterval(timer); win.clearInterval(timer); setOn(false); softLights(false);
      HEARD.forEach((n) => win.removeEventListener(n, used, true)); win.removeEventListener('mousemove', moved, true);
    };
  }, [clockScreen]);
  const setGone = useRef<() => void>(() => {});
  return <><span ref={mark} style={{ display: 'none' }} />{on && <Clock gone={() => setGone.current()} />}</>;
}

const clockCss = `
.scs-clock { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: #08080c; color: #fff; cursor: none;
  font-size: calc(min(100vw / 1280, 100vh / 720) * 10); animation: scs-clock-in .6s ease-out; }
@keyframes scs-clock-in { from { opacity: 0 } }
.scs-clock-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 25%; opacity: 0; transition: opacity 1.2s ease-in-out; } .scs-clock-art.scs-ready { opacity: 1; }
.scs-clock-shade { position: absolute; inset: 0; background: linear-gradient(transparent 55%, rgba(6,8,16,.55)), rgba(6,8,16,.12); }
.scs-clock-row { position: absolute; left: 5em; right: 5em; bottom: 5em; display: flex; align-items: flex-end; justify-content: space-between; animation: scs-clock-in 1.2s ease-in-out; }
.scs-other .scs-clock-row { flex-direction: row-reverse; }
.scs-clock-time { position: relative; font-size: 21em; height: .86em; }
.scs-clock-glass { position: absolute; inset: 0; background: linear-gradient(rgba(255,255,255,.3), rgba(255,255,255,.2)); backdrop-filter: blur(calc(min(100vw / 1280, 100vh / 720) * 14)) saturate(1.5) brightness(1.08); -webkit-mask-size: 100% 100%; mask-size: 100% 100%; }
.scs-clock-time img { position: absolute; inset: 0; width: 100%; height: 100%; }
.scs-clock-logo { max-width: 26em; max-height: 12em; object-fit: contain; opacity: 0; transition: opacity .6s; filter: drop-shadow(0 .3em 1.6em rgba(0,0,0,.55)); } .scs-clock-logo.scs-ready { opacity: 1; }
.scs-clock-name { font-size: 3em; font-weight: 700; text-shadow: 0 .1em .8em rgba(0,0,0,.6); }
.scs-still.scs-clock, .scs-still.scs-clock * { animation: none !important; transition: none !important; }
`;
