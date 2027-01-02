// Scarlett's five Home tile styles, with the sizes from its default theme (MIT, (c) 2026 Hussein Eltarras).

export type TileStyle = 'square' | 'wide' | 'square-fixed' | 'portrait' | 'portrait-fixed';
type Size = readonly [width: number, height: number];

interface Style { label: string; rest: Size; open: Size; large?: Size; picture: 'cover' | 'opens' | 'wide' }

/** `picture`: the cover throughout, the cover opening into wide artwork, or wide artwork throughout. */
export const TILE_STYLES: Record<TileStyle, Style> = {
  square: { label: 'Square, opens wide', rest: [150, 150], open: [450, 210], picture: 'opens' },
  wide: { label: 'Wide', rest: [270, 126], open: [450, 210], picture: 'wide' },
  'square-fixed': { label: 'Square, stays square', rest: [150, 150], open: [210, 210], large: [288, 288], picture: 'cover' },
  portrait: { label: 'Portrait, opens wide', rest: [120, 180], open: [450, 210], picture: 'opens' },
  'portrait-fixed': { label: 'Portrait, stays portrait', rest: [120, 180], open: [140, 210], picture: 'cover' },
};

export const TILE_SIZES = [85, 100, 115, 130];

export interface Shape { rest: Size; open: Size; large: Size; whole: Size; picture: Style['picture'] }

/** The selected tile of a game that is running, showing the place you stopped: the shape of a screen, about twice as tall as the others. */
const MOMENT: Size = [512, 288];
/** The same without such a picture: the shape of the wide artwork, so that it fills the tile with nothing cut off. */
const WHOLE: Size = [512, 239];

/** Small squares, for the row above the artwork. Only a running game opens wide there, just large enough for Resume and Close. */
const ABOVE: Style = { label: '', rest: [90, 90], open: [134, 134], picture: 'cover' };
export function shapeAbove(percent: number): Shape {
  const by = (TILE_SIZES.includes(percent) ? percent : 100) / 100, m = Math.min(by, 1.15);
  const scale = ([w, h]: Size, k = by): Size => [w * k, h * k];
  return { rest: scale(ABOVE.rest), open: scale(ABOVE.open), large: scale([288, 162], Math.max(m, 1)), whole: scale([288, 134], Math.max(m, 1)), picture: ABOVE.picture };
}

/** Falls back to Scarlett's standard for anything saved that is no longer known. */
export function shapeOf(style: string, percent: number): Shape {
  const s = TILE_STYLES[style as TileStyle] ?? TILE_STYLES.square;
  const by = (TILE_SIZES.includes(percent) ? percent : 100) / 100;
  const scale = ([w, h]: Size): Size => [w * by, h * by];
  const m = Math.min(by, 1.15); // any larger and it would touch the logo
  return { rest: scale(s.rest), open: scale(s.open), large: [(s.large ?? MOMENT)[0] * m, (s.large ?? MOMENT)[1] * m], whole: [(s.large ?? WHOLE)[0] * m, (s.large ?? WHOLE)[1] * m], picture: s.picture };
}
