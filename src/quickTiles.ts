import { observe } from './guard';
import { getGamepadNavigationTrees } from '@decky/ui';
import { wifiName } from './barMenus';
import { classesOf } from './classes';
import { report } from './report';
import { iconFor } from './rowIcons';
import { getSettings } from './settings';

/*
 * Quick settings with its switches as tiles, two beside each other. They are Steam's own rows, laid out differently: the whole row
 * still works the switch, and a page where they can't be told apart stays a plain list.
 */
const GRID = 'data-scs-tiles', TILE = 'data-scs-tile', KIND = 'data-scs-kind', WIDE = 'data-scs-wide', FLOW = 'data-scs-flow', PAGE = 'data-scs-tilepage';
const ICON = 'data-scs-tileicon', LABEL = 'data-scs-tilelabel', BOX = 'data-scs-tilebox', SWITCH = 'data-scs-switch', TITLE = 'data-scs-untitled', VALUE = 'data-scs-value', GONE = 'data-scs-gone';
const HOLDS = 'data-scs-tileholds', LONG = 'data-scs-tilelong', FIRST = 'data-scs-tilefirst';
/** A slider that is one thick bar with its icon in it, and the section that holds nothing else. */
const THICK = 'data-scs-thick', BARS = 'data-scs-bars';
const ALL = [THICK, BARS, FIRST, HOLDS, LONG, GRID, TILE, KIND, WIDE, FLOW, PAGE, ICON, LABEL, BOX, SWITCH, TITLE, VALUE, GONE];

export const untile = (card: Element) => ALL.forEach((a) => [card, ...Array.from(card.querySelectorAll(`[${a}]`))].forEach((x) => x.removeAttribute(a)));

const put = (el: Element, name: string, value = '') => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
const ownText = (el: Element) => Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());

