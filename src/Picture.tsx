import { CSSProperties, useEffect, useRef, useState } from 'react';

interface Props { sources: string[]; className?: string; onNone?: () => void; onReady?: () => void; lazy?: boolean; style?: CSSProperties }

/** An image that works down a list of addresses until one loads. It gets `scs-ready` once it can be shown without a pop. */
export function Picture({ sources, className = '', onNone, onReady, lazy, style }: Props) {
  const key = sources.join('|');
  const [i, setI] = useState(0);
  const [ready, setReady] = useState('');
  const was = useRef(key);
  useEffect(() => { if (was.current !== key) { was.current = key; setI(0); } }, [key]);
  useEffect(() => { if (i >= sources.length) onNone?.(); }, [i, key]);
  const src = sources[i];
  if (!src) return null;
  const loaded = (img: HTMLImageElement) => {
    const show = () => { setReady(src); onReady?.(); };
    // Decoding a large picture first keeps the fade from stuttering on its opening frames.
    (img.decode?.() ?? Promise.resolve()).then(show, show);
  };
  return <img className={`${className}${ready === src ? ' scs-ready' : ''}`} src={src} style={style} alt="" draggable={false} loading={lazy ? 'lazy' : undefined}
    onLoad={(e) => loaded(e.currentTarget)} onError={() => setI((n) => n + 1)} />;
}

/**
 * A cover as a round sign of a few pixels. Shrunk by the browser in one go it gets jagged, so it is drawn once, in steps of a half, in exactly
 * the size it has on the screen. `high` is which part of a tall picture to show: 0 the top, 1 the bottom.
 */
export function Small({ sources, className = '', high = 0.18 }: { sources: string[]; className?: string; high?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const key = sources.join('|');
  useEffect(() => {
    const el = ref.current, doc = el?.ownerDocument, win = doc?.defaultView;
    if (!el || !doc || !win) return undefined;
    let off = false, img: HTMLImageElement | null = null;
    const draw = () => {
      const k = win.devicePixelRatio || 1, w = Math.round(el.offsetWidth * k), h = Math.round(el.offsetHeight * k);
      if (off || !img || !w || !h) return;
      const scale = Math.min(img.naturalWidth / w, img.naturalHeight / h), sw = w * scale, sh = h * scale;
      let from: CanvasImageSource = img, x = (img.naturalWidth - sw) / 2, y = (img.naturalHeight - sh) * high, fw = sw, fh = sh;
      while (fw > w * 2) {
        const half = doc.createElement('canvas');
        half.width = Math.max(w, Math.round(fw / 2)); half.height = Math.max(h, Math.round(fh / 2));
        const g = half.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(from, x, y, fw, fh, 0, 0, half.width, half.height);
        from = half; x = y = 0; fw = half.width; fh = half.height;
      }
      el.width = w; el.height = h;
      const g = el.getContext('2d')!;
      g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 0.5, h / 2 - 0.5, 0, 0, Math.PI * 2); g.clip(); // a smooth edge of its own
      g.imageSmoothingQuality = 'high';
      g.drawImage(from, x, y, fw, fh, 0, 0, w, h);
      setReady(true);
    };
    const next = (i: number) => {
      if (off || i >= sources.length) return;
      const one = doc.createElement('img');
      one.onload = () => { img = one; draw(); };
      one.onerror = () => next(i + 1);
      one.src = sources[i];
    };
    next(0);
    win.addEventListener('resize', draw);
    return () => { off = true; win.removeEventListener('resize', draw); };
  }, [key]);
  return <canvas ref={ref} className={`${className}${ready ? ' scs-ready' : ''}`} aria-hidden="true" />;
}
