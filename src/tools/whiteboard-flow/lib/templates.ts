import { NOTE, type End, type Ink, type Item, type Kind } from './types';

export const TEMPLATES = ['ideas', 'tasks', 'flow', 'retro', 'swot', 'week'] as const;
export type Template = (typeof TEMPLATES)[number];
type Words = Record<string, string>;

/** Builds each template with the words of the reader's language. `t` is the dictionary. */
export function build(which: Template, t: Words, lang: string): Item[] {
  let n = 0;
  const out: Item[] = [], put = (kind: Kind, x: number, y: number, wide: number, high: number, text: string, ink: Ink, more: Partial<Item> = {}) => { const i: Item = { id: `t${n++}`, kind, x, y, w: wide, h: high, ink, size: 2, text, ...more }; out.push(i); return i; };
  const mid = (i: Item): End => ({ x: i.x + i.w / 2, y: i.y + i.h / 2, on: i.id }), join = (a: Item, b: Item, text = '', more: Partial<Item> = {}) => put('arrow', 0, 0, 0, 0, text, 'grey', { from: mid(a), to: mid(b), route: 'curve', heads: 'end', ...more });
  const columns = (names: string[], inks: Ink[], samples: string[][], high = 700) => names.forEach((name, k) => { put('frame', k * 300, 0, 276, high, name, 'ink'); samples[k]?.forEach((s, r) => put('note', k * 300 + 38, 32 + r * (NOTE + 20), NOTE, NOTE, s, inks[k], { size: 1 })); });
  if (which === 'ideas') {
    const core = put('oval', -130, -65, 260, 130, t.tplMain, 'yellow', { fill: 'solid' }), inks: Ink[] = ['blue', 'green', 'pink', 'violet', 'orange', 'red'];
    inks.forEach((ink, k) => { const right = k < 3, b = put('box', right ? 270 : -470, (k % 3) * 130 - 170, 200, 80, `${t.tplIdea} ${k + 1}`, ink, { fill: 'soft' }); join(core, b, '', { ink, heads: 'none' }); });
  } else if (which === 'tasks') columns([t.tplTodo, t.tplDoing, t.tplDone], ['yellow', 'blue', 'green'], [[t.tplTask1, t.tplTask2], [t.tplTask3], []]);
  else if (which === 'retro') columns([t.tplGood, t.tplBetter, t.tplActions], ['green', 'orange', 'blue'], [[''], [''], ['']]);
  else if (which === 'swot') ([[t.tplStrong, 'green'], [t.tplWeak, 'red'], [t.tplChances, 'blue'], [t.tplThreats, 'orange']] as [string, Ink][]).forEach(([name, ink], k) => { const x = (k % 2) * 520, y = Math.floor(k / 2) * 400; put('frame', x, y, 496, 350, name, ink); put('note', x + 28, y + 28, 170, 130, '', ink, { size: 1 }); });
  else if (which === 'week') { const day = new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }); for (let k = 0; k < 7; k++) { const name = day.format(new Date(Date.UTC(2024, 0, 1 + k))); put('frame', k * 256, 0, 236, 560, name.charAt(0).toLocaleUpperCase(lang) + name.slice(1), 'ink'); } put('note', 18, 28, NOTE, 110, t.tplTask1, 'yellow', { size: 1 }); }
  else {
    const a = put('oval', -90, 0, 180, 80, t.tplStart, 'green', { fill: 'solid' }), b = put('box', -110, 160, 220, 90, t.tplStep, 'blue', { fill: 'soft' }), c = put('diamond', -120, 330, 240, 170, t.tplAsk, 'yellow', { fill: 'soft' }), d = put('box', -110, 590, 220, 90, t.tplStep, 'blue', { fill: 'soft' }), e = put('box', 260, 160, 220, 90, t.tplFix, 'orange', { fill: 'soft' }), f = put('oval', -90, 760, 180, 80, t.tplEnd, 'red', { fill: 'solid' }), square = { route: 'elbow' as const };
    join(a, b, '', square); join(b, c, '', square); join(c, d, t.yes, square); join(c, e, t.no, square); join(e, b, '', square); join(d, f, '', square);
  }
  return out;
}
