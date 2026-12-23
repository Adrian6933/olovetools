import { CATEGORIES, parseQuantity, type Category, type Unit } from './units';

/** Reads "5 feet 11 inches to cm" in any of the site's languages. */
export interface Asked { category: Category; from: Unit; to?: Unit; amount: string }
type Names = (id: string) => string | undefined;

/** What people say besides the official name. Looked up inside each category, so a word can repeat. */
const SPOKEN: Record<string, string> = {
  kilogram: 'kilo quilo кило кг किलो किग्रा キロ 公斤', gram: 'г гр ग्रा 公克', milligram: 'мг', tonne: 'ton tonelada т 公吨', pound: 'libra livre £', kilometer: 'км किमी キロ 公里', meter: 'м मी 公尺', centimeter: 'см सेमी センチ 公分', millimeter: 'мм मिमी ミリ', foot: 'feet фут 呎', inch: 'inches дюйм 吋',
  celsius: 'degree grado centigrado degre grad grau градус डिग्री 度 摂氏 摄氏 摄氏度 °', fahrenheit: '華氏 华氏 华氏度', liter: 'л ली 公升', milliliter: 'мл मिली cl', us_cup: 'cup taza tasse xicara чашка कप カップ 杯', us_gallon: 'gallon galon gallone galao галлон गैलन ガロン 加仑', us_pint: 'pint pinta пинта पिंट パイント 品脱', us_fluid_ounce: 'floz oz', tablespoon: 'cucharada esslöffel el', teaspoon: 'cucharadita teelöffel tl',
  square_meter: 'м² м2 平米 平方公尺', hectare: 'га', square_kilometer: 'км² км2', kmh: 'км/ч', mps: 'м/с', hour: 'ч час', minute: 'мин', second: 'с сек', megabyte: 'mo мб', gigabyte: 'go гб', kilobyte: 'ko кб', terabyte: 'to тб', metric_horsepower: 'cv ch лс 马力 馬力', kilowatt: 'квт', watt: 'вт', kilowatt_hour: 'квтч', kilocalorie: 'ккал', degree: '°',
};
const SPOKEN_WORDS: Record<string, string> = { 'metre carre': 'square_meter', 'quadratmeter': 'square_meter', 'quadratfuß': 'square_foot', 'кв м': 'square_meter' }, ODD: Record<string, string> = { feet: 'foot', pes: 'pe' };

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/([a-z])[\u0300-\u036f]+/g, '$1').normalize('NFC').replace(/[（(].*?[)）]/g, '').replace(/[.?¿!¡]+$/g, '').replace(/\s+/g, ' ').trim();
/** Same form for singular and plural; one letter would match anything, so it is left alone. */
const stem = (s: string) => s.split(' ').map(w => { const x = ODD[w] ?? w, cut = x.replace(/(es|s|en|n|e)$|(?<=[а-я]{2})(ами|ями|ов|ев|ах|ях|ам|ям|ом|ем|ы|и|а|я|у|ю|е|о|ь|й)$/, ''); return cut.length > 1 ? cut : x; }).join(' ');
const made = new Map<string, Array<Map<string, Unit>>>();

function index(lang: string, name: Names): Array<Map<string, Unit>> {
  const ready = made.get(lang); if (ready) return ready;
  const all = CATEGORIES.map(c => {
    const m = new Map<string, Unit>(), put = (k: string | undefined, u: Unit) => { const f = fold(k ?? ''); for (const x of [f, stem(f)]) if (x && !m.has(x)) m.set(x, u); };
    for (const u of c.units) { m.set(u.symbol.toLowerCase(), m.get(u.symbol.toLowerCase()) ?? u); for (const k of u.aliases ?? []) put(k, u); }
    for (const u of c.units) { put(name(u.id), u); put(u.name, u); }
    for (const u of c.units) for (const k of SPOKEN[u.id]?.split(' ') ?? []) put(k, u);
    for (const [k, id] of Object.entries(SPOKEN_WORDS)) { const u = c.units.find(x => x.id === id); if (u) put(k, u); }
    return m;
  });
  made.set(lang, all); return all;
}

function find(m: Map<string, Unit>, word: string, loose: boolean): Unit | undefined {
  const f = fold(word).replace(/^(何|多少|几|कितने )/, '').replace(/ (में|को|से)$/, ''), short = f.replace(/^(degree|grado|degre|grad|grau|градус|डिग्री)\S*\s+(?=\S)/, ''), hit = m.get(f) ?? m.get(stem(f)) ?? m.get(short) ?? m.get(stem(short));
  if (hit || !loose || f.length < 3) return hit;
  // Russian and Hindi change the ending with the case: take the name that shares the longest start.
  let best: Unit | undefined, most = 0;
  for (const [k, u] of m) { let n = 0; while (n < k.length && n < f.length && k[n] === f[n]) n++; const score = n - Math.abs(k.length - f.length) / 10; if (score > most && n >= 3 && n >= Math.min(k.length, f.length) - 2 && Math.abs(k.length - f.length) < 5) { most = score; best = u; } }
  return best;
}

const LINK = /\s(?:to|into|in|as|a|en|em|para|à|nach|zu|auf|в|во|को|से|=|→|->)(?=\s)/giu, CJK = /^(.+?)(?:を|は|から|等于|转换为|转换成|换算成|换成|转成|转为|转|到|是)(.+?)(?:に変換|に|へ|で|は|いくつ|だと|ですか)?$/u;
function halves(s: string): Array<[string, string]> {
  const cjk = CJK.exec(s), out: Array<[string, string]> = cjk ? [[cjk[1], cjk[2]]] : [];
  const hindi = /^(.*\d.*\S)\s+(\S+)\s+में$/u.exec(s); if (hindi) out.push([hindi[1], hindi[2]]);
  for (const m of [...s.matchAll(LINK)].reverse()) out.push([s.slice(0, m.index), s.slice(m.index + m[0].length)]);
  return out;
}

export function ask(text: string, lang: string, name: Names): Asked | null {
  const s = text.trim().replace(/[?？]$/, '').trim(), maps = index(lang, name), loose = lang === 'ru' || lang === 'hi';
  if (!/\d/.test(s)) return null;
  const amount = (c: Category, m: Map<string, Unit>, left: string, to?: Unit): Asked | null => {
    let first: Unit | undefined;
    const clean = left.replace(/[^\d\s.,/'"+-][^\d]*/gu, w => { const u = find(m, w.trim(), loose); first ??= u; return u ? ` ${u.symbol} ` : w; }).replace(/\s+/g, ' ').trim();
    if (!first && !/['"]/.test(clean)) return null;
    const q = parseQuantity(c, clean, first ?? c.units[0]); if (!q) return null;
    const several = q.compound || /['"]/.test(clean);
    return { category: c, from: q.detected ?? first ?? c.units[0], to, amount: several ? clean : (/^[+-]?[\d.,/\s]+/.exec(clean)?.[0].trim() ?? clean) };
  };
  for (const [left, right] of halves(s)) for (const [i, c] of CATEGORIES.entries()) { const to = find(maps[i], right, loose), r = to && amount(c, maps[i], left, to); if (r) return r; }
  for (const [i, c] of CATEGORIES.entries()) { const r = amount(c, maps[i], s); if (r) return r; }
  return null;
}
