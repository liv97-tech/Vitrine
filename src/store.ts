import { fetchNoCors } from '@decky/api';

/*
 * Last resort for official artwork: asks Steam's store where a game's pictures are. Newer games keep them in
 * folders with names that can't be guessed. Only the game's number is sent, and only when Steam itself had nothing.
 * A game that was added by hand has no such number, so for those the store is searched by name first.
 */
const BASE = 'https://shared.steamstatic.com/store_item_assets/';
const asked = new Map<number, Promise<{ hero: string[]; logo: string[] }>>();

async function ask(appid: number) {
  const none = { hero: [] as string[], logo: [] as string[] };
  try {
    const input = { ids: [{ appid }], context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } };
    const res = await fetchNoCors(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`);
    const a = (await res.json())?.response?.store_items?.[0]?.assets;
    if (!a?.asset_url_format) { asked.delete(appid); return none; }
    const url = (...names: string[]) => names.map((n) => a[n]).filter((f) => typeof f === 'string' && f)
      .map((f) => BASE + a.asset_url_format.replace('${FILENAME}', f));
    return { hero: url('library_hero_2x', 'library_hero'), logo: url('library_logo_2x', 'library_logo', 'logo_2x', 'logo') };
  } catch {
    asked.delete(appid); // offline, perhaps: ask again another time
    return none;
  }
}

export function storeArt(appid: number) {
  if (!asked.has(appid)) asked.set(appid, ask(appid));
  return asked.get(appid)!;
}

// The marks go first: taken apart, a trade mark sign would turn into the letters TM.
const plain = (name: string) => name.replace(/[™®©℠]/g, '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const numbers = new Map<string, Promise<number | null>>();

async function search(name: string): Promise<number | null> {
  try {
    const res = await fetchNoCors(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&l=english&cc=US`);
    const items: any[] = (await res.json())?.items ?? [];
    // The very same name only: no logo is better than another game's.
    return Number(items.find((i) => i?.type === 'app' && plain(i.name ?? '') === plain(name))?.id) || null;
  } catch {
    numbers.delete(name);
    return null;
  }
}

/** The number a hand-added game has in Steam's store, if it is sold there under the same name. */
export function storeNumber(name: string) {
  if (!numbers.has(name)) numbers.set(name, search(name));
  return numbers.get(name)!;
}
