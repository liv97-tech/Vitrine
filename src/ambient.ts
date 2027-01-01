import { every } from './guard';
import { heroFor } from './hero';
import { report } from './report';
import { recentGames, runningIds, gameById } from './steam';

/**
 * The light behind Settings, the library and the downloads: the picture of the game you play, far out of focus and dimmed.
 * Blurred once into a small picture and stretched, so it costs nothing while it is on the screen.
 */
const AMBIENT = '--scs-amb';
/** For a `background`: that light, or the plain colour until it is there. */
export const ambient = (more = '') => `var(--scs-tint, linear-gradient(transparent, transparent)) ${more}, var(${AMBIENT}, linear-gradient(transparent, transparent)) center / cover ${more} rgb(var(--scs-page, 28 28 28))`;

/** The same light laid out over the whole screen, so that two pieces which meet (a page and the keyboard under it) show one picture. */
export const screenLight = (from: 'top' | 'bottom') => `var(--scs-tint, linear-gradient(transparent, transparent)), var(${AMBIENT}, linear-gradient(transparent, transparent)) 0 ${from === 'top' ? '0' : '100%'} / 100vw 100vh no-repeat rgb(var(--scs-page, 28 28 28))`;

const W = 240, H = 135, OVER = 24;
const made = new Map<string, string>();
async function blurred(url: string): Promise<string> {
  const had = made.get(url);
  if (had) return had;
  const img = new Image();
  if (/^https?:/.test(url) && new URL(url).origin !== window.location.origin) img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const small = document.createElement('canvas');
  small.width = W; small.height = H;
  const at = small.getContext('2d')!;
  at.fillStyle = '#14141a'; at.fillRect(0, 0, W, H);
  at.filter = 'blur(16px) saturate(1.55) brightness(.4)';
  const k = Math.max((W + 2 * OVER) / img.naturalWidth, (H + 2 * OVER) / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  at.drawImage(img, (W - w) / 2, (H - h) * 0.3, w, h);
  // A calm base, so that white words stay easy to read on every game's colours.
  at.filter = 'none'; at.fillStyle = 'rgba(12,13,20,.26)'; at.fillRect(0, 0, W, H);
  // A trace of grain: stretched over a large screen, such soft dark colours would show steps without it. Stored without loss for the same reason.
  const all = at.getImageData(0, 0, W, H), d = all.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 2.4; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  at.putImageData(all, 0, 0);
  const out = small.toDataURL('image/png');
  if (made.size > 6) made.clear();
  made.set(url, out);
  return out;
}

export function watchAmbient(doc: Document): () => void {
  let of = 0, stopped = false;
  const look = async () => {
    const g = gameById(runningIds()[0]) ?? recentGames(1)[0];
    if (!g || g.appid === of) return;
    of = g.appid;
    try {
      const hero = await heroFor(g);
      if (!hero) { report('Light behind the pages', 'this game has no picture'); return; }
      const url = await blurred(hero.url);
      if (!stopped && of === g.appid) doc.documentElement.style.setProperty(AMBIENT, `url("${url}")`);
      report('Light behind the pages', `${Math.round(url.length / 1024)} KB`);
    } catch (e) { report('Light behind the pages', String(e)); }
  };
  look();
  const timer = every(window, 'settings', look, 4000);
  return () => { stopped = true; clearInterval(timer); doc.documentElement.style.removeProperty(AMBIENT); };
}
