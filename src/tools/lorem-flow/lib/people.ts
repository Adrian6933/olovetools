import { makeRng } from './generate';

export const FIELDS = ['name', 'email', 'phone', 'company', 'address', 'city', 'date', 'amount', 'id'] as const;
export type FieldId = (typeof FIELDS)[number];

interface Pool { first: string[]; last: string[]; city: string[]; street: string[]; company: string[]; phone: string; addr: (s: string, n: number) => string; join?: string; lastFirst?: boolean }
const w = (s: string) => s.split(' ');
const spaced = (s: string) => s.split(',');

const POOL: Record<string, Pool> = {
  en: { first: w('Olivia Liam Emma Noah Ava James Sophia Henry Grace Lucas Chloe Owen Ruby Jack'), last: w('Carter Hughes Bennett Morgan Reed Foster Hayes Brooks Turner Walsh Parker Quinn Doyle Shaw'), city: spaced('Portland,Bristol,Austin,Leeds,Denver,Dublin,Boston,York'), street: spaced('Oak Street,Mill Lane,Park Avenue,High Street,River Road,Station Road'), company: spaced('Northwind Studio,Blue Harbor,Fern & Co,Lantern Labs,Copperline,Maple Works'), phone: '+1 555 01## ####', addr: (s, n) => `${n} ${s}` },
  es: { first: w('Lucía Hugo Martina Mateo Sofía Leo Valeria Daniel Carmen Pablo Alba Diego Nerea Álvaro'), last: w('García Navarro Romero Serrano Molina Vega Ortega Campos Iglesias Prieto Castro Gil Rubio Marín'), city: spaced('Sevilla,Valencia,Bilbao,Granada,Zaragoza,Málaga,Gijón,Salamanca'), street: spaced('Calle Mayor,Avenida del Puerto,Calle del Sol,Paseo de la Ribera,Plaza Nueva,Calle Olmo'), company: spaced('Estudio Nogal,Taller Azul,Marea Viva,Puerto Norte,Lumbre,Casa Olmo'), phone: '+34 600 ### ###', addr: (s, n) => `${s}, ${n}` },
  fr: { first: w('Camille Louis Léa Gabriel Manon Jules Chloé Arthur Inès Hugo Zoé Paul Alice Théo'), last: w('Martin Moreau Laurent Girard Lefèvre Mercier Blanc Garnier Faure Rousseau Fontaine Chevalier'), city: spaced('Lyon,Nantes,Bordeaux,Lille,Rennes,Annecy,Dijon,Tours'), street: spaced('rue des Lilas,avenue Victor Hugo,rue du Port,place du Marché,rue de la Gare,quai Neuf'), company: spaced('Atelier Brume,Maison Tilleul,Studio Rive,Papier Bleu,Verger & Fils,Hélice'), phone: '+33 6 39 98 ## ##', addr: (s, n) => `${n} ${s}` },
  de: { first: w('Emma Paul Mia Jonas Hannah Felix Lena Lukas Clara Max Greta Anton Ida Moritz'), last: w('Müller Schneider Fischer Weber Wagner Becker Hoffmann Koch Richter Wolf Neumann Braun'), city: spaced('Leipzig,Bremen,Köln,Freiburg,Dresden,Kiel,Mainz,Ulm'), street: spaced('Lindenstraße,Bahnhofstraße,Gartenweg,Hauptstraße,Am Markt,Schulstraße'), company: spaced('Werkhaus Nord,Studio Kiesel,Blaupause,Feldmann & Söhne,Kontor Süd,Holzweg'), phone: '+49 151 0####-###', addr: (s, n) => `${s} ${n}` },
  pt: { first: w('Matilde Francisco Leonor Tomás Beatriz Miguel Inês Rafael Clara Duarte Júlia Pedro Laura Caio'), last: w('Silva Santos Ferreira Costa Oliveira Pereira Almeida Ribeiro Carvalho Teixeira Moura Rocha'), city: spaced('Porto,Braga,Coimbra,Curitiba,Recife,Évora,Santos,Faro'), street: spaced('Rua das Flores,Avenida Central,Rua do Sol,Travessa Nova,Rua da Praia,Largo do Carmo'), company: spaced('Estúdio Maré,Oficina Norte,Casa Cedro,Vento Sul,Papel Azul,Farol'), phone: '+351 910 ### ###', addr: (s, n) => `${s}, ${n}` },
  ru: { first: w('Анна Иван Мария Алексей Ольга Дмитрий Елена Максим Дарья Артём Полина Никита'), last: w('Ветрова Соколов Лебедева Орлов Зорина Белов Миронова Крылов Савина Громов'), city: spaced('Казань,Томск,Самара,Пермь,Тула,Сочи,Уфа,Псков'), street: spaced('ул. Садовая,ул. Лесная,пр. Мира,ул. Речная,ул. Школьная,наб. Южная'), company: spaced('Северный ветер,Студия Клён,Маяк,Бумага и Ко,Третий берег,Искра'), phone: '+7 900 ###-##-##', addr: (s, n) => `${s}, ${n}` },
  hi: { first: w('आरव अनन्या विवान दीया अर्जुन मीरा कबीर इशिता रोहन काव्या'), last: w('शर्मा वर्मा गुप्ता मेहता जोशी नायर राव मिश्रा सिंह पटेल'), city: spaced('जयपुर,पुणे,लखनऊ,भोपाल,कोच्चि,इंदौर'), street: spaced('गांधी मार्ग,स्टेशन रोड,बाग रोड,नेहरू नगर,झील रोड'), company: spaced('नीला स्टूडियो,उत्तर कारखाना,दीपक लैब्स,कमल एंड कंपनी,किनारा'), phone: '+91 90000 #####', addr: (s, n) => `${n}, ${s}` },
  ja: { first: w('陽菜 蓮 結衣 湊 葵 悠真 凛 大翔 さくら 樹'), last: w('佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤'), city: spaced('京都市,金沢市,神戸市,仙台市,松本市,長崎市'), street: spaced('桜町,本町,緑が丘,川端町,港町'), company: spaced('株式会社青葉,北風デザイン,灯台ラボ,紙と木,みなと工房'), phone: '090-0000-####', addr: (s, n) => `${s}${n}番地`, join: ' ', lastFirst: true },
  zh: { first: w('子涵 宇轩 欣怡 浩然 梓萱 一诺 俊杰 雨桐 思远 若曦'), last: w('王 李 张 刘 陈 杨 赵 黄 周 吴'), city: spaced('杭州,成都,厦门,南京,昆明,青岛'), street: spaced('桃园路,中山路,湖滨路,文化街,建设路'), company: spaced('青木设计,北风工作室,灯塔科技,纸上印务,海港贸易'), phone: '138 0000 ####', addr: (s, n) => `${s}${n}号`, join: '', lastFirst: true },
};
export const PEOPLE_LANGS = Object.keys(POOL);

