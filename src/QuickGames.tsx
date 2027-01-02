import { Focusable, Navigation, QuickAccessTab } from '@decky/ui';
import { Component, ReactElement, ReactNode, createElement, isValidElement, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Brightness, brightnessCss } from './Brightness';
import { classesOf } from './classes';
import { Gpu, gpuCss } from './Gpu';
import { LightsTile, lightsCss } from './LightsTile';
import { useLights } from './lights';
import { left, useDownloads } from './downloads';
import { openDownloads } from './pages';
import { Picture } from './Picture';
import { ringOut } from './quickTiles';
import { report } from './report';
import { getSettings, useSettings } from './settings';
import { Game, ago, artFor, gameById, play, recentGames, runningIds, usePoll } from './steam';

/*
 * Your last games, and what is downloading, on Steam's own Quick settings page. Decky lets plugins change the pages of Quick Access;
 * the rows are then moved into the list that Steam scrolls, so that they move with it and lie in the same column.
 */
const TITLE = 'data-scs-qtitle';

function Row({ game, note, run, action }: { game?: Game; note: string; run: () => void; action: string }) {
  const { glow, animations } = useSettings();
  const art = useMemo(() => (game ? artFor(game).wide : []), [game?.appid]);
  const press = () => { try { Navigation.CloseSideMenus(); } catch { /* the game or page closes it as well */ } run(); };
  return (
    <Focusable noFocusRing className={`scs-q-row${glow ? ' scs-q-lit' : ''}${animations ? '' : ' scs-still'}`} focusClassName="scs-focus" onActivate={press} onOKActionDescription={action}>
      {glow && <Picture className="scs-q-glow" sources={art} />}
      <div className="scs-q-art"><Picture sources={art} /></div>
      <div className="scs-q-text"><b>{game?.name ?? ''}</b><span>{note}</span></div>
    </Focusable>
  );
}

function Games({ heading }: { heading: string }) {
  const games = usePoll(() => { const live = runningIds(); return recentGames(6).map((g) => ({ g, live: live.includes(g.appid) })).sort((a, b) => Number(b.live) - Number(a.live)).slice(0, 3); }, 2500);
  if (!games.length) return null;
  return <>
    {games.map(({ g, live }) => <Row key={g.appid} game={g} note={live ? 'Running' : ago(g.lastPlayed)} action={live ? 'Back to game' : 'Play'} run={() => play(g)} />)}
    {heading && <div className="scs-q-head">{heading}</div>}
  </>;
}

function Download() {
  const { now } = useDownloads();
  const game = useMemo(() => (now ? gameById(now.appid) : null), [now?.appid]);
  if (!now) return null;
  const note = [`${Math.floor(Math.max(0, Math.min(1, now.part)) * 100)}%`, now.state || left(now.left)].filter(Boolean).join(' · ');
  return <><div className="scs-q-head">Downloading</div><Row game={game ?? undefined} note={note} action="Downloads" run={openDownloads} /></>;
}

/** The box that holds all of the page's sections, and the title above it. */
function placeIn(panels: Element[]): { list: Element; title: HTMLElement | null } | null {
  const field = classesOf('dialog')?.('Field');
  const rows = field ? panels.flatMap((p) => [...(p.matches(field) ? [p] : []), ...Array.from(p.querySelectorAll(field))]) : [];
  if (rows.length < 2) return null;
  let list: Element | null = rows[0].parentElement;
  const around = panels[0].parentElement!; // the page may be several sections side by side
  while (list && list !== around && !rows.every((r) => list!.contains(r))) list = list.parentElement;
  if (!list || !around.contains(list)) return null;
  const panel = panels[0];
  const known = classesOf('quick')?.('Title');
  const first = rows[0].getBoundingClientRect();
  // The page's title is the first words above the list, or outside this page altogether.
  const card = panel.closest('[data-scs-float="card"]') ?? panel.parentElement ?? panel;
  // Other pages may be there as well, out of sight, with titles of their own.
  const seen = (x: Element) => { const b = x.getBoundingClientRect(); return b.width > 20 && b.height > 6 && x.ownerDocument.defaultView!.getComputedStyle(x).visibility !== 'hidden'; };
  const top = Math.min(first.top, ...rows.map((r) => r.getBoundingClientRect()).filter((b) => b.height > 4).map((b) => b.top));
  const title = (known && Array.from(card.querySelectorAll<HTMLElement>(known)).find(seen)) || Array.from(card.querySelectorAll<HTMLElement>('div, h1, h2, h3, span'))
    .filter((x) => !x.contains(list!) && !rows.some((r) => r.contains(x)) && !x.closest('.scs-quick, [data-scs-untitled]') && seen(x)
      && Array.from(x.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim()) && x.getBoundingClientRect().top < top - 8).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] || null;
  return { list, title };
}

