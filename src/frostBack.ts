/*
 * Coloured lights far behind a pane of frosted glass: what lies behind the dust, in the startup video (mockups/boot-source) and after sleep.
 * The lights are drawn small and stretched, as they are soft anyway; the grain of the pane is a picture of its own that never changes.
 */
export const BW = 480, BH = 270;
const LIGHTS: [number, number, number, string, number][] = [[0.16, 0.24, 0.42, '150,84,140', 0.5], [0.86, 0.18, 0.4, '74,92,176', 0.46], [0.62, 0.98, 0.5, '196,112,84', 0.42], [0.06, 0.96, 0.36, '70,70,150', 0.4], [0.45, 0.42, 0.34, '112,70,120', 0.3], [0.98, 0.8, 0.34, '150,72,112', 0.36]];

export function lights(c: CanvasRenderingContext2D, t: number) {
  const up = 0.7 + 0.3 * Math.min(1, t / 1.2);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#0f0e16'; c.fillRect(0, 0, BW, BH);
  c.globalCompositeOperation = 'screen';
  LIGHTS.forEach(([x, y, r, color, a], i) => {
    const X = (x + 0.035 * Math.sin(t * 0.22 + i * 2)) * BW, Y = (y + 0.045 * Math.cos(t * 0.19 + i * 1.7)) * BH, g = c.createRadialGradient(X, Y, 0, X, Y, r * BW);
    g.addColorStop(0, `rgba(${color},${a * up})`); g.addColorStop(0.5, `rgba(${color},${a * up * 0.38})`); g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g; c.fillRect(0, 0, BW, BH);
  });
  // A pale veil as light lies on the pane, and darker towards the edges.
  c.globalCompositeOperation = 'source-over';
  const veil = c.createLinearGradient(0, 0, 125, BH);
  veil.addColorStop(0, 'rgba(255,255,255,.085)'); veil.addColorStop(0.5, 'rgba(255,255,255,.03)'); veil.addColorStop(1, 'rgba(255,255,255,.05)');
  c.fillStyle = veil; c.fillRect(0, 0, BW, BH);
  const edge = c.createRadialGradient(BW / 2, BH / 2, 75, BW / 2, BH / 2, 295);
  edge.addColorStop(0, 'rgba(8,7,14,.18)'); edge.addColorStop(1, 'rgba(8,7,14,.42)');
  c.fillStyle = edge; c.fillRect(0, 0, BW, BH);
}

let made = '';
/** The grain of the pane, as the address of a picture that can be repeated. It also hides the steps in such dark, soft colours. */
export function grain(doc: Document): string {
  if (made) return made;
  const c = doc.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 256;
  if (!g) return '';
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() * 0.6 + r() * 0.4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0.5 ? 255 : 0; d.data[i + 3] = Math.abs(v - 0.5) * 26; }
  g.putImageData(d, 0, 0);
  return (made = c.toDataURL());
}