/** `rows` are the outer boxes of the rows on this page. */
export function tileRows(card: Element, rows: Element[]) {
  const d = classesOf('dialog');
  const win = card.ownerDocument.defaultView!;
  const fresh = new Map<Element, Map<string, string>>();
  const mark = (el: Element, name: string, value = '') => { const m = fresh.get(el) ?? new Map<string, string>(); m.set(name, value); fresh.set(el, m); };
  const apply = () => {
    ALL.forEach((a) => card.querySelectorAll(`[${a}]`).forEach((x) => { if (!fresh.get(x)?.has(a)) x.removeAttribute(a); }));
    fresh.forEach((marks, el) => marks.forEach((value, name) => put(el, name, value)));
  };
  if (!d || !getSettings().quickTiles) return apply();

  const found = rows.map((row) => {
    const rails = row.querySelectorAll(d('ToggleRail'));
    const icon = Array.from(row.querySelectorAll('svg')).find((x) => !x.parentElement?.closest('svg') && !x.closest(d('ToggleRail')));
    const label = Array.from(row.querySelectorAll('*')).find((x) => !x.closest('svg, style') && ownText(x));
    const text = row.textContent?.trim() ?? '';
    return rails.length === 1 && icon && label && text.length < 24 ? { row, rail: rails[0], icon, label, text } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x);
  if (found.length < 2) return apply();

  let grid: Element | null = found[0].row.parentElement;
  while (grid && grid !== card && !found.every((t) => grid!.contains(t.row))) grid = grid.parentElement;
  // Too far apart to belong together, such as on a plugin's own page.
  if (!grid || !card.contains(grid) || grid === card || grid.querySelectorAll(d('Field')).length > 24) return apply();

  // A page of settings, such as Performance, where a few of them happen to be switches: moving those to the top would bury what Steam
  // puts first, like the slider for the performance overlay.
  if (Array.from(grid.querySelectorAll(d('Field'))).filter((x) => !found.some((t) => t.row.contains(x) || x.contains(t.row))).length > Math.max(2, found.length - 1)) return apply();

  const kindOf = (text: string) => (/wi-?fi|wlan/i.test(text) ? 'wifi' : /bluetooth/i.test(text) ? 'bluetooth' : 'other');
  mark(grid, GRID);
  const isOn = (rail: Element) => rail.matches(d('On')) || !!rail.closest(d('On')) || !!rail.querySelector(d('On'));
  // Airplane mode is no use on a PC by the TV. While it is on it shows, or there would be no way to switch it off here.
  const away = found.filter((t) => /airplane|aeroplane|flight mode|flugzeug|flugmodus/i.test(t.text) && !isOn(t.rail));
  away.forEach((t) => mark(t.row, GONE));
  const ordered = found.filter((t) => !away.includes(t)).sort((a, b) => ['wifi', 'bluetooth', 'other'].indexOf(kindOf(a.text)) - ['wifi', 'bluetooth', 'other'].indexOf(kindOf(b.text)));
  ordered.forEach(({ row, rail, icon, label, text }, i) => {
    const s = isOn(rail);
    mark(row, TILE, s ? 'on' : 'off');
    mark(row, KIND, kindOf(text));
    if (i === ordered.length - 1 && ordered.length % 2) mark(row, WIDE);
    mark(icon, ICON);
    if (icon.parentElement && icon.parentElement !== row && !icon.parentElement.contains(label)) mark(icon.parentElement, BOX);
    mark(label, LABEL, s ? (kindOf(text) === 'wifi' && wifiName()) || 'On' : 'Off');
    // Steam may keep the icon inside the words' own box.
    if (label.contains(icon)) mark(label, HOLDS);
    if (text.length > 15 && !(i === ordered.length - 1 && ordered.length % 2)) mark(row, LONG);
    // The part that holds the switch and nothing else.
    let hide: Element = rail;
    while (hide.parentElement && hide.parentElement !== row && !hide.parentElement.contains(label) && !hide.parentElement.contains(icon)) hide = hide.parentElement;
    mark(hide, SWITCH);
    // Boxes in between would keep their rows from lying beside each other.
    for (let x = row.parentElement; x && x !== grid; x = x.parentElement) mark(x, FLOW);
  });

  // The headings above switches and sliders say nothing that the icons don't.
  const untitle = (section: Element) => Array.from(section.children).forEach((x) => {
    if (x.querySelector(d('Field')) || x.matches(d('Field')) || x.querySelector('svg, img, button, input')) return;
    if (x.textContent?.trim() && x.getBoundingClientRect().height < win.innerHeight * 0.08) mark(x, TITLE);
  });
  untitle(grid);
  // Switches first, then the sliders, when both lie on the same page.
  let first: Element = grid, page = grid.parentElement;
  const others = () => Array.from(page!.children).filter((x) => x !== first && x.querySelector(d('Field')));
  // Steam may have put a box of its own around each section.
  while (page && page !== card && card.contains(page) && !others().length && page.parentElement && page.parentElement !== card) { first = page; page = page.parentElement; }
  if (page && page !== card && card.contains(page)) {
    const beside = others();
    if (beside.length) { mark(page, PAGE); mark(first, FIRST); }
    const slider = classesOf('slider')?.('SliderControl');
    // What is left below them, such as the list of controllers and the scaling of the screen: a clean page has only sliders and tiles.
    if (getSettings().quickClean && slider && beside.some((x) => x.querySelector(slider))) beside.forEach((x) => { if (!x.querySelector(slider) && !x.matches('.scs-quick') && !x.querySelector('.scs-quick')) mark(x, GONE); });
    if (slider) beside.forEach((x) => { if (x.querySelector(slider) && x.querySelectorAll(d('Field')).length <= 4) untitle(x); });
  }
  const slider = classesOf('slider')?.('SliderControl');
  // The same below the switches themselves: the list of Bluetooth devices, and "Add Device". Only beside these two switches, as other pages have buttons of their own there.
  if (getSettings().quickClean && slider && card.querySelector(slider) && found.some((t) => kindOf(t.text) !== 'other')) {
    const stays = (x: Element) => found.some((t) => t.row === x || t.row.contains(x)) || x.matches(`.scs-quick, ${slider}, ${d('ToggleRail')}`);
    const holds = (x: Element) => found.some((t) => x.contains(t.row)) || !!x.querySelector(`.scs-quick, ${slider}, ${d('ToggleRail')}`);
    const clean = (box: Element) => Array.from(box.children).forEach((x) => { if (stays(x) || x.matches('style')) return; if (holds(x)) { if (found.some((t) => x.contains(t.row))) clean(x); } else if (x.querySelector(`${d('Field')}, button, [role="button"]`) || x.matches(`${d('Field')}, button, [role="button"]`)) mark(x, GONE); });
    clean(grid);
  }
  if (classesOf('slider')) rows.forEach((row) => { const v = valueOf(row); if (v !== null && page && fresh.get(page)?.has(PAGE) && page.contains(row)) {
    mark(row, VALUE, v);
    // Only an icon and the slider, in a row around Steam's own: nothing is lost when the bar takes all of it.
    if (!row.matches(d('Field')) && row.querySelector('svg') && !row.textContent?.trim()) mark(row, THICK);
  } });
  if (page && fresh.get(page)?.has(PAGE)) others().forEach((x) => { const fields = Array.from(x.querySelectorAll(d('Field'))); if (fields.length && fields.every((f) => rows.some((r) => fresh.get(r)?.has(THICK) && r.contains(f)))) mark(x, BARS); });
  apply();
  if (card.querySelector(`[${GONE}] .gpfocus`)) win.setTimeout(() => rescue(card.ownerDocument), 0);
  // As wide as the tiles, whatever room Steam leaves at the sides of its rows.
  const side = grid.getBoundingClientRect();
  rows.forEach((row) => { if (!row.hasAttribute(THICK)) return; const b = row.getBoundingClientRect(); setVar(row, '--scs-bl', `${Math.max(0, Math.round(b.left - side.left))}px`); setVar(row, '--scs-br', `${Math.max(0, Math.round(side.right - b.right))}px`); level(row); });
  report('Quick Access tiles', ordered.map((t) => `${iconFor(t.text) ?? kindOf(t.text)} ${fresh.get(t.row)?.get(TILE)}`).join(', '));
}

const setVar = (el: Element, name: string, value: string) => { const s = (el as HTMLElement).style; if (s.getPropertyValue(name) !== value) s.setProperty(name, value); };
const level = (row: Element) => { const v = valueOf(row); if (v !== null) { put(row, VALUE, v); if (row.hasAttribute(THICK)) setVar(row, '--scs-lv', String(Number(v) / 100)); } };

/** A slider with a few short names below it, such as Off, 1, 2, 3, 4: one bar with a place for each. It stays Steam's own slider. */
const STEPS = 'data-scs-steps', NAMES = 'data-scs-stepnames', BAR = 'data-scs-stepbar', NOW = 'data-scs-stepnow';
const STEP = [STEPS, NAMES, BAR, NOW];
export const unstep = (card: Element) => [...STEP, 'data-scs-charge'].forEach((a) => card.querySelectorAll(`[${a}]`).forEach((x) => x.removeAttribute(a)));
export function stepRows(card: Element) {
  if (!getSettings().quickTiles) return unstep(card);
  card.querySelectorAll('[style*="normalized-slider-value"]').forEach((x) => {
    const [bar, names] = Array.from(x.children), all = Array.from(names?.children ?? []);
    const fits = x.childElementCount === 2 && all.length >= 3 && all.length <= 6 && all.every((n) => { const t = n.textContent?.trim() ?? ''; return t.length > 0 && t.length < 5; });
    if (!fits) { if (x.hasAttribute(STEPS)) { [x, ...Array.from(x.querySelectorAll('*'))].forEach((y) => STEP.forEach((a) => y.removeAttribute(a))); } return; }
    put(x, STEPS, String(all.length)); put(bar, BAR); put(names, NAMES);
    stepNow(x);
  });
}
function stepNow(x: Element) {
  const all = Array.from(x.querySelector(`[${NAMES}]`)?.children ?? []), v = parseFloat((x as HTMLElement).style.getPropertyValue('--normalized-slider-value'));
  const at = Math.round(Math.max(0, Math.min(1, v || 0)) * (all.length - 1));
  all.forEach((n, i) => { if (n.hasAttribute(NOW) !== (i === at)) n.toggleAttribute(NOW, i === at); });
}

/** A controller's battery: only the number, as the owner wants it. Steam says it to screen readers, so it is there to be read. */
const CHARGE = 'data-scs-charge';
export function charges(card: ParentNode) {
  card.querySelectorAll('svg[aria-label]').forEach((x) => {
    const n = x.getAttribute('aria-label')?.trim() ?? '', box = x.parentElement;
    if (!box || box.childElementCount !== 1 || box.textContent?.trim()) return;
    if (/^\d{1,3}\s?%?$/.test(n) && Number.parseInt(n, 10) <= 100) put(box, CHARGE, `${Number.parseInt(n, 10)}%`); else box.removeAttribute(CHARGE);
  });
}

/** Steam's icons in the order you see them, which isn't always the one Steam has them in. */
const topTabs = (doc: Document) => Array.from(doc.querySelectorAll('[data-scs-toptab]:not(:has([data-scs-toptab]))')).filter((x) => x.getClientRects().length).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

/** Steam keeps a slider's place, from 0 to 1, in a variable on one of its parts. */
function valueOf(row: Element): string | null {
  for (const x of Array.from(row.querySelectorAll<HTMLElement>('[style*="normalized-slider-value"]'))) {
    const n = parseFloat(x.style.getPropertyValue('--normalized-slider-value'));
    if (Number.isFinite(n)) return String(Math.round(Math.max(0, Math.min(1, n)) * 100));
  }
  return null;
}

const UP = 9, DOWN = 10, LEFT = 11, RIGHT = 12;

/** Steam remembers which row was selected last. Should that be one that is left out, the first one you see gets the selection. */
function rescue(doc: Document) {
  const lost = doc.querySelector(`[${GONE}] .gpfocus`), card = lost?.closest('[data-scs-float="card"]');
  if (!card) return;
  const seen: { node: any; top: number }[] = [];
  const walk = (node: any, depth = 0) => {
    if (!node || depth > 40) return;
    const kids = node.m_rgChildren ?? [], el = node.m_element as Element | undefined, b = !kids.length && el && card.contains(el) ? el.getBoundingClientRect() : null;
    if (b && b.width > 4 && b.height > 4) seen.push({ node, top: b.top });
    kids.forEach((k: any) => walk(k, depth + 1));
  };
  try { (getGamepadNavigationTrees() ?? []).forEach((t: any) => walk(t?.m_Root ?? t?.Root)); seen.sort((a, b) => a.top - b.top)[0]?.node.BTakeFocus(3); } catch { /* the next press of a direction, then */ }
}

/** Directions follow what you see, not the order in which Steam lists its rows. And the numbers beside sliders keep up. */
export function watchTiles(doc: Document): () => void {
  const win = doc.defaultView as any;
  // The icons above the page: left and right along them, down into the page, and up from its first row back to them.
  let lastTab: Element | null = null;
  const nodes = (test: (el: Element) => boolean) => {
    const found: { node: any; el: Element }[] = [];
    const walk = (node: any, depth = 0) => { if (!node || depth > 40) return; const el = node.m_element as Element | undefined, kids = node.m_rgChildren ?? []; if (!kids.length && el && test(el)) found.push({ node, el }); kids.forEach((k: any) => walk(k, depth + 1)); };
    try { (getGamepadNavigationTrees() ?? []).forEach((t: any) => walk(t?.m_Root ?? t?.Root)); } catch { /* none, then */ }
    // Decky asks only the window Steam counts as the one in use, which can be another one, with a game or a web page open.
    if (!found.length) try { ((window as any).FocusNavController?.m_rgAllContexts ?? []).forEach((c: any) => c?.m_rgGamepadNavigationTrees?.forEach((t: any) => walk(t?.m_Root ?? t?.Root))); } catch { /* none, then */ }
    return found;
  };
  const go = (to: { node: any; el: Element } | undefined, e: any) => {
    if (!to || (to.node.BTakeFocus(3) === false && !to.el.matches('.gpfocus'))) return false;
    e.stopPropagation(); e.preventDefault();
    return true;
  };
  /** The icon of the page that is open. Steam tells screen readers; its class names may not be known. */
  const openTab = (tabs: Element[]) => { const q = classesOf('quick'); return tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? (q && tabs.find((t) => t.matches(q('Selected')) || t.querySelector(q('Selected')))) ?? null; };
  const alongIcons = (e: any): boolean => {
    const button = e?.detail?.button, target = e?.target as Element | null;
    const tabs = topTabs(doc);
    if (!tabs.length || !target || button < UP || button > RIGHT) return false;
    const card = doc.querySelector('[data-scs-float="card"]');
    const seen = (el: Element) => { const b = el.getBoundingClientRect(); return b.width > 4 && b.height > 4; };
    const ofTab = (tab: Element) => nodes((el) => tab.contains(el) || el.contains(tab) && !tabs.some((t) => t !== tab && el.contains(t)))[0];
    const at = tabs.findIndex((t) => t.contains(target) || (target.contains(t) && !tabs.some((x) => x !== t && target.contains(x))));
    if (at >= 0) {
      lastTab = tabs[at];
      if (button === LEFT || button === RIGHT) {
        const next = tabs[at + (button === LEFT ? -1 : 1)];
        if (next && go(ofTab(next), e)) { lastTab = next; return true; }
        if (next) return false;
      }
      if (button === DOWN && card) {
        const first = nodes((el) => card.contains(el) && seen(el)).sort((a, b) => { const p = a.el.getBoundingClientRect(), q = b.el.getBoundingClientRect(); return Math.abs(p.top - q.top) > 6 ? p.top - q.top : p.left - q.left; })[0];
        if (go(first, e)) return true;
      }
      e.stopPropagation(); e.preventDefault(); // nothing lies that way
      return true;
    }
    if (button !== UP || !card?.contains(target)) return false;
    const top = target.getBoundingClientRect().top;
    if (nodes((el) => card.contains(el) && seen(el) && el !== target && !el.contains(target) && !target.contains(el)).some((x) => x.el.getBoundingClientRect().bottom < top + 6)) return false;
    const open = openTab(tabs) || (lastTab && tabs.includes(lastTab) ? lastTab : tabs[0]);
    return go(ofTab(open), e);
  };
  /** LB and RB go along the icons from wherever you are in the panel, round and round. The page comes with its icon, as always. */
  const jump = (e: any) => {
    const way = e?.detail?.button === 5 ? -1 : e?.detail?.button === 6 ? 1 : 0;
    const target = e?.target as Element | null;
    if (!way || !target || target.closest?.('[data-scs-dialog], .scs-layer')) return;
    const rail = doc.querySelector('[data-scs-float="rail"]'), q = classesOf('quick');
    let tabs = topTabs(doc);
    if (!tabs.length && q && rail) tabs = Array.from(rail.querySelectorAll(q('Tab')));
    tabs = tabs.filter((x) => x.getClientRects().length);
    if (tabs.length < 2) return;
    const nodeOf = (tab: Element) => nodes((el) => tab.contains(el) || el.contains(tab) && !tabs.some((t) => t !== tab && el.contains(t)))[0];
    const held = tabs.find((t) => t.contains(target) || (target.contains(t) && !tabs.some((x) => x !== t && target.contains(x))));
    const open = held ?? openTab(tabs) ?? (lastTab && tabs.includes(lastTab) ? lastTab : null);
    const from = open ? tabs.indexOf(open) : way > 0 ? -1 : 0;
    // One that can't be selected is passed over.
    for (let i = 1; i < tabs.length; i++) {
      const tab = tabs[(from + way * i + tabs.length * i) % tabs.length];
      if (go(nodeOf(tab), e)) { lastTab = tab; report('LB and RB in Quick Access', `to ${tabs.indexOf(tab) + 1} of ${tabs.length}`); return; }
    }
    // None of them can be selected: then as with a mouse, which always works.
    const next = tabs[(from + way + tabs.length) % tabs.length] as HTMLElement;
    e.stopPropagation(); e.preventDefault(); next.click(); lastTab = next;
    report('LB and RB in Quick Access', `pressed ${tabs.indexOf(next) + 1} of ${tabs.length}`);
  };
  /** Which icon had the selection last, for a Steam whose names aren't known. */
  const note = (e: any) => { const t = e?.target as Element | null, tab = t?.closest?.('[data-scs-toptab]') ?? t?.querySelector?.(':scope > [data-scs-toptab]:only-child'); if (tab) lastTab = tab; if (t?.closest?.(`[${GONE}]`)) win.setTimeout(() => rescue(doc), 0); };
  const move = (e: any) => {
    if (alongIcons(e)) return;
    const button = e?.detail?.button;
    const target = e?.target as Element | null;
    const card = target?.closest?.('[data-scs-float="card"]');
    if (!card || !card.querySelector(`[${GRID}], .scs-q-row, .scs-q-bright`) || button < UP || button > RIGHT) return;
    const leaves: { node: any; el: Element; box: DOMRect; tile: boolean }[] = [];
    const collect = (node: any, depth = 0) => {
      if (!node || depth > 40) return;
      const kids = node.m_rgChildren ?? [];
      const el = node.m_element as Element | undefined;
      if (!kids.length && el && card.contains(el)) {
        const shape = el.closest(`[${TILE}]`) ?? el;
        const box = shape.getBoundingClientRect();
        if (box.width > 4 && box.height > 4) leaves.push({ node, el, box, tile: shape !== el || el.hasAttribute(TILE) });
      }
      kids.forEach((k: any) => collect(k, depth + 1));
    };
    try { (getGamepadNavigationTrees() ?? []).forEach((t: any) => collect(t?.m_Root ?? t?.Root)); } catch { return; }
    const now = leaves.find((x) => x.el === target) ?? leaves.find((x) => x.el.contains(target) || target!.contains(x.el));
    if (!now) return;
    const side = button === LEFT || button === RIGHT;
    if (side && !now.tile) return; // a slider needs these itself
    const n = now.box;
    const near = leaves.filter((x) => x !== now).map((x) => {
      const b = x.box;
      const across = side ? Math.min(b.bottom, n.bottom) - Math.max(b.top, n.top) : Math.min(b.right, n.right) - Math.max(b.left, n.left);
      const gap = button === UP ? n.top - b.bottom : button === DOWN ? b.top - n.bottom : button === LEFT ? n.left - b.right : b.left - n.right;
      return { x, gap, across, side: Math.abs(b.left - n.left) };
    }).filter((c) => c.gap > -6 && (!side || c.across > 6)).sort((a, b) => a.gap - b.gap || a.side - b.side);
    const next = near.find((c) => c.across > 6 && c.gap < near[0].gap + 8) ?? near[0];
    if (!next) return; // out of the card, or the end of it: Steam's to decide
    const took = next.x.node.BTakeFocus(3);
    if (took === false && !next.x.el.matches('.gpfocus')) return;
    e.stopPropagation();
    e.preventDefault();
  };
  doc.addEventListener('vgp_ondirection', move, true);
  doc.addEventListener('vgp_onbuttondown', jump, true);
  doc.addEventListener('vgp_onfocus', note, true);

  let frame = 0;
  const count = () => { frame = 0; doc.querySelectorAll(`[${VALUE}]`).forEach(level); doc.querySelectorAll(`[${STEPS}]`).forEach(stepNow); const card = doc.querySelector('[data-scs-float="card"]'); if (card) charges(card); };
  const observer = observe(win, 'quick', () => { if (!frame && doc.querySelector(`[${VALUE}], [${STEPS}], [${CHARGE}]`)) frame = win.requestAnimationFrame(count); });
  observer.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['style', 'aria-label'] });
  return () => { doc.removeEventListener('vgp_ondirection', move, true); doc.removeEventListener('vgp_onbuttondown', jump, true); doc.removeEventListener('vgp_onfocus', note, true); observer.disconnect(); win.cancelAnimationFrame(frame); };
}

