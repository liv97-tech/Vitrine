import { CURVE } from './motion';

/*
 * From one page to the next. Steam lets the old one fade away first and brings in the new one .2s later, over .6s: with a dark moment in between and
 * most of a second in all. Here the new page comes straight over the old one. Steam's names for it change with every version, so it is known by what
 * it says: the one rule with that long a fade after a wait, and the ones that belong to the same box.
 */
interface Names { base: string; start: string; end: string; exit: string; gone: string }
let found: Names | null = null;

function look(doc: Document): Names | null {
  const pairs: { a: string; b: string; s: CSSStyleDeclaration }[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; } // another site's
    for (const r of Array.from(rules) as CSSStyleRule[]) { const m = /^\.([\w-]+)\.([\w-]+)$/.exec(r.selectorText ?? ''); if (m) pairs.push({ a: m[1], b: m[2], s: r.style }); }
  }
  const zero = (s: CSSStyleDeclaration) => s.opacity === '0' && /scale\(0?\.95\)/.test(s.transform);
  for (const e of pairs) {
    if (e.s.opacity !== '1' || !/opacity 0?\.6s .*0?\.2s, ?transform 0?\.6s/.test(e.s.transition)) continue;
    const same = pairs.filter((x) => x.a === e.a && x !== e);
    const start = same.find((x) => zero(x.s) && !x.s.transitionDuration), gone = same.find((x) => zero(x.s) && x.s.transitionDuration), exit = same.find((x) => x.s.opacity === '1' && x.s.pointerEvents === 'none');
    if (start && gone && exit) return { base: e.a, start: start.b, end: e.b, exit: exit.b, gone: gone.b };
  }
  return null;
}

/** Empty where Steam does it in another way by now; then everything stays as Steam has it. */
export function pageFadeCss(main: Document | undefined): string {
  if (!found && main) { try { found = look(main); } catch { found = null; } }
  if (!found) return '';
  const { base, start, end, exit, gone } = found, id = ':not(#scs)', at = (x: string) => `.${CSS.escape(base)}.${CSS.escape(x)}${id}`;
  return `
${at(start)} { transform: scale(.985); z-index: 1; }
${at(end)} { transform: none; z-index: 1; transition: opacity .2s ease-out, transform .24s ${CURVE}; }
${at(exit)} { z-index: 0; }
${at(gone)} { transform: scale(.999); transition: opacity .12s ease-in .1s, transform .22s linear; }
/* What is on the new page is there at once; fading as well, inside something that fades, it would come late. */
:is(${at(start)}, ${at(end)}) :is(.scs-info, .scs-row) { animation: none !important; }
:is(${at(start)}, ${at(end)}) .scs-hero.scs-ready { animation: scs-in .1s ease-out !important; }
.scs-lib, .scs-dls { animation: none !important; }`;
}