/** Latin slug for e-mails, whatever the script of the name. */
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^a-z]+/g, '');

/** Invented people. Domains, phone ranges and addresses are reserved or made up, so nobody gets a stray message. */
export function people(lang: string, rows: number, fields: FieldId[], seed: string): Array<Record<string, string | number>> {
  const p = POOL[lang] ?? POOL.en, r = makeRng(seed);
  const day = 86400000, base = Date.UTC(2026, 0, 1);
  return Array.from({ length: rows }, (_, i) => {
    const first = r.pick(p.first), last = r.pick(p.last);
    const mail = slug(first) && slug(last) ? `${slug(first)}.${slug(last)}` : `user${i + 1}`;
    const all: Record<FieldId, () => string | number> = {
      name: () => (p.lastFirst ? `${last}${p.join ?? ' '}${first}` : `${first} ${last}`),
      email: () => `${mail}${r.int(1, 99)}@example.${r.pick(['com', 'org', 'net'])}`,
      phone: () => p.phone.replace(/#/g, () => String(r.int(0, 9))),
      company: () => r.pick(p.company),
      address: () => p.addr(r.pick(p.street), r.int(1, 180)),
      city: () => r.pick(p.city),
      date: () => new Date(base - r.int(0, 900) * day).toISOString().slice(0, 10),
      amount: () => r.int(500, 250000) / 100,
      id: () => i + 1,
    };
    return Object.fromEntries(fields.map(f => [f, all[f]()]));
  });
}

const csvCell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export function peopleText(rows: Array<Record<string, string | number>>, as: 'csv' | 'json' | 'sql' | 'tsv'): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  if (as === 'json') return JSON.stringify(rows, null, 2);
  if (as === 'sql') return `INSERT INTO people (${cols.join(', ')}) VALUES\n${rows.map(r => `  (${cols.map(c => (typeof r[c] === 'number' ? r[c] : `'${String(r[c]).replace(/'/g, "''")}'`)).join(', ')})`).join(',\n')};`;
  const sep = as === 'tsv' ? '\t' : ',';
  return [cols.join(sep), ...rows.map(r => cols.map(c => (as === 'tsv' ? r[c] : csvCell(r[c]))).join(sep))].join('\n');
}