/** What is selected in Quick Access: a white ring clear of the tile, so that it shows around a white one too, with a soft light. */
export const ringOut = () => '0 0 0 2px rgba(18,16,26,.6), 0 0 0 4.5px #fff, 0 0 16px 4px rgba(255,255,255,.5)';
/** The same for a row, along the inside of its own surface. */
export const ringIn = 'inset 0 0 0 2px rgba(255,255,255,.92), 0 0 16px rgba(255,255,255,.35)';
export function tileCss(): string {
  const id = ':not(#scs)'.repeat(6);
  const field = classesOf('dialog')?.('Field') ?? '.scs-none';
  const px = (n: number) => `calc(var(--scs-u, 1) * ${n}px)`;
  const tile = `[${TILE}]${id}`;
  const inner = `:is(${tile} ${field}, ${field}${tile})`;
  return `
[${PAGE}]${id} { display: flex !important; flex-direction: column !important; }
[${PAGE}]${id} > * { flex: none; } [${PAGE}]${id} > [${FIRST}] { order: -1; } [${PAGE}]${id} > [${BARS}] { order: -2; margin-bottom: 0 !important; padding-bottom: 0 !important; }
[${GRID}]${id} { display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; gap: ${px(8)} !important; margin: 0 -9px ${px(10)} !important; padding: 0 !important; width: auto !important; }
[${GRID}]${id} [${FLOW}], [${FLOW}]${id} { display: contents !important; }
[${GRID}]${id} > *, [${GRID}]${id} [${FLOW}] > * { grid-column: 1 / -1; order: 10; min-width: 0; margin-top: 0; margin-bottom: 0; }
[${GRID}]${id} > :not([${TILE}]), [${GRID}]${id} [${FLOW}] > :not([${TILE}]) { margin-left: 9px; margin-right: 9px; }
[${GRID}]${id} ${tile} { grid-column: auto; order: 3; } [${GRID}]${id} [${KIND}="wifi"]${tile} { order: 1; } [${GRID}]${id} [${KIND}="bluetooth"]${tile} { order: 2; }
[${GRID}]${id} [${WIDE}]${tile} { grid-column: 1 / -1; }
[${TITLE}]${id}, [${GRID}]${id} [${GONE}]${id}, [${PAGE}]${id} [${GONE}]${id} { display: none !important; }
${tile} { background: rgba(255,255,255,.1) !important; border-radius: calc(${px(18)} * var(--scs-k, 1)) !important; padding: 0 !important; overflow: hidden; position: relative; width: auto !important; box-shadow: none !important; }
${tile}::before { display: none !important; }
${inner} { min-height: ${px(80)} !important; padding: 0 !important; margin: 0 !important; box-sizing: border-box !important; background-color: transparent; width: 100% !important; display: flex !important; align-items: center !important; }
${field}${tile} { background: rgba(255,255,255,.1) !important; }
${tile} ${field}::after, ${tile} ${field}::before { display: none !important; }
${tile} [${BOX}] { min-width: 0 !important; width: auto !important; margin: 0 !important; padding: 0 !important; flex: none !important; overflow: visible !important; height: auto !important; }
/* The icon above, the words below, wherever Steam's own boxes would have them. */
${tile} *:has([${ICON}], [${LABEL}]) { position: static !important; transform: none !important; }
${tile} [${ICON}] { position: absolute !important; left: ${px(12)}; top: ${px(10)}; box-sizing: border-box !important; width: ${px(24)} !important; height: ${px(24)} !important; padding: 0 !important; margin: 0 !important; background: none !important; color: #fff !important; }
${tile} { transition: background-color .15s; }
[${TILE}="on"]${tile} { background: ${getSettings().pure ? '#fff' : 'var(--scs-select)'} !important; box-shadow: none !important; }
[${TILE}="on"]${id} [${ICON}], [${TILE}="on"]${tile} [${LABEL}] { color: ${getSettings().pure ? '#15171f' : 'var(--scs-on-select)'} !important; }
${tile} [${LABEL}] { position: absolute !important; left: ${px(12)}; right: ${px(8)}; bottom: ${px(8)}; width: auto !important; margin: 0 !important; padding: 0 !important; display: block !important; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: ${px(14)} !important; line-height: 1.3 !important; font-weight: 600; color: #fff !important; }
${tile} [${LABEL}][${HOLDS}] { inset: 0 !important; padding: ${px(38)} ${px(8)} 0 ${px(12)} !important; box-sizing: border-box !important; height: auto !important; }
${tile} [${HOLDS}] *:has([${ICON}]) { display: contents !important; }
[${LONG}]${tile} [${LABEL}] { white-space: normal !important; overflow-wrap: break-word; font-size: ${px(12.5)} !important; line-height: 1.2 !important; } [${LONG}]${id} ${inner}, [${LONG}]${inner} { min-height: ${px(92)} !important; }
${tile} [${LABEL}]::after { content: attr(${LABEL}); display: block; font-size: .86em; font-weight: 400; opacity: .65; overflow: hidden; text-overflow: ellipsis; }
/* Out of sight, but still there: some versions of Steam select the switch and not its row. */
${tile} [${SWITCH}] { position: absolute !important; right: 8px; opacity: 0 !important; width: auto !important; }
${tile}:is(.gpfocus, .gpfocuswithin, :has(.gpfocus)) { box-shadow: ${getSettings().liquid ? `${ringOut()}` : `inset 0 0 0 ${px(3)} var(--scs-ring, #fff)`} !important; outline: none !important; }
[${TILE}="off"]${tile}:is(.gpfocus, .gpfocuswithin, :has(.gpfocus)) { background: rgba(255,255,255,.26) !important; }
${tile} :is(.gpfocus, .gpfocuswithin) { outline: none !important; box-shadow: none !important; background: transparent !important; }
[${VALUE}]${id} { padding-right: ${px(30)} !important; box-sizing: border-box; }
[${VALUE}]${id}::after { content: attr(${VALUE}) !important; display: block !important; position: absolute !important; right: 0 !important; left: auto !important; top: 50% !important; bottom: auto !important; transform: translateY(-50%); width: auto !important; height: auto !important;
  background: none !important; font-size: ${px(12)}; color: rgba(255,255,255,.65); font-variant-numeric: tabular-nums; }
/* One thick bar: Steam's row has the empty bar behind it, ours the full part, and Steam's own slider works on unseen. */
[${THICK}]${id} { --scs-fill: calc(${px(50)} + (100% + var(--scs-bl, 0px) + var(--scs-br, 0px) - ${px(50)}) * var(--scs-lv, 0)); margin-bottom: ${px(8)} !important; }
[${THICK}]${id} [style*="normalized-slider-value"] { opacity: 0 !important; }
[${THICK}]${id} svg { color: #15171f !important; }
[${THICK}]${id} ${field}::before { content: "" !important; display: block !important; position: absolute !important; z-index: -2; inset: 0 calc(-1 * var(--scs-br, 0px) - ${px(30)}) 0 calc(-1 * var(--scs-bl, 0px)) !important; width: auto !important; height: auto !important; margin: 0 !important; opacity: 1 !important; transform: none !important; background: rgba(255,255,255,.12) !important; border: 0 !important; border-radius: calc(${px(18)} * var(--scs-k, 1)) !important; box-shadow: none !important; pointer-events: none; }
[${THICK}]${id}${id}::before, [${THICK}]${id}${id}:is(.gpfocus, .gpfocuswithin, :has(.gpfocus))::before { inset: 0 auto 0 calc(-1 * var(--scs-bl, 0px)) !important; width: var(--scs-fill) !important; background: rgba(255,255,255,.92) !important; border-radius: calc(${px(18)} * var(--scs-k, 1)) !important; box-shadow: none !important; }
[${THICK}]${id}:is(.gpfocus, .gpfocuswithin, :has(.gpfocus)) ${field}::before { box-shadow: ${getSettings().liquid ? ringOut() : `0 0 0 ${px(3)} var(--scs-ring, #fff)`} !important; }
[${THICK}]${id}${id}::after { --scs-fill: calc(${px(50)} + (100% - ${px(50)}) * var(--scs-lv, 0)); inset: 0 calc(-1 * var(--scs-br, 0px)) 0 calc(-1 * var(--scs-bl, 0px)) !important; transform: none !important; display: flex !important; align-items: center; justify-content: flex-end; padding-right: ${px(15)} !important; box-sizing: border-box; font-size: ${px(14)}; font-weight: 600; pointer-events: none;
  background: linear-gradient(90deg, #15171f var(--scs-fill), #fff var(--scs-fill)) !important; -webkit-background-clip: text !important; background-clip: text !important; color: transparent !important; }
[${CHARGE}]${id} { width: auto !important; }
[${CHARGE}]${id} > svg { display: none !important; }
[${CHARGE}]${id}::after { content: attr(${CHARGE}) !important; display: block !important; position: static !important; width: auto !important; height: auto !important; background: none !important; font-size: ${px(14)}; line-height: ${px(24)}; font-weight: 500; color: rgba(255,255,255,.88); text-align: right; font-variant-numeric: tabular-nums; }
/* A place for each step. */
[${STEPS}]${id} { position: relative !important; display: block !important; height: ${px(42)} !important; min-height: 0 !important; isolation: isolate; }
[${STEPS}]${id}::before { content: "" !important; display: block !important; position: absolute !important; inset: 0 !important; width: auto !important; height: auto !important; z-index: -2; background: rgba(255,255,255,.12) !important; border-radius: calc(${px(17)} * var(--scs-k, 1)) !important; }
[${STEPS}]${id}::after { content: "" !important; display: block !important; position: absolute !important; z-index: -1; inset: ${px(4)} auto ${px(4)} calc(${px(4)} + (100% - ${px(8)}) * var(--normalized-slider-value, 0) * (var(--scs-n) - 1) / var(--scs-n)) !important; width: calc((100% - ${px(8)}) / var(--scs-n)) !important; height: auto !important; background: #fff !important; border-radius: calc(${px(13)} * var(--scs-k, 1)) !important; transition: ${getSettings().animations ? 'left .12s ease-out' : 'none'}; }
${[3, 4, 5, 6].map((n) => `[${STEPS}="${n}"]${id} { --scs-n: ${n}; }`).join(' ')}
[${STEPS}]${id} [${BAR}] { position: absolute !important; inset: 0 !important; opacity: 0 !important; }
[${STEPS}]${id} [${NAMES}] { position: absolute !important; inset: ${px(4)} !important; width: auto !important; height: auto !important; margin: 0 !important; padding: 0 !important; display: grid !important; grid-template-columns: repeat(var(--scs-n), minmax(0, 1fr)) !important; align-items: center; pointer-events: none; }
[${STEPS}]${id} [${NAMES}] > * { width: auto !important; min-width: 0 !important; margin: 0 !important; display: grid !important; place-items: center !important; transform: none !important; }
[${STEPS}]${id} [${NAMES}] > *, [${STEPS}]${id} [${NAMES}] > * * { font-size: ${px(14)} !important; line-height: 1.2 !important; letter-spacing: 0 !important; text-transform: capitalize !important; font-weight: 550 !important; color: rgba(255,255,255,.8) !important; opacity: 1 !important; }
[${STEPS}]${id} [${NAMES}] > [${NOW}], [${STEPS}]${id} [${NAMES}] > [${NOW}] * { color: #15171f !important; font-weight: 650 !important; }
`;
}
