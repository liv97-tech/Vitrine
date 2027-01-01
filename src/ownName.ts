import { observe } from './guard';

/** What the plugin calls itself on screen. Decky still knows it by its first name: that one is in its list, its settings and its addresses. */
export const NAME = 'Vitrine', FIRST = 'Scarlett Shell';

/** Decky writes the first name in its lists and messages. Only the words change; React writes them again only if they differ for it. */
export function watchName(doc: Document): () => void {
  const win = doc.defaultView as any, changed = new Set<Text>();
  const say = (root: Node) => {
    if (!root.textContent?.includes(FIRST)) return;
    const walk = doc.createTreeWalker(root, 4 /* text */);
    for (let n = (root.nodeType === 3 ? root : walk.nextNode()) as Text | null; n; n = walk.nextNode() as Text | null) {
      if (!n.data.includes(FIRST) || n.parentElement?.closest('style, script, textarea')) continue;
      n.data = n.data.split(FIRST).join(NAME);
      changed.add(n);
    }
  };
  const observer = observe(win, 'dialogs', (list?: any) => {
    ((list ?? []) as MutationRecord[]).forEach((m) => { if (m.type === 'characterData') say(m.target); else m.addedNodes.forEach(say); });
    changed.forEach((n) => { if (!n.isConnected) changed.delete(n); });
  });
  observer.observe(doc.body, { childList: true, characterData: true, subtree: true });
  say(doc.body);
  return () => { observer.disconnect(); changed.forEach((n) => { n.data = n.data.split(NAME).join(FIRST); }); };
}