function Extras({ children }: { children: ReactNode }) {
  const { floatQuick, steamMenu, quickGames, quickDownload, quickBright, lights } = useSettings(), lit = useLights().there && lights;
  const on = steamMenu && floatQuick && (quickGames || quickDownload || quickBright || lit);
  const mark = useRef<HTMLSpanElement>(null), last = useRef<HTMLSpanElement>(null);
  const [boxes, setBoxes] = useState<{ top: HTMLElement; mid: HTMLElement; end: HTMLElement; title: string } | null>(null);
  useLayoutEffect(() => {
    if (!on) return;
    const doc = mark.current!.ownerDocument, win = doc.defaultView!;
    const make = (name: string) => { const x = doc.createElement('div'); x.className = `scs-quick ${name}`; return x; };
    const top = make('scs-q-top'), mid = make('scs-q-mid'), end = make('scs-q-end');
    // As wide as the volume above it, whose sides are found out a little later.
    let above: HTMLElement | null = null;
    const sides = () => ['--scs-bl', '--scs-br'].forEach((n) => { const v = above?.style.getPropertyValue(n) ?? ''; if (mid.style.getPropertyValue(n) !== v) mid.style.setProperty(n, v); });
    const beside2 = new (win as any).MutationObserver(sides);
    let title: HTMLElement | null = null, words = '', shown = false;
    // Steam builds the page in steps, and may build it anew.
    const place = () => {
      const panels: Element[] = [];
      for (let x = mark.current?.nextElementSibling; x && x !== last.current; x = x.nextElementSibling) if (x !== top && x !== end) panels.push(x);
      const found = panels.length ? placeIn(panels) : null;
      if (!found) return;
      const beside = found.list === mark.current!.parentElement;
      if (top.parentElement !== found.list) { if (beside) mark.current!.after(top); else found.list.prepend(top); }
      // The first slider of the page is the volume.
      const field = classesOf('dialog')?.('Field'), row = field ? found.list.querySelector('[role="slider"]:not(.scs-q-bright)')?.closest(field)?.parentElement ?? null : null;
      if (row && row !== found.list && (row !== above || mid.previousElementSibling !== row)) { above = row; row.after(mid); beside2.disconnect(); beside2.observe(row, { attributes: true, attributeFilter: ['style'] }); sides(); }
      if (end.parentElement !== found.list) { if (beside) last.current!.before(end); else found.list.append(end); }
      if (found.title !== title) { title?.removeAttribute(TITLE); title = found.title; words = title?.textContent?.trim() ?? ''; }
      // Pages may share one title: only while it is this page's own, and this page is the one you see.
      const mine = !!title && quickGames && title.textContent?.trim() === words && found.list.getClientRects().length > 0;
      if (title && title.hasAttribute(TITLE) !== mine) { if (mine) title.setAttribute(TITLE, 'Jump back in'); else title.removeAttribute(TITLE); }
      if (!shown || (words && mine)) setBoxes((b) => (b?.top === top && b.title === words ? b : { top, mid, end, title: words }));
      if (!shown) { shown = true; report('Quick Access games', title ? 'shown' : 'shown, title not found'); }
    };
    place();
    const watch = new (win as any).MutationObserver(place);
    watch.observe(mark.current!.closest('[data-scs-quick]') ?? mark.current!.parentElement!, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    return () => { watch.disconnect(); beside2.disconnect(); title?.removeAttribute(TITLE); setBoxes(null); setTimeout(() => { top.remove(); mid.remove(); end.remove(); }, 0); };
  }, [on, quickGames]);

  return <>
    <span ref={mark} style={{ display: 'none' }} />
    {children}
    <span ref={last} style={{ display: 'none' }} />
    {on && boxes && quickGames && createPortal(<Games heading={boxes.title} />, boxes.top)}
    {on && boxes && quickBright && createPortal(<Brightness />, boxes.mid)}
    {on && boxes && lit && createPortal(<LightsTile />, boxes.end)}
    {on && boxes && quickDownload && createPortal(<Download />, boxes.end)}
  </>;
}

/** The Performance page: the graphics card stands before Steam's own rows. */
function Front({ children }: { children: ReactNode }) {
  const { floatQuick, steamMenu, quickGpu } = useSettings();
  const on = steamMenu && floatQuick && quickGpu;
  const mark = useRef<HTMLSpanElement>(null), last = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!on) return;
    const doc = mark.current!.ownerDocument, own = doc.createElement('div');
    own.className = 'scs-quick scs-q-top scs-q-gpu';
    const place = () => {
      const panels: Element[] = [];
      for (let x = mark.current?.nextElementSibling; x && x !== last.current; x = x.nextElementSibling) if (x !== own) panels.push(x);
      const found = panels.length ? placeIn(panels) : null;
      if (!found) return;
      if (own.parentElement !== found.list) { if (found.list === mark.current!.parentElement) mark.current!.after(own); else found.list.prepend(own); }
      setBox(own);
    };
    place();
    const watch = new (doc.defaultView as any).MutationObserver(place);
    watch.observe(mark.current!.closest('[data-scs-quick]') ?? mark.current!.parentElement!, { childList: true, subtree: true });
    return () => { watch.disconnect(); setBox(null); setTimeout(() => own.remove(), 0); };
  }, [on]);
  return <><span ref={mark} style={{ display: 'none' }} />{children}<span ref={last} style={{ display: 'none' }} />{on && box && createPortal(<Gpu />, box)}</>;
}

