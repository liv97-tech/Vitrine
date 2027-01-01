import * as DFL from '@decky/ui';
import { report } from './report';

/*
 * Steam's class names change between versions. They come from three places, all used together:
 *  - Steam's own tables, on clients that still have them (up to late 2026),
 *  - the lists that Decky ships for newer clients,
 *  - the list look.ts brings; and where the old Scarlett Look theme is still on, the names CSS Loader translated for it.
 */

type Names = Record<string, string>;
const groups = {
  mainMenu: { has: (m: Names) => (m.Menu && m.ItemLabel && m.ActiveDot) || m.NavigationMenuItem, list: 'mainMenuAppRunningClasses' },
  contextMenu: { has: (m: Names) => m.BasicContextMenuContainer && m.contextMenuItem, list: 'gamepadContextMenuClasses' },
  page: { has: (m: Names) => m.GamepadPage, list: '' },
  volume: { has: (m: Names) => m.VolumePopin && m.VolumeSliderPosition && !m.DashboardBar, list: '' },
  quick: { has: (m: Names) => m.QuickAccessMenu, list: 'quickAccessMenuClasses' },
  dialog: { has: (m: Names) => m.GamepadDialogContent && m.Field, list: 'gamepadDialogClasses' },
  slider: { has: (m: Names) => m.SliderControl, list: 'gamepadSliderClasses' },
  bars: { has: () => false, list: '' },
  panels: { has: () => false, list: '' },
};
export type Group = keyof typeof groups;

// In no list that Decky ships. These are the names of late 2026; the theme brings newer ones.
const KNOWN: Partial<Record<Group, Names>> = { volume: { VolumePopin: 'WcupY86KdX0-', VolumePopinHidden: '_33cZ0OekOM8-' } };

const learned = new Map<string, Set<string>>(); // "group name" to class names
const seen = new WeakSet<Node>();

/** A name as the built-in look knows it. */
export const teach = (group: string, name: string, value: string) => { const key = `${group} ${name}`; learned.set(key, (learned.get(key) ?? new Set()).add(value)); };

/** Reads the translated names out of the theme's styles. True if there was anything new. */
export function learn(doc: Document): boolean {
  let more = false;
  const texts: string[] = [];
  doc.querySelectorAll('style').forEach((style) => {
    if (seen.has(style) || !style.textContent) return;
    seen.add(style);
    if (style.textContent.includes('.scs-name-')) texts.push(style.textContent);
  });
  for (const text of texts) {
    for (const [, group, name, value] of text.matchAll(/\.scs-name-(\w+)-(\w+)\.([\w-]+)/g)) {
      const key = `${group} ${name}`;
      const all = learned.get(key) ?? new Set();
      if (all.has(value)) continue;
      learned.set(key, all.add(value));
      more = true;
    }
  }
  if (more) report('Names from theme', String(learned.size));
  return more;
}

const selector = (value: string) => '.' + value.trim().split(/\s+/).map((c) => CSS.escape(c)).join('.');

/** Returns a function from readable name to selector, or null when nothing is known about that part of Steam. */
export function classesOf(group: Group): ((name: string) => string) | null {
  const { has, list } = groups[group];
  const own = (DFL as any)[list];
  const modules: Names[] = [...(DFL.classMap ?? []).filter((m) => m && has(m)), ...(own ? [own] : []), ...(KNOWN[group] ? [KNOWN[group]!] : [])];
  if (!modules.length && ![...learned.keys()].some((k) => k.startsWith(`${group} `))) return null;
  return (name) => {
    const found = new Set([...modules.map((m) => m[name]).filter(Boolean), ...(learned.get(`${group} ${name}`) ?? [])].map(selector));
    return found.size ? `:is(${[...found].join(',')})` : '.scs-unknown-to-steam';
  };
}
