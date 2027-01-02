import { Game, artFor, namedLogo, isShortcut } from './steam';
import { report } from './report';
import { storeArt, storeNumber } from './store';

/** Picks the sharpest background a game has, by looking at the pictures themselves rather than trusting their names. */

const SHARP = 1500; // library heroes are 1920 or 3840 wide, banners only 460 or 920
export interface Hero { url: string; soft: boolean; /** Picked by you, in SteamGridDB say. */ own?: boolean }
const known = new Map<string, Promise<Hero | null>>();

const width = (url: string) => new Promise<number>((done) => {
  const img = new Image();
  const late = setTimeout(() => done(0), 6000);
  img.onload = () => { clearTimeout(late); done(img.naturalWidth); };
  img.onerror = () => { clearTimeout(late); done(0); };
  img.src = url;
});

async function pick(urls: string[]): Promise<Hero | null> {
  let best: Hero | null = null;
  let most = 0;
  for (const url of urls) {
    const w = await width(url);
    // A hero you chose yourself always wins, whatever its size.
    const own = w > 0 && url.includes('/customimages/') && /_hero\./.test(url);
    if (w >= SHARP || own) return { url, soft: w < 1000, own };
    if (w > most) { most = w; best = { url, soft: w < 1000 }; }
  }
  return best;
}

function sharpest(urls: string[]): Promise<Hero | null> {
  const key = urls.join('|');
  let found = known.get(key);
  if (!found) {
    found = pick(urls);
    known.set(key, found);
    // Nothing good found may only mean Steam was still loading, or offline: look again next time.
    found.then((h) => { if (!h || h.soft) known.delete(key); });
  }
  return found;
}

async function store(g: Game, kind: 'hero' | 'logo'): Promise<string[]> {
  const id = isShortcut(g) ? await storeNumber(g.name) : g.appid;
  return id ? (await storeArt(id))[kind] : [];
}

export async function heroFor(g: Game): Promise<Hero | null> {
  const first = await sharpest(artFor(g).hero);
  if (first && (first.own || !first.soft)) return first;
  const more = await store(g, 'hero');
  const second = more.length ? await sharpest(more) : null;
  return second && !second.soft ? second : first ?? second;
}

/** The first logo that really loads. Found ones are remembered with the list they came from, so a changed logo is noticed. */
const logos = new Map<string, string>();
export async function logoFor(g: Game): Promise<string | null> {
  const urls = artFor(g).logo;
  const key = `${g.appid} ${urls.join('|')}`;
  if (logos.has(key)) return logos.get(key)!;
  // Some games only have the double-size file.
  const twice = urls.filter((u) => /\/logo\.png/.test(u) && !u.includes('/customimages/')).map((u) => u.replace('/logo.png', '/logo_2x.png'));
  const tried: string[] = [];
  for (const list of [async () => [...urls, ...twice], () => namedLogo(g), () => store(g, 'logo')]) {
    const all = await list();
    // Asked for all at once, so one that never answers doesn't hold up the rest; the order still decides.
    const widths = await Promise.all(all.map(width));
    const at = widths.findIndex((w) => w > 1);
    if (at >= 0) { logos.set(key, all[at]); return all[at]; }
    tried.push(`${all.length}`);
  }
  report(`No logo for ${g.name}`, `${isShortcut(g) ? 'added by hand' : 'from Steam'}, number ${g.appid}, tried ${tried[0]} from Steam, ${tried[1]} by name and ${tried[2]} from the store`);
  return null;
}

/** Loads and unpacks a game's artwork and logo ahead of time. Only the last few are held on to. */
const held = new Map<string, HTMLImageElement>();
export async function getReady(g: Game, logo: boolean) {
  try {
    const urls = await Promise.all([heroFor(g).then((h) => h?.url), logo ? logoFor(g) : null]);
    for (const url of urls) {
      if (!url) continue;
      const img = held.get(url) ?? new Image();
      held.delete(url); held.set(url, img);
      if (!img.src) { img.src = url; await img.decode(); }
    }
    for (const old of [...held.keys()].slice(0, -12)) held.delete(old);
  } catch { /* then it loads when it is needed */ }
}
