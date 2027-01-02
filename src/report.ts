/** What the plugin found in Steam, to be read from outside as `__scsFacts` (the list of it in Help was removed at the owner's wish). */
const facts = new Map<string, string>();
export const report = (key: string, value: string) => { facts.set(key, value); (window as any).__scsFacts = facts; };
