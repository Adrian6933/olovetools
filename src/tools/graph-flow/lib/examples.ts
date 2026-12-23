import { LOOK, type Grid, type Look } from '../types';

type Words = Record<string, string>;
export interface Example { id: string; title: string; grid: Grid; look: Partial<Look> }
/** Millions of people, from the UN's World Population Prospects, rounded. */
const PEOPLE: [string, number[]][] = [['CN', [654, 823, 982, 1153, 1264, 1348, 1425]], ['IN', [446, 558, 697, 870, 1060, 1241, 1396]], ['US', [177, 200, 223, 248, 282, 311, 336]], ['ID', [88, 115, 148, 182, 214, 244, 272]], ['PK', [45, 59, 81, 115, 154, 194, 227]], ['BR', [73, 96, 122, 151, 176, 196, 213]], ['NG', [45, 56, 73, 95, 123, 161, 208]], ['BD', [50, 68, 84, 107, 129, 148, 167]], ['RU', [120, 130, 139, 148, 147, 143, 146]], ['JP', [94, 105, 118, 123, 127, 128, 125]], ['DE', [73, 78, 78, 79, 82, 81, 83]], ['GB', [52, 56, 56, 57, 59, 63, 67]]];
const HOURS = [[4, 9, 22, 31, 28, 35, 52, 48], [5, 11, 24, 30, 27, 33, 49, 51], [4, 10, 26, 34, 30, 37, 55, 50], [6, 12, 25, 33, 29, 39, 58, 57], [5, 11, 23, 32, 31, 42, 66, 71], [3, 7, 18, 38, 45, 52, 74, 82], [2, 5, 15, 36, 48, 50, 61, 58]];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function examples(lang: string, w: Words): Example[] {
  const month = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' }), day = new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }), country = new Intl.DisplayNames([lang], { type: 'region' }), months = Array.from({ length: 12 }, (_, i) => cap(month.format(Date.UTC(2024, i, 15)).replace('.', ''))), grid = (g: (string | number)[][]): Grid => g.map(r => r.map(String));
  const income = [42, 49, 55, 62, 58, 71, 84, 78, 92, 105, 98, 120], costs = [35, 38, 40, 45, 42, 48, 55, 52, 60, 65, 58, 72];
  return [
    { id: 'money', title: w.exMoney, grid: grid([[w.month, w.income, w.costs], ...months.map((m, i) => [m, income[i], costs[i]])]), look: { kind: 'column', unit: 'k' } },
    { id: 'commute', title: w.exCommute, grid: grid([['', w.people], [w.car, 45], [w.transit, 27], [w.walking, 17], [w.bike, 11]]), look: { kind: 'donut', unit: '%' } },
    { id: 'people', title: w.exPeople, grid: grid([[w.year, ...PEOPLE.map(p => country.of(p[0]) ?? p[0])], ...PEOPLE[0][1].map((_, i) => [1960 + i * 10, ...PEOPLE.map(p => p[1][i])])]), look: { kind: 'race', sub: w.millions } },
    { id: 'shop', title: w.exShop, grid: grid([['', w.visits], [w.seen, 5200], [w.basket, 1480], [w.paying, 620], [w.bought, 410]]), look: { kind: 'funnel' } },
    { id: 'hours', title: w.exHours, grid: grid([['', '6 h', '8 h', '10 h', '12 h', '14 h', '16 h', '18 h', '20 h'], ...HOURS.map((h, i) => [cap(day.format(Date.UTC(2024, 0, 1 + i)).replace('.', '')), ...h])]), look: { kind: 'heat' } },
    { id: 'study', title: w.exStudy, grid: grid([['', w.studyHours, w.mark], ...[[1, 3.1], [2, 4.4], [2.5, 3.9], [3, 5.2], [4, 5], [4.5, 6.3], [5, 5.9], [6, 7.2], [6.5, 6.6], [7, 7.9], [8, 8.1], [9, 8.4], [10, 9.3]].map((r, i) => [`${i + 1}`, ...r])]), look: { kind: 'scatter' } },
  ];
}
export const lookOf = (e: Example, over: Partial<Look> = {}): Look => ({ ...LOOK, title: e.title, ...over, ...e.look });
