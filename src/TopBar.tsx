import { openBattery } from './barMenus';
import { BatterySign, batteryCss, batteryName, useBattery } from './battery';
import { Sign } from './signs';
import { Focusable, Navigation, Router } from '@decky/ui';
import { ReactNode, useEffect, useRef } from 'react';
import { classesOf } from './classes';
import { Icon } from './Icon';
import { IconName } from './icons';
import { useProgress } from './downloads';
import { openDownloads } from './pages';
import { openDrop, powerRows } from './DropMenu';
import { report } from './report';
import { along, shownTabs, strayed, toGames, watchBumpers } from './tabs';
import { REVEAL } from './settingsPage';
import { useSettings } from './settings';
import { usePoll } from './steam';

/*
 * The bar over Home: Power and Settings on the left, the pages in the middle, and on the right what Steam's own bar shows. Steam's bar stays
 * where it is, unseen, and is read once a second, so its icons keep up to date and still do what they did when pressed.
 */

interface Piece { x: number; y: number; w: number; h: number; html?: string; text?: string; size?: number; turn?: string }
/** A `pad` is a controller with its battery; a `face` is your picture. */
export interface Item { kind: 'icon' | 'pad' | 'face'; w: number; h: number; pieces: Piece[]; src?: string; opens: boolean; left: number; at: number }
/** Steam's search button is left out, and its network icon is drawn afresh, larger and clearer. */
export interface Status { time: string; before: Item[]; after: Item[] }

const CLOCK = /\d{1,2}[:.]\d{2}(\s*[^\d\s]{1,5}\.?(\s?m\.?)?)?/i;
const headerOf = (doc: Document) => doc.querySelector<HTMLElement>(`:is(#header, ${classesOf('bars')?.('Header') ?? '#header'})`);

const DRAWN = ['fill', 'stroke', 'stroke-width', 'opacity', 'color', 'display', 'transform', 'transform-origin', 'transform-box', 'rotate', 'scale', 'translate'];

/** How much Steam turns or stretches something, by itself or through a box around it: an upright battery is a lying one, turned. */
function turnOf(el: Element, header: Element, win: Window): DOMMatrix {
  const Matrix = (win as any).DOMMatrix as typeof DOMMatrix;
  let all = new Matrix();
  for (let e: Element | null = el; e && e !== header; e = e.parentElement) {
    const s = win.getComputedStyle(e) as any;
    const own = [s.rotate && s.rotate !== 'none' ? `rotate(${s.rotate})` : '', s.scale && s.scale !== 'none' ? `scale(${s.scale.trim().split(/\s+/).join(',')})` : '', s.transform !== 'none' ? s.transform : ''].filter(Boolean).join(' ');
    if (own) all = new Matrix(own).multiply(all);
  }
  return all;
}
/** Where a copy goes: its size before it is turned, around the same middle, and then turned the same way. */
function placed(el: Element, header: Element, win: Window, left: number, top: number, k: number) {
  const box = el.getBoundingClientRect();
  const s = win.getComputedStyle(el);
  const w = (el as HTMLElement).offsetWidth ?? (parseFloat(s.width) || box.width), h = (el as HTMLElement).offsetHeight ?? (parseFloat(s.height) || box.height);
  const m = turnOf(el, header, win);
  const n = (x: number) => Math.round(x * 1000) / 1000;
  return {
    x: n((box.left + box.width / 2 - left) * k - w / 2), y: n((box.top + box.height / 2 - top) * k - h / 2), w: n(w), h: n(h),
    turn: `matrix(${[m.a * k, m.b * k, m.c * k, m.d * k].map(n).join(',')},0,0)`,
  };
}

