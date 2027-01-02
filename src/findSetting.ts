/** Finding an option by any word of its name, its explanation or its group, also by words other people use for the same thing. */
const ALSO: string[][] = [
  ['see-through', 'transparent', 'transparency', 'opacity', 'glass', 'blur'], ['colour', 'color', 'tint', 'theme'], ['round', 'corner', 'radius', 'edges'],
  ['quick access', 'qam'], ['artwork', 'hero', 'picture', 'image', 'cover'], ['battery', 'watt', 'energy', 'power use', 'saving'], ['lights', 'led', 'rgb', 'aura'],
  ['typeface', 'font'], ['hides', 'hide', 'show'], ['animations', 'motion', 'smooth'], ['clock', 'screensaver', 'time'], ['bar', 'top bar', 'header'], ['graphics card', 'gpu'],
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const begins = (text: string, word: string) => (` ${text.replace(/[^a-z0-9]+/g, ' ')}`).includes(` ${word.replace(/[^a-z0-9]+/g, ' ')}`);
export function finds(query: string, ...texts: string[]): boolean {
  const all = plain(texts.join(' ')), words = plain(query).split(/\s+/).filter(Boolean);
  const meant = (w: string) => [w, ...(w.length < 3 ? [] : ALSO.filter((l) => l.some((x) => x.startsWith(w))).flat())];
  return !!words.length && words.every((w) => meant(w).some((x) => begins(all, x)));
}
