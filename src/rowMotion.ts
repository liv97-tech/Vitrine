import { RefObject, useLayoutEffect, useRef } from 'react';
import { Shape } from './tiles';

/*
 * The Home row's motion, after Scarlett's HomeRowMotion (MIT, (c) 2026 Hussein Eltarras): every value closes a fixed
 * share of what is left per unit of time, each kind at its own speed. A press in the middle of a move only changes where
 * things are heading, so nothing restarts. The ring is one piece that chases the selected tile while it still grows.
 */

const SPEED = { tile: 13, scroll: 11, ring: 18 };
// Sizes in Scarlett's units; 10 of them are 1em.
const GAP = 14, SIDE = 64, RING = 6;
const DONE = 0.0004;

const near = (value: number, to: number, speed: number, dt: number) => to + (value - to) * Math.exp(-speed * dt);

class RowMotion {
  private grown = new Map<HTMLElement, number>(); // 0 at rest, 1 selected
  private big = new Map<HTMLElement, number>(); // 1 where the tile opens to its large size, for a running game
  private tall = new Map<HTMLElement, number>(); // 1 where that is the shape of a screen, 0 where it is that of the artwork
  private large: ReadonlySet<number> = new Set();
  private shots: ReadonlySet<number> = new Set();
  private scroll = 0;
  private scrollTo = 0;
  private ring: number[] | null = null; // x, width, height
  private frame = 0;
  private then = 0;
  private tiles: HTMLElement[] = [];
  private index = 0;
  private shape!: Shape;

  constructor(private track: HTMLElement, private ringEl: HTMLElement) {}

  go(index: number, shape: Shape, large: ReadonlySet<number>, shots: ReadonlySet<number>, animate: boolean) {
    this.large = large; this.shots = shots;
    if (shape !== this.shape) { this.shape = shape; this.drawn.clear(); }
    const [rest] = shape.rest, [open] = large.has(index) ? shape.large : shape.open;
    this.tiles = Array.from(this.track.querySelectorAll<HTMLElement>('.scs-tile'));
    this.index = index;
    for (const t of [...this.grown.keys()]) if (!this.tiles.includes(t)) { this.grown.delete(t); this.big.delete(t); this.tall.delete(t); }
    const row = this.track.parentElement!;
    const unit = parseFloat(getComputedStyle(row).fontSize) / 10 || 1;
    // As in Scarlett, the row only moves when the selected tile would not fit on the screen.
    const view = row.clientWidth / unit - SIDE * 2;
    const left = index * (rest + GAP);
    const end = Math.max(0, (this.tiles.length - 1) * (rest + GAP) + open - view);
    this.scrollTo = Math.min(end, Math.max(Math.min(this.scrollTo, left), left + open - view, 0));
    const first = this.ring === null;
    if (first || !animate) {
      this.stop();
      this.tiles.forEach((t, i) => { this.grown.set(t, i === index ? 1 : 0); this.big.set(t, large.has(i) ? 1 : 0); this.tall.set(t, shots.has(i) ? 1 : 0); });
      this.scroll = this.scrollTo;
      this.ring = this.selected();
      this.draw();
      return;
    }
    this.tiles.forEach((t, i) => { if (!this.grown.has(t)) this.grown.set(t, 0); if (!this.big.has(t)) this.big.set(t, large.has(i) ? 1 : 0); if (!this.tall.has(t)) this.tall.set(t, shots.has(i) ? 1 : 0); });
    if (!this.frame) { this.then = 0; this.next(); }
  }

