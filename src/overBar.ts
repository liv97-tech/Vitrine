import { CURVE, MOVE } from './motion';
/*
 * The bar as it lies over a running game. Only Steam's menu window can be seen there, and plugins may not be able to get hold of it from
 * where they run. So this is one function that needs nothing around it: it can be sent into that window as text. It draws with
 * plain elements, listens to the controller itself, and notes down what was chosen.
 */
interface OverRow { key: string; icon: string; label: string; note?: string; risky?: boolean }
export interface OverEntry { key: string; label: string; html: string; /** The three dots: not in the bar, but in the corner. Always the last one. */ corner?: boolean; own?: boolean; here?: boolean; head?: { art: string[]; title: string; note: string }; rows?: OverRow[]; /** Told when its menu opens and closes, as key/+ and key/-. */ live?: boolean; wide?: number; /** A line or two above the rows. */ top?: { title: string; note: string } }
export interface OverModel { time: string; entries: OverEntry[]; start: string; line: number; back: string; still: boolean; frame?: string; live?: boolean; /** What the buttons do, ready to show. */ hints: string }
export interface Over { show: (m: OverModel) => void; update: (m: OverModel) => void; hide: () => void; take: () => string[]; about: () => string; stop: () => void }

/** Must stay self-contained: no imports, no outside names. */
export function overBar(doc: Document, css: string): Over {
  const win = doc.defaultView as any;
  const HIDE = 'data-scs-over';
  const OK = 1, CANCEL = 2, LB = 5, RB = 6, UP = 9, DOWN = 10, LEFT = 11, RIGHT = 12;
  const make = (cls: string, text?: string, html?: string) => {
    const x = doc.createElement('div');
    x.className = cls;
    if (html !== undefined) x.innerHTML = html;
    if (text !== undefined) { const t = doc.createElement('span'); t.textContent = text; x.appendChild(t); }
    return x;
  };
  const style = doc.createElement('style');
  style.textContent = css;
  doc.head.appendChild(style);
  const root = make('scs-layer scs-over');
  const scrim = make('scs-scrim'), bar = make('scs-topbar scs-onebar'), time = make('scs-one-time'), dock = make('scs-dock'), dots = make('scs-one-qam', undefined, '<i></i><i></i><i></i>');
  bar.appendChild(time); bar.appendChild(dock); bar.appendChild(dots);
  dots.onclick = (ev) => { const to = model ? model.entries.findIndex((e) => !!e.corner) : -1; if (ev.isTrusted && to >= 0) { shut(); at = to; mark(); press(OK); } };
  const frame = doc.createElement('img');
  frame.className = 'scs-frame';
  frame.onload = () => { if (on) root.classList.add('scs-framed'); };
  const hints = make('scs-over-hints');
  root.appendChild(frame); root.appendChild(scrim); root.appendChild(bar); root.appendChild(hints);
  const picture = () => { root.classList.toggle('scs-live', !!(on && model && model.live)); const src = (on && model && model.frame) || ''; if (src && frame.getAttribute('src') !== src) frame.src = src; };
  doc.body.appendChild(root);
  doc.documentElement.setAttribute(HIDE, '');

  let model: OverModel | null = null, drawn = '', on = false, at = 0, row = 0, asking: OverRow | null = null;
  let panel: HTMLElement | null = null;
  let given = '', opened = 0, closed = 0, times = 0, missed = 0, chosen: string[] = [];
  const heard: Record<string, number> = {};
  let last = { button: 0, name: '', at: 0 }, handled = 0;

  const entry = () => (model ? model.entries[at] : undefined);
  const mark = () => {
    Array.from(dock.children).forEach((x, i) => x.classList.toggle('scs-focus', i === at && !panel));
    dots.classList.toggle('scs-focus', !!entry()?.corner && !panel);
    Array.from(dock.children).forEach((x, i) => x.toggleAttribute('data-open', i === at && !!panel));
    if (panel) Array.from(panel.querySelectorAll('.scs-prow')).forEach((x, i) => {
      x.classList.toggle('scs-focus', i === row);
      if (i === row && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' });
    });
  };
  const rows = (): OverRow[] => {
    const e = entry();
    if (!e || !e.rows) return [];
    return asking ? [{ key: '', icon: model!.back, label: 'Keep playing' }, { key: asking.key, icon: asking.icon, label: asking.label }] : e.rows;
  };
  let told = '';
  const tell = (key: string) => { if (key === told) return; if (told) chosen.push(told + '/-'); told = key; if (key) chosen.push(key + '/+'); };
  const shut = () => { if (panel) panel.remove(); panel = null; asking = null; tell(''); mark(); };
  /** Below its button. Steam's window has no size yet the first time it opens, so this is done again whenever the window changes. */
  const settle = () => {
    if (!panel || !dock.children[at]) return;
    const under = dock.children[at].getBoundingClientRect(), all = dock.getBoundingClientRect();
    const w = panel.offsetWidth, edge = win.innerWidth * 0.02;
    panel.style.left = Math.max(edge, Math.min(win.innerWidth - w - edge, under.left + under.width / 2 - w / 2)) + 'px';
    panel.style.right = 'auto';
    panel.style.top = 'calc(' + (all.height + (all.top - bar.getBoundingClientRect().top)) + 'px + 1.2em)';
    panel.style.transformOrigin = '50% 0';
  };
  const unfold = () => {
    const e = entry();
    if (!e || !e.rows) return;
    const fresh = !panel, down = panel ? panel.scrollTop : 0;
    if (panel) panel.remove();
    tell(e.live ? e.key : '');
    panel = make('scs-panel scs-drop' + (fresh ? '' : ' scs-swap'));
    if (asking || e.top) {
      const head = make('scs-panel-head' + (asking ? '' : ' scs-mid'));
      const a = make('scs-panel-title'), b = make('scs-note');
      a.textContent = asking ? 'A game is running' : e.top!.title; b.textContent = asking ? 'Unsaved progress will be lost.' : e.top!.note;
      head.appendChild(a); head.appendChild(b); panel.appendChild(head);
    } else if (e.head) {
      panel.classList.add('scs-pause');
      const head = make('scs-drop-game');
      const art = e.head.art.slice(), img = doc.createElement('img');
      // The picture says it all. The name is only for a game without any picture.
      const next = () => { const src = art.shift(); if (src) img.src = src; else { img.remove(); head.classList.add('scs-worded'); } };
      img.onload = () => img.classList.add('scs-ready');
      img.onerror = next;
      head.appendChild(img); next();
      const words = make(''), b = doc.createElement('b'), n = doc.createElement('span');
      b.textContent = e.head.title; n.textContent = e.head.note;
      words.appendChild(b); words.appendChild(n); head.appendChild(words); panel.appendChild(head);
    }
    rows().forEach((r, i) => {
      const x = make('scs-prow', undefined, '<span class="scs-picon">' + r.icon + '</span><span class="scs-ptext"><span class="scs-plabel"></span></span>');
      x.querySelector('.scs-plabel')!.textContent = r.label;
      if (r.note) { const n = doc.createElement('span'); n.className = 'scs-pnote'; n.textContent = r.note; x.appendChild(n); }
      x.onclick = (ev) => { if (ev.isTrusted) { row = i; press(OK); } };
      panel!.appendChild(x);
    });
    panel.style.width = e.head && !asking ? '34em' : (e.wide || 26) + 'em';
    root.appendChild(panel);
    panel.scrollTop = down;
    settle();
    mark();
  };
  const draw = () => {
    if (!model) return;
    picture();
    const now = JSON.stringify(Object.assign({}, model, { frame: '', entries: model.entries.map((e) => Object.assign({}, e, { rows: !!e.rows })) }));
    if (now === drawn) return;
    drawn = now;
    time.textContent = model.time; hints.innerHTML = model.hints;
    dock.textContent = '';
    model.entries.forEach((e, i) => {
      if (e.corner) return;
      const x = make('scs-tab' + (e.own ? ' scs-e-own' : '') + (e.here ? ' scs-here' : '') + (i === model!.line ? ' scs-after' : ''), undefined, e.html);
      const name = doc.createElement('span');
      name.className = 'scs-e-name'; name.textContent = e.label;
      x.appendChild(name);
      x.onclick = (ev) => { if (ev.isTrusted) { shut(); at = i; press(OK); } };
      dock.appendChild(x);
    });
    root.classList.toggle('scs-calm', model.still);
    mark();
  };

  const choose = (what: string) => { chosen.push(what); };
  const press = (button: number) => {
    const e = entry(), n = model ? model.entries.length : 0;
    if (!e || !n) return;
    const go = (way: number) => { shut(); at = (at + way + n) % n; row = 0; mark(); };
    if (button === LB || button === LEFT) go(-1);
    else if (button === RB || button === RIGHT) go(1);
    else if (panel) {
      const list = rows();
      if (button === UP) { if (row > 0) { row--; mark(); } else if (!asking) shut(); }
      else if (button === DOWN) { row = Math.min(list.length - 1, row + 1); mark(); }
      else if (button === CANCEL) { if (asking) { asking = null; row = 0; unfold(); } else if (e.key === model!.start) choose('close'); else shut(); }
      else if (button === OK) {
        const r = list[row];
        if (!r) return;
        if (asking && !r.key) { asking = null; row = 0; unfold(); }
        else if (r.risky && !asking) { asking = r; row = 0; unfold(); }
        else choose(e.key + '/' + r.key);
      }
    } else if (button === OK || button === DOWN) {
      if (e.rows) { row = 0; unfold(); } else if (button === OK) choose(e.key);
    } else if (button === CANCEL) choose('close');
  };

  const reveal = () => {
    if (on || given || !model) return;
    on = true; opened = Date.now(); times++; missed = 0; chosen = [];
    draw();
    shut();
    at = Math.max(0, model.entries.findIndex((e) => e.key === model!.start));
    row = 0;
    root.classList.add('scs-on');
    mark();
    if (entry()!.rows) unfold();
  };
  /** Steam's own menu again, because something here doesn't work as expected. */
  const giveUp = (why: string) => {
    given = why;
    chosen = ['gaveup'];
    doc.documentElement.setAttribute('data-scs-gaveup', '');
    on = false;
    doc.documentElement.removeAttribute(HIDE);
    root.remove();
  };

  win.addEventListener('resize', settle);
  const NAMES: Record<string, number> = { vgp_onbuttondown: 0, vgp_onbuttonup: -1, vgp_ondirection: 0, vgp_onok: OK, vgp_oncancel: CANCEL, vgp_onsecondary: 3, vgp_onoptions: 4, vgp_onmenu: 8, click: OK };
  const listen = (ev: any) => {
    if (given || !model) return;
    if (ev.type === 'click' && (ev.isTrusted || root.contains(ev.target))) return;
    const button = NAMES[ev.type] > 0 ? NAMES[ev.type] : Number(ev.detail && ev.detail.button);
    if (!(button >= 1 && button <= 12)) return;
    heard[ev.type] = (heard[ev.type] || 0) + 1;
    // Opened without anybody saying so.
    if (!on) { if (Date.now() - closed < 600) return; reveal(); }
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const now = Date.now();
    handled = now;
    if (NAMES[ev.type] === -1) return;
    // One press can be told in several ways; only the first one counts.
    if (last.button === button && last.name !== ev.type && now - last.at < 150) return;
    last = { button, name: ev.type, at: now };
    // The press that opened the menu isn't meant for it.
    if (now - opened < 120) return;
    press(button);
  };
  Object.keys(NAMES).forEach((name) => win.addEventListener(name, listen, true));

  // Steam's selection moving although nothing was heard here: the controller still works the menu underneath.
  const watch = new win.MutationObserver((list: MutationRecord[]) => {
    const now = Date.now();
    if (!on || now - opened < 900 || now - handled < 500) return;
    if (list.some((c) => !root.contains(c.target) && (c.target as Element).classList.contains('gpfocus')) && ++missed >= 2) giveUp('the controller works the menu underneath');
  });
  watch.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  return {
    show: (m) => { model = m; reveal(); },
    update: (m) => {
      const key = entry()?.key, before = rows(), held = before[row] ? before[row].key : '';
      model = m;
      if (!on) return;
      // The rows of an open menu may change on their own. The selection stays with what it was on.
      const now = entry()?.key === key ? entry() : undefined;
      if (panel && !asking && now?.live && now.rows && JSON.stringify(now.rows) !== JSON.stringify(before)) {
        const to = now.rows.findIndex((r) => r.key === held);
        row = to >= 0 ? to : Math.min(row, now.rows.length - 1);
        unfold();
      }
      const was = drawn;
      draw();
      if (was === drawn) return;
      const to = m.entries.findIndex((e) => e.key === key);
      if (to >= 0) at = to; else { at = 0; shut(); }
      mark();
      settle(); // the bar may have become wider or narrower
    },
    hide: () => {
      if (!on) return;
      on = false; closed = Date.now();
      root.classList.remove('scs-on');
      win.setTimeout(() => { if (!on) { root.classList.remove('scs-framed'); root.classList.remove('scs-live'); frame.removeAttribute('src'); } }, 260);
      shut();
    },
    take: () => chosen.splice(0),
    about: () => win.innerWidth + 'x' + win.innerHeight + ' of ' + (win.screen ? win.screen.width : '?') + ', opened ' + times + ', heard ' + (Object.keys(heard).map((k) => k.replace('vgp_on', '') + ' ' + heard[k]).join(' ') || 'nothing') + (given ? ', gave up: ' + given : ''),
    stop: () => {
      doc.documentElement.removeAttribute('data-scs-gaveup');
      win.removeEventListener('resize', settle);
      Object.keys(NAMES).forEach((name) => win.removeEventListener(name, listen, true));
      watch.disconnect();
      doc.documentElement.removeAttribute(HIDE);
      root.remove();
      style.remove();
    },
  };
}

export const overCss = `
[data-scs-over], [data-scs-over] body { background: transparent !important; }
[data-scs-over] body > :not(.scs-over) { opacity: 0 !important; pointer-events: none !important; }
.scs-over { z-index: 2147483000; font-size: calc(min(100vw / 1280, 100vh / 720) * 10); pointer-events: none; }
.scs-over.scs-on { pointer-events: auto; }
/* The game where it stopped, just out of focus. */
.scs-over > .scs-frame { position: absolute; inset: -3em; width: calc(100% + 6em); height: calc(100% + 6em); object-fit: cover; filter: blur(.9em) brightness(.86) saturate(1.1); opacity: 0; transition: opacity .18s ease-out; }
.scs-over.scs-on.scs-framed > .scs-frame { opacity: 1; } .scs-over.scs-on:is(.scs-framed, .scs-live) > .scs-scrim { opacity: .5; }
.scs-over-hints { position: absolute; right: 2em; bottom: 1.05em; box-sizing: border-box; height: 3.3em; display: flex; align-items: center; padding: 0 1.6em 0 1.2em; color: #fff; opacity: 0; transition: opacity .16s ease-out; border-radius: min(99px, var(--scs-pill-r, 99px)); background: var(--scs-pill-sheen,) var(--scs-pill); backdrop-filter: var(--scs-pill-blur); box-shadow: var(--scs-pill-rim); }
.scs-over.scs-on > .scs-over-hints { opacity: 1; } .scs-over-hints span { font-size: 1.35em; font-weight: 500; margin: 0 1.2em 0 .6em; } .scs-over-hints span:last-child { margin-right: 0; } .scs-over-hints svg { width: 2.2em; height: 2.2em; }
.scs-over-hints b { box-sizing: border-box; min-width: 1.83em; height: 1.83em; padding: 0 .52em; display: grid; place-items: center; border-radius: .52em; font-size: 1.15em; font-weight: 600; box-shadow: inset 0 0 0 .12em rgba(255,255,255,.8); }
.scs-over > .scs-scrim { background: linear-gradient(rgba(0,0,0,.72), rgba(0,0,0,.38) 60%); animation: none; opacity: 0; transition: opacity .14s ease-out; } .scs-over.scs-on > .scs-scrim { opacity: 1; }
.scs-over .scs-topbar.scs-onebar { transform: translateY(-9em); opacity: 0; transition: transform .16s ease-in, opacity .14s ease-out; }
.scs-over.scs-on .scs-topbar.scs-onebar { transform: none; opacity: 1; transition: transform ${MOVE} ${CURVE}, opacity .14s ease-out; }
.scs-over .scs-panel.scs-drop { max-height: calc(100vh - 12em); } .scs-over .scs-panel.scs-swap { animation: none; } .scs-over .scs-swap .scs-prow { animation: none; }
.scs-over .scs-after { margin-left: 1.2em; } 
.scs-over.scs-calm, .scs-over.scs-calm * { transition: none !important; animation: none !important; }
`;
