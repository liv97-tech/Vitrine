import { afterPatch, createReactTreePatcher, findInReactTree, findModuleScopeByVar } from '@decky/ui';
import { useLayoutEffect } from 'react';
import { report } from './report';
import { useSettings } from './settings';

/*
 * The icons of Quick Access, changed before Steam draws them. Steam has one list of pages and gives it to two parts: one draws the icons, the other the pages.
 * Only the one with the icons gets another list, so an icon that is left out doesn't exist. Only while its page is open, such as Friends from the bar, it is there: Steam goes to the first icon otherwise.
 * Decky adds itself to the same list in the same way. Should anything not be as expected, Steam's own list stays and quickIcons.ts hides by style sheet, as before.
 */
interface Tab { key: string | number; decky?: boolean }
const HELP = 6;

/** Without the ones left out; above a card Decky's comes before Help. Whatever isn't known stays, and never nothing at all. */
export function arrange<T extends Tab>(tabs: T[], hidden: string[], row: boolean, open?: unknown): T[] {
  const left = tabs.filter((t) => t && (t.decky || String(t.key) === '4' || t.key === open || !hidden.includes(String(t.key))));
  if (!left.length) return tabs;
  const decky = left.find((t) => t.decky), help = left.find((t) => Number(t.key) === HELP);
  if (!row || !decky || !help || left.indexOf(decky) < left.indexOf(help)) return left;
  const rest = left.filter((t) => t !== decky);
  rest.splice(rest.indexOf(help), 0, decky);
  return rest;
}

let live = 0; // how many lists are drawn through here
/** Steam's own order is already the right one. */
export const ordered = () => live > 0;

const made = new WeakMap<object, any>(); // one for each of Steam's, or React would build the icons anew every time
function through(Steams: any) {
  let Icons = made.get(Steams);
  if (!Icons) {
    Icons = function VitrineQuickIcons(props: any) {
      const s = useSettings();
      useLayoutEffect(() => { live += 1; return () => { live -= 1; }; }, []);
      return <Steams {...props} tabs={arrange(props.tabs, s.quickHidden, s.floatQuick && s.quickTabs === 'top', props.activeTab)} />;
    };
    Icons.vitrine = true;
    made.set(Steams, Icons);
  }
  return Icons;
}

/** The part with the icons: it has the list and the open page, and says itself that it is a list of tabs. */
const isIcons = (n: any) => Array.isArray(n?.props?.tabs) && 'activeTab' in n.props && typeof n.type === 'function' && (n.type.vitrine || /tablist/.test(String(n.type)));

let on = false;
export function swap(tree: any) {
  try {
    const icons = on && findInReactTree(tree, isIcons);
    if (icons && !icons.type.vitrine) icons.type = through(icons.type);
    report('Quick Access icons', icons ? "in Steam's own list" : 'by style sheet');
  } catch (e) { report('Quick Access icons', `by style sheet: ${e}`); }
  return tree;
}

const NAMES = ['QuickAccessMenuBrowserView', 'QuickAccessMenuEmbedded'];
export function hookQuickIcons(): () => void {
  const undo: (() => void)[] = [];
  on = true;
  try {
    const all: any[] = Object.values(findModuleScopeByVar((e: any) => e?.type?.toString?.()?.includes(NAMES[0])) ?? {});
    const views = NAMES.map((name) => all.find((e) => e?.type?.toString?.()?.includes(name))).filter(Boolean);
    const root: any = document.getElementById('root'), key = root && Object.keys(root).find((k) => k.startsWith('__reactContainer'));
    /** What is drawn already keeps the function it began with. */
    const renew = () => {
      const todo = [key && root[key]];
      while (todo.length) {
        const f = todo.pop();
        if (!f) continue;
        if (views.includes(f.elementType)) { f.type = f.elementType.type; if (f.alternate) f.alternate.type = f.type; continue; }
        todo.push(f.sibling, f.child);
      }
    };
    views.forEach((view) => {
      const patch = afterPatch(view, 'type', createReactTreePatcher([(tree: any) => findInReactTree(tree, (n: any) => n?.props?.onFocusNavDeactivated)], (_: any, ret: any) => swap(ret), 'VitrineQuickIcons'));
      undo.push(() => patch.unpatch());
    });
    renew();
    undo.push(renew);
    if (!views.length) report('Quick Access icons', 'by style sheet: not found');
  } catch (e) { report('Quick Access icons', `by style sheet: ${e}`); }
  return () => { on = false; undo.forEach((f) => { try { f(); } catch { /* already gone */ } }); };
}
