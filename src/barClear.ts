/** The bar's own glass: the page's colour, seen through this much. */
export const pillAlpha = (clear: number) => Math.round((1 - Math.max(0, Math.min(100, Number(clear) || 0)) / 100) * 100) / 100;
/** How much shows through the bar and the Quick Access sign, 0 to 100. At 100 only the icons are left. */
export function barClearCss(clear: number, of = '.scs-onebar'): string {
  const c = Math.max(0, Math.min(100, Number(clear) || 0)) / 100;
  return `${of} { --scs-pill: rgb(var(--scs-page, 28 28 28) / ${Math.round((1 - c) * 100) / 100}); --scs-pill-blur: ${c > 0 && c < 0.95 ? 'var(--scs-lens, blur(24px))' : 'none'}; --scs-pill-shade: ${Math.round((1 - c) * 0.35 * 100) / 100}; }`;
}