  stop() {
    if (this.frame) this.view.cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  // The window Home is drawn in: the plugin's own runs unseen, where frames can be held back.
  private get view(): Window { return this.track.ownerDocument.defaultView ?? window; }
  private next() { this.frame = this.view.requestAnimationFrame(this.step); }

  private selected(): number[] {
    let x = 0;
    for (let i = 0; i < this.index; i++) x += this.size(this.tiles[i])[0] + GAP;
    return [x, ...this.size(this.tiles[this.index])];
  }

  private size(t: HTMLElement): [number, number] {
    const { rest, open, large, whole } = this.shape, f = this.grown.get(t) ?? 0, b = this.big.get(t) ?? 0, s = this.tall.get(t) ?? 0;
    const side = (i: 0 | 1) => rest[i] + (open[i] + (whole[i] + (large[i] - whole[i]) * s - open[i]) * b - rest[i]) * f;
    return [side(0), side(1)];
  }

  private step = (now: number) => {
    const dt = this.then ? Math.min(0.05, (now - this.then) / 1000) : 1 / 60;
    this.then = now;
    let moving = false;
    this.tiles.forEach((t, i) => {
      const to = i === this.index ? 1 : 0;
      let f = near(this.grown.get(t) ?? 0, to, SPEED.tile, dt);
      if (Math.abs(f - to) < DONE) f = to; else moving = true;
      this.grown.set(t, f);
      const want = this.large.has(i) ? 1 : 0;
      let b = near(this.big.get(t) ?? 0, want, SPEED.tile, dt);
      if (Math.abs(b - want) < DONE) b = want; else moving = true;
      this.big.set(t, b);
      const high = this.shots.has(i) ? 1 : 0;
      let s = near(this.tall.get(t) ?? 0, high, SPEED.tile, dt);
      if (Math.abs(s - high) < DONE) s = high; else moving = true;
      this.tall.set(t, s);
    });
    this.scroll = near(this.scroll, this.scrollTo, SPEED.scroll, dt);
    if (Math.abs(this.scroll - this.scrollTo) < 0.1) this.scroll = this.scrollTo; else moving = true;
    const to = this.selected();
    this.ring = this.ring!.map((v, i) => {
      const n = near(v, to[i], SPEED.ring, dt);
      if (Math.abs(n - to[i]) < 0.1) return to[i];
      moving = true;
      return n;
    });
    this.draw();
    if (moving) this.next(); else this.frame = 0; // nothing runs while nothing moves
  };

  private drawn = new Map<HTMLElement, string>();
  private draw() {
    for (const t of this.tiles) {
      const f = this.grown.get(t)!;
      const [w, h] = this.size(t), now = `${f} ${w} ${h}`;
      if (this.drawn.get(t) === now) continue;
      this.drawn.set(t, now);
      t.style.width = `${w / 10}em`;
      t.style.height = `${h / 10}em`;
      t.style.setProperty('--f', f.toFixed(4));
    }
    this.track.style.transform = `translate3d(${-this.scroll / 10}em, 0, 0)`;
    const [x, w, h] = this.ring!;
    this.ringEl.style.transform = `translate3d(${(x + SIDE - RING) / 10}em, 0, 0)`;
    this.ringEl.style.width = `${(w + RING * 2) / 10}em`;
    this.ringEl.style.height = `${(h + RING * 2) / 10}em`;
  }
}

/** New games, or tiles of another shape, are laid out at once instead of animated. */
export function useRowMotion(row: RefObject<HTMLElement | null>, index: number, shape: Shape, large: ReadonlySet<number>, shots: ReadonlySet<number>, games: unknown, animate: boolean) {
  const motion = useRef<RowMotion | null>(null);
  const shown = useRef<unknown[]>([]);
  useLayoutEffect(() => {
    // Looked up from our own element: Steam's Focusable may hand over its ref only later.
    const track = row.current?.querySelector<HTMLElement>('.scs-track');
    const ring = track?.querySelector<HTMLElement>('.scs-ring');
    if (!track || !ring) return;
    motion.current ??= new RowMotion(track, ring);
    motion.current.go(index, shape, large, shots, animate && shown.current[0] === games && shown.current[1] === shape);
    shown.current = [games, shape];
  }, [index, shape, large, shots, games, animate]);
  useLayoutEffect(() => () => { motion.current?.stop(); motion.current = null; }, []);
}