/** Whatever goes wrong with the rows, Steam's page stays. */
class Safe extends Component<{ page: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: Error) { report('Quick Access games', String(e)); }
  render() { return this.state.failed ? this.props.page : this.props.children; }
}

/**
 * Decky hands over Steam's page wrapped in a function that is new every time, for which React would build the page afresh and lose
 * the selection. That wrapper does nothing but pass its properties on, so its answer can be used instead.
 */
function steady(page: any): ReactNode {
  try {
    if (typeof page?.type === 'function' && !page.type.prototype?.isReactComponent && String(page.type).length < 90 && /createElement|=>/.test(String(page.type))) {
      const inner = page.type(page.props);
      if (isValidElement(inner)) return createElement((inner as ReactElement).type as any, { ...(inner.props as any), key: 'page' });
    }
  } catch { /* as it came, then */ }
  return page;
}
function Page({ scsPage }: { scsPage: any }) {
  const page = steady(scsPage);
  return <Safe page={page}><Extras>{page}</Extras></Safe>;
}

function PerfPage({ scsPage }: { scsPage: any }) {
  const page = steady(scsPage);
  return <Safe page={page}><Front>{page}</Front></Safe>;
}
const PERF = QuickAccessTab?.Perf ?? 5;

const patch = (tab: any) => {
  if (!tab?.panel || tab.panel.type === Page) return tab;
  return { ...tab, panel: <Page key="scarlett" scsPage={tab.panel} /> };
};

/** Adds the rows where this Decky allows it. The answer takes them out again. */
export function hookQuickAccess(): () => void {
  const hook = (window as any).__TABS_HOOK_INSTANCE;
  const page = QuickAccessTab?.Settings ?? 4;
  if (typeof hook?.addPatch === 'function') {
    const perf = (tab: any) => (!tab?.panel || tab.panel.type === PerfPage ? tab : { ...tab, panel: <PerfPage key="scarlett-perf" scsPage={tab.panel} /> });
    hook.addPatch(page, patch); hook.addPatch(PERF, perf);
    report('Quick Access games', 'connected');
    return () => { try { hook.removePatch(PERF, perf); hook.removePatch(page, patch); } catch { /* Decky is going away too */ } };
  }
  // Older versions hand the list of pages to a method that can be wrapped.
  if (typeof hook?.render === 'function' && hook.render.length >= 1 && !/children/.test(String(hook.render))) {
    const was = hook.render;
    const own = Object.prototype.hasOwnProperty.call(hook, 'render');
    const mine = function (this: any, tabs: any[], ...rest: any[]) {
      const answer = was.call(this, tabs, ...rest);
      try { tabs?.forEach?.((t, i) => { if (t?.key === page) tabs[i].panel = patch(t).panel; }); } catch { /* Steam's page as it is */ }
      return answer;
    };
    hook.render = mine;
    report('Quick Access games', 'connected the older way');
    return () => { if (hook.render === mine) { if (own) hook.render = was; else delete hook.render; } };
  }
  report('Quick Access games', 'this Decky has no way to add them');
  return () => {};
}

