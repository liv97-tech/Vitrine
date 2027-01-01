/** What the plugin found in Steam, for a photo when something looks wrong: a mock-up can't show how your Steam is built. */
const facts = new Map<string, string>();
export const report = (key: string, value: string) => { facts.set(key, value); (window as any).__scsFacts = facts; };
export const allFacts = () => [...facts].map(([k, v]) => `${k}: ${v}`);