/** A copy that looks the same outside Steam's bar, where rules that depend on their place no longer reach it. */
function copyOf(el: Element, win: Window): string {
  const copy = el.cloneNode(true) as Element;
  const from = [el, ...el.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((to, i) => {
    const s = win.getComputedStyle(from[i]);
    if (!to.closest('svg')) to.removeAttribute('id'); // inside a drawing, masks and gradients are found by it
    to.setAttribute('style', DRAWN.map((p) => `${p}:${s.getPropertyValue(p)}`).join(';')
      + (i ? '' : ';position:static;width:100%;height:100%;margin:0;transform:none;rotate:none;scale:none;translate:none'));
    if (to.tagName.toLowerCase() !== 'svg' && !i) to.removeAttribute('class');
  });
  return copy.outerHTML;
}

const LOOK = ['display', 'position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'box-sizing', 'margin', 'padding', 'flex', 'flex-direction',
  'align-items', 'align-self', 'justify-content', 'gap', 'background', 'border', 'border-radius', 'box-shadow', 'overflow', 'transform', 'transform-origin',
  'transform-box', 'rotate', 'scale', 'translate', 'order', 'writing-mode', 'aspect-ratio', 'z-index', 'clip-path', 'mask', 'fill', 'stroke', 'stroke-width', 'opacity', 'color', 'font-size', 'line-height', 'visibility'];
/** The same for something built from several boxes, such as a battery with its level drawn as a box of its own. */
function wholeCopyOf(el: Element, win: Window): string {
  const copy = el.cloneNode(true) as Element;
  const from = [el, ...el.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((to, i) => {
    const s = win.getComputedStyle(from[i]);
    const drawn = !!from[i].parentElement?.closest('svg'); // parts of a drawing keep their own coordinates
    if (!to.closest('svg')) { to.removeAttribute('id'); to.removeAttribute('tabindex'); to.removeAttribute('class'); }
    to.setAttribute('style', (drawn ? DRAWN : LOOK).map((p) => `${p}:${s.getPropertyValue(p)}`).join(';')
      + (i ? '' : ';position:absolute;left:0;top:0;right:auto;bottom:auto;margin:0;background:none;box-shadow:none;transform:none;rotate:none;scale:none;translate:none'));
  });
  return copy.outerHTML;
}

/** The largest box in Steam's bar that holds these things and nothing else. */
function boxAround(list: { el: Element }[], header: Element): Element {
  const all = parts(header as HTMLElement).map((p) => p.el);
  const mine = new Set(list.map((p) => p.el));
  let box = list[0].el;
  while (box.parentElement && box.parentElement !== header && all.every((el) => mine.has(el) || !box.parentElement!.contains(el))) box = box.parentElement;
  return box;
}

/** What can be pressed in Steam's bar, for something shown in it. */
function pressable(el: Element, header: Element): HTMLElement | null {
  const hit = el.closest<HTMLElement>('button, a, [role="button"], [tabindex], .Focusable');
  return hit && hit !== header && header.contains(hit) ? hit : null;
}

const painted = (el: Element, win: Window) => /url\(["']?([^"')]+)/.exec(win.getComputedStyle(el).backgroundImage)?.[1];
const isPicture = (el: Element) => el.tagName.toLowerCase() !== 'svg';

/** Artwork of a game: Steam also shows what is downloading as a small picture in its bar, right beside yours. */
const GAMEART = /customimages|librarycache|store_item_assets|\/images\/apps\/|\/apps\/\d+\/|\/assets\/\d+|library_(600|capsule|hero)|(header|capsule|hero|logo)[\w-]*\.(jpg|jpeg|png|webp)/i;
/** How likely an address is your own picture. */
const mine = (src = '') => (/avatar/i.test(src) ? 2 : GAMEART.test(src) ? 0 : 1);

/** Your picture, and not the frame that Steam may lay over it: by its address, or else the smaller one. */
function faceOf(list: { el: Element; text: string; box: DOMRect }[], win: Window): string | undefined {
  const all = list.filter((p) => !p.text && isPicture(p.el)).map((p) => ({ src: (p.el as HTMLImageElement).currentSrc || (p.el as HTMLImageElement).src || painted(p.el, win) || '', size: p.box.width * p.box.height }));
  all.sort((a, b) => mine(b.src) - mine(a.src) || a.size - b.size);
  return (all.find((p) => /avatar/i.test(p.src) && !/frame/i.test(p.src)) ?? all.find((p) => !/frame/i.test(p.src)) ?? all[0])?.src || undefined;
}

/** Green, yellow or red in an icon: that is how full a battery is. */
function coloured(el: Element, win: Window): boolean {
  return [el, ...el.querySelectorAll('*')].some((x) => {
    const s = win.getComputedStyle(x);
    return [s.fill, s.stroke, s.backgroundColor].some((c) => {
      const [r, g, b, a = 1] = (c.match(/^rgb/) ? c.match(/[\d.]+/g) ?? [] : []).map(Number);
      return a > 0.3 && Math.max(r, g, b) - Math.min(r, g, b) > 90;
    });
  });
}

function parts(header: HTMLElement) {
  const win = header.ownerDocument.defaultView!;
  const seen = (el: Element) => { const b = el.getBoundingClientRect(); return b.width > 3 && b.height > 3 && win.getComputedStyle(el).visibility !== 'hidden'; };
  const pictures = Array.from(header.querySelectorAll('*')).filter((el) => !el.parentElement?.closest('svg') && (/^(svg|img)$/i.test(el.tagName) || painted(el, win)) && seen(el));
  const texts: { el: Element; text: string; box: DOMRect }[] = [];
  const walk = header.ownerDocument.createTreeWalker(header, 4 /* text */);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent?.trim();
    const el = n.parentElement!;
    if (!text || el.closest('svg, style') || !seen(el)) continue;
    const range = header.ownerDocument.createRange();
    range.selectNodeContents(n);
    texts.push({ el, text, box: range.getBoundingClientRect() });
  }
  return [...pictures.map((el) => ({ el, text: '', box: el.getBoundingClientRect() })), ...texts].sort((a, b) => a.box.left - b.box.left);
}

/** The clock, your picture, an icon or other words. */
function sortOf(part: ReturnType<typeof parts>[number]): 'clock' | 'face' | 'icon' | 'text' {
  if (part.text) return CLOCK.test(part.text) || /^[ap]\.?\s?m\.?$/i.test(part.text) ? 'clock' : 'text';
  return isPicture(part.el) ? 'face' : 'icon';
}

/**
 * Things that touch, or belong to the same button, are one item: the controller and its battery, a picture and its frame.
 * The clock is always an item of its own, however close your picture is to it.
 */
function groups(header: HTMLElement) {
  const all: { list: ReturnType<typeof parts>; right: number; hit: HTMLElement | null; sort: string }[] = [];
  for (const part of parts(header)) {
    const hit = pressable(part.el, header);
    const sort = sortOf(part);
    const last = all[all.length - 1];
    const over = last && part.box.left < last.right - 1;
    const fits = last && (sort === last.sort || (sort !== 'clock' && last.sort !== 'clock' && (over || (sort !== 'face' && last.sort !== 'face'))));
    const near = last && part.box.left - last.right < part.box.height * 0.45;
    if (last && fits && ((hit && hit === last.hit) || (near && (!hit || !last.hit || part.box.left < last.right - 4)))) {
      last.list.push(part); last.right = Math.max(last.right, part.box.right); last.hit ??= hit;
      if (sort === 'face') last.sort = sort;
    } else all.push({ list: [part], right: part.box.right, hit, sort });
  }
  return all;
}

function readHeader(header: HTMLElement): Status {
  const win = header.ownerDocument.defaultView!;
  let time = '', timeAt = Infinity;
  const items: Item[] = [];
  const boxes = new Map<Item, Piece>();
  // On a web page such as the Store the browser's buttons and address stand before the search field. They are still there for a moment after
  // going back, and passed for controllers.
  const field = header.querySelector('input'), search = field?.parentElement;
  const ofBrowser = (el: Element) => !!field && !!search && search !== header && !search.contains(el) && !!(el.compareDocumentPosition(field) & 4 /* comes before it */);
  groups(header).forEach(({ list, hit }, at) => {
    // Steam keeps signs it doesn't show, such as a second search icon, in their place; one would pass for a controller.
    if (list.every((p) => win.getComputedStyle(p.el).opacity === '0')) return;
    if (list.every((p) => ofBrowser(p.el))) return;
    if (list.every((p) => p.text)) {
      const clock = CLOCK.exec(list.map((p) => p.text).join(' '));
      if (clock && !time) { time = clock[0].trim(); timeAt = list[0].box.left; }
      return; // other words, such as the name of the page, have no place on Home
    }
    const left = Math.min(...list.map((p) => p.box.left)), top = Math.min(...list.map((p) => p.box.top));
    const w = Math.max(...list.map((p) => p.box.right)) - left, h = Math.max(...list.map((p) => p.box.bottom)) - top;
    if (h > win.innerHeight * 0.15 || w > win.innerWidth * 0.25) return;
    // Every icon at one height, whatever size Steam draws it in its own bar.
    const k = (20 * Math.min(win.innerWidth / 1280, win.innerHeight / 720)) / h;
    const size = (n: number) => Math.round(n * k * 10) / 10;
    const src = faceOf(list, win);
    const box = boxAround(list, header);
    const whole = list.every((p) => box.contains(p.el));
    const item: Item = {
      at, left, w: size(w), h: size(h), opens: !!hit, src,
      kind: src ? 'face' : (whole ? [box] : list.map((p) => p.el)).some((el) => coloured(el, win)) ? 'pad' : 'icon',
      pieces: src ? [] : list.map((p) => ({
        ...(p.text
          ? { x: size(p.box.left - left), y: size(p.box.top - top), w: size(p.box.width), h: size(p.box.height), text: p.text, size: size(parseFloat(win.getComputedStyle(p.el).fontSize)) }
          : { ...placed(p.el, header, win, left, top, k), html: copyOf(p.el, win) }),
      })),
    };
    items.push(item);
    if (!whole) return;
    boxes.set(item, { ...placed(box, header, win, left, top, k), html: wholeCopyOf(box, win) });
    if (item.kind === 'pad') report('Controller icon', [box, ...box.querySelectorAll('*')].slice(0, 14).map((e) => {
      const q = e.getBoundingClientRect(), c = win.getComputedStyle(e) as any;
      return `${e.tagName.toLowerCase()} ${Math.round(q.width)}x${Math.round(q.height)}${c.transform !== 'none' ? ` ${c.transform}` : ''}${c.rotate && c.rotate !== 'none' ? ` ${c.rotate}` : ''}`;
    }).join(', '));
  });
  // More than one picture: only yours belongs in the bar. If the addresses don't tell, yours is the last one.
  const faces = items.filter((i) => i.kind === 'face');
  if (faces.length) {
    const me = faces.reduce((a, b) => (mine(b.src) >= mine(a.src) ? b : a));
    faces.forEach((x) => { if (x !== me) items.splice(items.indexOf(x), 1); });
    if (faces.length > 1) report('Pictures in the bar', faces.map((x) => `${x === me ? 'yours' : 'other'} ${mine(x.src)} ${(x.src ?? '').slice(-48)}`).join(', '));
  }
  // Your picture belongs after the clock, also when no clock was found.
  const before = items.filter((i) => i.left < timeAt && i.kind !== 'face');
  // Search comes first and the network last. Between them are controllers and batteries, also when a battery shows no colour.
  // A device with a battery of its own shows that one after the network. A battery's level is a drawing within the drawing.
  const end = before[before.length - 1], level = (x?: Item) => !!x && (x.kind === 'pad' || /<svg[^]*<svg/i.test(x.pieces.map((p) => p.html ?? '').join('')));
  const net = before.length - ((window as any).SystemPowerStore?.m_bHasBattery && level(end) ? 2 : 1);
  before.splice(net + 1); // that battery is drawn afresh as well (battery.tsx)
  before.forEach((x, i) => { if (x.kind === 'icon' && i > 0 && i !== net) x.kind = 'pad'; });
  before.forEach((x) => { const all = boxes.get(x); if (x.kind === 'pad' && all) x.pieces = [all]; });
  return { time, before: before.filter((x) => x.kind !== 'icon'), after: items.filter((i) => i.left >= timeAt || i.kind === 'face') };
}

const ownTime = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function Mirrored({ item, press }: { item: Item; press: () => void }) {
  const inside = item.kind === 'pad' && !item.pieces.length ? <Icon name="gamepad" /> : item.kind === 'face' ? <img src={item.src} alt="" draggable={false} /> : (
    <div className="scs-tb-copy" style={{ width: item.w, height: item.h }}>
      {item.pieces.map((p, i) => (p.html
        ? <span key={i} style={{ left: p.x, top: p.y, width: p.w, height: p.h, transform: p.turn }} dangerouslySetInnerHTML={{ __html: p.html }} />
        : <span key={i} style={{ left: p.x, top: p.y, height: p.h, lineHeight: `${p.h}px`, fontSize: p.size }}>{p.text}</span>))}
    </div>
  );
  return item.opens
    ? <Focusable noFocusRing className={`scs-tb-item scs-tb-${item.kind} scs-tb-go`} focusClassName="scs-focus" onActivate={press} onOKActionDescription="Select">{inside}</Focusable>
    : <div className={`scs-tb-item scs-tb-${item.kind}`}>{inside}</div>;
}

function Round({ icon, label, open }: { icon: IconName; label: string; open: (el: HTMLElement) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Focusable noFocusRing ref={ref} className="scs-tb-round scs-tb-go" focusClassName="scs-focus" aria-label={label}
      onActivate={() => { try { open(ref.current!); } catch (e) { console.error(`[Scarlett Shell] ${label}:`, e); } }} onOKActionDescription={label}>
      <Icon name={icon} />
    </Focusable>
  );
}

const UP = 9;
const DOWN = 10;
const LEFT = 11;
const RIGHT = 12;


function Plain({ icon, label, open, children }: { icon?: IconName; label: string; open: (el: HTMLElement) => void; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Focusable noFocusRing ref={ref} className="scs-tb-item scs-tb-plain scs-tb-go" focusClassName="scs-focus" aria-label={label}
      onActivate={() => { try { open(ref.current!); } catch (e) { console.error(`[Scarlett Shell] ${label}:`, e); } }} onOKActionDescription={label}>
      {icon && <Icon name={icon} />}
      {children}
    </Focusable>
  );
}

export const settingsPage = () => Navigation.Navigate('/settings');
/** One page of Steam's Settings. */
export function settingsAt(page: string) {
  const steam = (Router.WindowStore?.GamepadUIMainWindowInstance as any)?.Navigator;
  if (typeof steam?.Settings === 'function') steam.Settings(page);
  else settingsPage();
}
export const connections = () => settingsAt('Internet');

/** Opens Steam's Settings; the page spreads out from the button. */
export function openSettings(el: HTMLElement, go: () => void = settingsPage) {
  const box = el.getBoundingClientRect();
  const page = el.ownerDocument.documentElement;
  page.style.setProperty('--scs-x', `${box.left + box.width / 2}px`);
  page.style.setProperty('--scs-y', `${box.top + box.height / 2}px`);
  page.setAttribute(REVEAL, 'on');
  setTimeout(() => { if (page.hasAttribute(REVEAL)) page.setAttribute(REVEAL, 'done'); }, 700);
  go();
}
export function openPower(el: HTMLElement, centre = false) {
  const rows = powerRows(el);
  if (rows.length > 1) openDrop(el, rows, { centre });
  else (Navigation.OpenPowerMenu as any)?.(el, () => {});
}

/** How far the current download is, around its icon. */
export const Ring = ({ part, held }: { part: number; held: boolean }) => (
  <svg className={`scs-loop${held ? ' scs-held' : ''}`} viewBox="0 0 40 40" data-part={part}>
    <circle cx="20" cy="20" r="17.5" /><circle className="scs-loop-part" cx="20" cy="20" r="17.5" pathLength="100" strokeDasharray={`${part} 100`} />
  </svg>
);

/** What Steam's own bar shows right now. */
export function readStatus(doc: Document = document): Status {
  try {
    const header = headerOf(doc);
    if (!header) return { time: ownTime(), before: [], after: [] };
    const found = readHeader(header);
    report('Top bar', `${found.before.length} + ${found.after.length} items, clock ${found.time ? 'from Steam' : 'own'}`);
    return { ...found, time: found.time || ownTime() };
  } catch (e) {
    report('Top bar', String(e));
    return { time: ownTime(), before: [], after: [] };
  }
}
/** Presses something in Steam's bar. Looked up again each time: Steam may have rebuilt it since. */
export function press(doc: Document, at: number) {
  const header = headerOf(doc);
  if (header) groups(header)[at]?.hit?.click();
}

export function TopBar({ here = 'Home' }: { here?: string }) {
  const { topBar, tabStrip, tabsHidden, powerButton, settingsButton } = useSettings();
  const battery = useBattery();
  const ref = useRef<HTMLDivElement>(null);
  const status = usePoll<Status>(() => readStatus(ref.current?.ownerDocument), 1000);
  const online = usePoll(() => navigator.onLine !== false, 2000);
  const progress = useProgress();
  const homeOf = () => ref.current?.closest<HTMLElement>('.scs-home');
  useEffect(() => { const home = topBar && tabStrip && homeOf(); return home ? watchBumpers(home) : undefined; }, [topBar, tabStrip]);
  const tabs = tabStrip ? shownTabs(tabsHidden, here) : [];
  if (!topBar) return null;
  /**
   * Nothing is above this bar but Steam's own, unseen one, so up stays here. Down goes to the selected game, left and right
   * along the buttons at the sides.
   * Steam takes any answer but `false` to mean that the direction has been dealt with.
   */
  const direction = (e: any): boolean => {
    const button = e?.detail?.button;
    if (button === LEFT || button === RIGHT) return along(ref.current, button === LEFT ? -1 : 1, e.target);
    return button === UP || (button === DOWN && toGames(homeOf()));
  };
  return (
    <Focusable ref={ref} className="scs-topbar" flow-children="row" onGamepadDirection={direction as any}
      onCancelButton={(() => toGames(homeOf())) as any} onCancelActionDescription={here === 'Downloads' ? 'Back' : 'Back to games'}>
      <div className="scs-tb-side">{powerButton && <Round icon="power" label="Power" open={openPower} />}{settingsButton && <Round icon="settings" label="Settings" open={openSettings} />}</div>
      {tabs.length > 0 && <div className="scs-tabs">
        <Sign of="lb" className="scs-bumper" />
        {tabs.map((t) => (
          <Focusable key={t.label} noFocusRing className={`scs-tab${t.label === here ? ' scs-here' : ''}`} focusClassName="scs-focus" aria-label={t.label}
            onActivate={() => { try { if (t.label !== here) t.open(); else toGames(homeOf()); } catch (e) { console.error(`[Scarlett Shell] ${t.label}:`, e); } }}
            onGamepadFocus={() => strayed(homeOf())}
            onOKActionDescription={t.label !== here ? `Open ${t.label}` : 'Back'}>
            {t.label === 'Downloads' && progress && <Ring part={progress.part} held={progress.held} />}
            <Icon name={t.icon} />
          </Focusable>
        ))}
        <Sign of="rb" className="scs-bumper" />
      </div>}
      <div className="scs-tb-side scs-tb-end">
      {status.before.map((x, i) => <Mirrored key={`b${i}`} item={x} press={() => press(ref.current!.ownerDocument, x.at)} />)}
      {progress && !tabs.some((t) => t.label === 'Downloads') && <Plain icon="download" label="Downloads" open={openDownloads}><Ring part={progress.part} held={progress.held} /></Plain>}
      <Plain icon={online ? 'wifi' : 'nowifi'} label="Connections" open={(el) => openSettings(el, connections)} />
      {battery && !tabsHidden.includes('Battery') && <Plain label={batteryName(battery)} open={openBattery}><BatterySign b={battery} /></Plain>}
      <div className="scs-tb-time">{status.time}</div>
      {status.after.map((x, i) => <Mirrored key={`a${i}`} item={x} press={() => press(ref.current!.ownerDocument, x.at)} />)}
      </div>
    </Focusable>
  );
}

export const topBarCss = `${batteryCss}
/* Steam's bar is only hidden from view while this one is there, and comes back if the selection ever ends up in it. */
body:has(.scs-topbar):not(:has(#header .gpfocus)) #header:not(#scs):not(#scs) { opacity: 0 !important; pointer-events: none !important; }
body:has(#header .gpfocus) .scs-topbar { visibility: hidden; }
.scs-topbar { position: absolute; z-index: 4; top: 0; left: 0; right: 0; display: flex; align-items: center; gap: 1em; padding: 1.6em 2.4em 1.2em;
  box-sizing: border-box; color: #fff; background: rgb(var(--scs-page, 28 28 28) / var(--scs-bar, 0)); animation: scs-in .15s ease-out; }
.scs-tb-side { flex: 1 1 0; display: flex; align-items: center; gap: 1em; } .scs-tb-end { justify-content: flex-end; }
.scs-tabs { flex: none; display: flex; align-items: center; gap: 2em; }
.scs-bumper { min-width: 2.4em; padding: .25em .5em; box-sizing: border-box; text-align: center; font-size: 1.3em; font-weight: 700; line-height: 1.3; border: .14em solid currentColor; border-radius: .55em; opacity: .9;
  filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }
.scs-tab { position: relative; width: 4em; height: 4em; border-radius: 50%; display: grid; place-items: center; cursor: pointer; transition: background-color .12s, color .12s, transform .12s ease-out; }
.scs-tab svg { width: var(--scs-mark, 2.5em); height: var(--scs-mark, 2.5em); opacity: var(--scs-lit, .65); filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); transition: opacity .12s; }
.scs-tab.scs-focus { background: var(--scs-select); color: var(--scs-on-select); transform: scale(1.08); box-shadow: var(--scs-select-rim); }
/* By way of a variable: a rule with :has( that ends in "svg" is checked again for every picture of the page as the selection moves. */
.scs-tab.scs-focus, .scs-tabs:not(:has(.scs-focus)) .scs-here { --scs-lit: 1; } .scs-tab.scs-focus svg { filter: none; }
/* The dot under the page you are on. */
.scs-tab::after { content: ""; position: absolute; left: 50%; bottom: -.95em; width: .6em; height: .6em; margin-left: -.3em; border-radius: 50%; background: #fff; opacity: 0; transition: opacity .12s; }
.scs-tab.scs-focus::after, .scs-tabs:not(:has(.scs-focus)) .scs-here::after { opacity: 1; }
.scs-tab .scs-loop, .scs-tb-plain .scs-loop { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 1; filter: none; }
.scs-loop circle { fill: none; stroke: rgba(255,255,255,.2); stroke-width: 3; } .scs-loop .scs-loop-part { stroke: var(--scs-accent); stroke-linecap: round; transform: rotate(-90deg); transform-origin: center; transition: stroke-dasharray .4s linear; }
.scs-loop[data-part="0"] .scs-loop-part { opacity: 0; } .scs-loop.scs-held .scs-loop-part { opacity: .45; }
.scs-focus > .scs-loop .scs-loop-part { stroke: currentColor; }
.scs-tab:has(.scs-loop) { --scs-mark: 2em; } .scs-tb-plain:has(.scs-loop) { --scs-mark: 2em; position: relative; width: 4em; min-width: 0; }
.scs-tb-time { margin: 0 .5em; font-size: 1.6em; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; text-shadow: 0 1px 4px rgba(0,0,0,.5); }
.scs-tb-round { flex: none; width: 4em; height: 4em; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: rgba(255,255,255,.14); backdrop-filter: blur(12px); transition: background-color .12s, color .12s, transform .12s ease-out; }
.scs-tb-round svg { width: 2.2em; height: 2.2em; }
.scs-tb-round:hover { background: rgba(255,255,255,.24); }
.scs-tb-round.scs-focus { background: var(--scs-select); color: var(--scs-on-select); transform: scale(1.08); box-shadow: var(--scs-select-rim); }
.scs-tb-item { flex: none; min-width: 4em; height: 4em; border-radius: min(2em, var(--scs-pill-r, 99px)); box-sizing: border-box; display: grid; place-items: center; cursor: pointer; }
.scs-tb-item.scs-focus { background: rgba(255,255,255,.14); box-shadow: 0 0 0 .25em var(--scs-accent); }
.scs-tb-item > svg { width: 2.4em; height: 2.4em; filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }
.scs-tb-plain.scs-focus { background: var(--scs-select); color: var(--scs-on-select); box-shadow: var(--scs-select-rim); }
.scs-tb-plain > svg:not(.scs-loop) { width: var(--scs-mark, 2.5em); height: var(--scs-mark, 2.5em); }
.scs-tb-plain.scs-focus > svg { filter: none; }
.scs-tb-face img { width: 4em; height: 4em; border-radius: 50%; object-fit: cover; display: block; }
.scs-tb-copy { position: relative; } .scs-tb-copy > span { position: absolute; display: block; white-space: nowrap; font-weight: 500; }
.scs-tb-copy svg { filter: drop-shadow(0 1px 3px rgba(0,0,0,.45)); }
`;