export const quickGamesCss = (): string => {
  const id = ':not(#scs)'.repeat(7), px = (n: number) => `calc(var(--scs-u, 1) * ${n}px)`;
  const ring = getSettings().liquid ? ringOut() : `0 0 0 ${px(3)} var(--scs-ring, #fff)`;
  return `${brightnessCss(ring)}${lightsCss(ring)}${gpuCss()}
.scs-quick${id} { display: flex !important; flex-direction: column; gap: ${px(9)}; grid-column: 1 / -1 !important; margin: 0 -9px !important; color: #fff; }
.scs-q-top${id} { order: -2 !important; padding-bottom: ${px(8)}; } .scs-q-end${id} { order: 99 !important; padding-bottom: ${px(8)}; margin-top: calc(var(--scs-u, 1) * -11px) !important; }
.scs-quick${id}:empty { display: none !important; }
.scs-q-row { display: flex; align-items: center; gap: ${px(11)}; padding: ${px(8)}; border-radius: calc(${px(14)} * var(--scs-k, 1)); cursor: pointer; position: relative; isolation: isolate; }
.scs-q-row::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: transparent; transition: background-color .15s, box-shadow .12s; }
/* Over its own light a row needs a darker surface, or the words would be hard to read on bright artwork. */
.scs-q-lit::before { background: rgba(34,32,31,.66); }
.scs-q-row.scs-focus { z-index: 1; } .scs-q-row.scs-focus::before { background: rgba(255,255,255,.17); box-shadow: 0 0 0 ${px(2.5)} var(--scs-ring, #fff); } ${getSettings().liquid ? '.scs-q-row.scs-focus::before { background: var(--scs-select); box-shadow: var(--scs-select-rim); }' : ''} .scs-q-lit.scs-focus::before { background: rgba(34,32,31,.42); }
.scs-q-glow { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; filter: blur(${px(11)}) saturate(1.7); opacity: 0; transition: opacity .16s ease-out; pointer-events: none; }
.scs-q-glow.scs-ready { opacity: .42; } .scs-focus > .scs-q-glow.scs-ready { opacity: .95; }
.scs-q-row.scs-still, .scs-q-row.scs-still::before, .scs-q-row.scs-still * { transition: none !important; }
.scs-q-art { flex: none; width: ${px(72)}; height: ${px(37)}; border-radius: calc(${px(8)} * var(--scs-k, 1)); overflow: hidden; background: rgba(255,255,255,.1); }
.scs-q-art img { width: 100%; height: 100%; object-fit: cover; display: block; opacity: 0; transition: opacity .14s ease-out; } .scs-q-art img.scs-ready { opacity: 1; }
.scs-q-text { min-width: 0; flex: 1; } .scs-q-text b { display: block; font-size: ${px(14)}; line-height: 1.35; font-weight: 600; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.scs-q-text span { display: block; font-size: ${px(12)}; line-height: 1.35; opacity: .7; font-variant-numeric: tabular-nums; }
.scs-q-head { margin: ${px(6)} ${px(4)} 0; font-size: ${px(12.5)}; line-height: 1.3; font-weight: 500; color: rgba(255,255,255,.65); }
/* The page starts with games now, so its title says that; Steam's own words stand above the switches. */
[${TITLE}]${id} { font-size: 0 !important; } [${TITLE}]${id} > * { display: none !important; }
[${TITLE}]${id}::before { content: attr(${TITLE}); font-size: ${px(20)}; line-height: 1.3; }
`;
};
