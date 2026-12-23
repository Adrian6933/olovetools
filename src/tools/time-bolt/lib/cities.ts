/** zone | country | es | fr | de | pt | ru | hi | ja | zh. An empty name means "as in English"; the English name comes first after the country. */
const TABLE = `America/New_York|US|New York|Nueva York|New York|New York|Nova York|Нью-Йорк|न्यूयॉर्क|ニューヨーク|纽约
America/Los_Angeles|US|Los Angeles|Los Ángeles|Los Angeles|Los Angeles|Los Angeles|Лос-Анджелес|लॉस एंजेलिस|ロサンゼルス|洛杉矶
America/Chicago|US|Chicago|Chicago|Chicago|Chicago|Chicago|Чикаго|शिकागो|シカゴ|芝加哥
America/Denver|US|Denver|Denver|Denver|Denver|Denver|Денвер|डेनवर|デンバー|丹佛
America/Phoenix|US|Phoenix|Phoenix|Phoenix|Phoenix|Phoenix|Финикс|फीनिक्स|フェニックス|凤凰城
America/Anchorage|US|Anchorage|Anchorage|Anchorage|Anchorage|Anchorage|Анкоридж|एंकरेज|アンカレッジ|安克雷奇
Pacific/Honolulu|US|Honolulu|Honolulu|Honolulu|Honolulu|Honolulu|Гонолулу|होनोलूलू|ホノルル|檀香山
America/Toronto|CA|Toronto|Toronto|Toronto|Toronto|Toronto|Торонто|टोरंटो|トロント|多伦多
America/Vancouver|CA|Vancouver|Vancouver|Vancouver|Vancouver|Vancouver|Ванкувер|वैंकूवर|バンクーバー|温哥华
America/Mexico_City|MX|Mexico City|Ciudad de México|Mexico|Mexiko-Stadt|Cidade do México|Мехико|मेक्सिको सिटी|メキシコシティ|墨西哥城
America/Bogota|CO|Bogotá|Bogotá|Bogota|Bogotá|Bogotá|Богота|बोगोटा|ボゴタ|波哥大
America/Lima|PE|Lima|Lima|Lima|Lima|Lima|Лима|लीमा|リマ|利马
America/Caracas|VE|Caracas|Caracas|Caracas|Caracas|Caracas|Каракас|काराकास|カラカス|加拉加斯
America/Santiago|CL|Santiago|Santiago de Chile|Santiago|Santiago de Chile|Santiago|Сантьяго|सैंटियागो|サンティアゴ|圣地亚哥
America/Argentina/Buenos_Aires|AR|Buenos Aires|Buenos Aires|Buenos Aires|Buenos Aires|Buenos Aires|Буэнос-Айрес|ब्यूनस आयर्स|ブエノスアイレス|布宜诺斯艾利斯
America/Montevideo|UY|Montevideo|Montevideo|Montevideo|Montevideo|Montevidéu|Монтевидео|मोंटेवीडियो|モンテビデオ|蒙得维的亚
America/Guayaquil|EC|Quito|Quito|Quito|Quito|Quito|Кито|क्विटो|キト|基多
America/Sao_Paulo|BR|São Paulo|São Paulo|São Paulo|São Paulo|São Paulo|Сан-Паулу|साओ पाउलो|サンパウロ|圣保罗
America/Manaus|BR|Manaus|Manaos|Manaus|Manaus|Manaus|Манаус|मनौस|マナウス|马瑙斯
Atlantic/Reykjavik|IS|Reykjavik|Reikiavik|Reykjavik|Reykjavík|Reykjavik|Рейкьявик|रेकजाविक|レイキャビク|雷克雅未克
Africa/Casablanca|MA|Casablanca|Casablanca|Casablanca|Casablanca|Casablanca|Касабланка|कासाब्लांका|カサブランカ|卡萨布兰卡
Europe/Lisbon|PT|Lisbon|Lisboa|Lisbonne|Lissabon|Lisboa|Лиссабон|लिस्बन|リスボン|里斯本
Atlantic/Madeira|PT|Madeira|Madeira|Madère|Madeira|Madeira|Мадейра|मदेइरा|マデイラ|马德拉
Europe/London|GB|London|Londres|Londres|London|Londres|Лондон|लंदन|ロンドン|伦敦
Europe/Dublin|IE|Dublin|Dublín|Dublin|Dublin|Dublin|Дублин|डबलिन|ダブリン|都柏林
Europe/Paris|FR|Paris|París|Paris|Paris|Paris|Париж|पेरिस|パリ|巴黎
Europe/Brussels|BE|Brussels|Bruselas|Bruxelles|Brüssel|Bruxelas|Брюссель|ब्रसेल्स|ブリュッセル|布鲁塞尔
Europe/Amsterdam|NL|Amsterdam|Ámsterdam|Amsterdam|Amsterdam|Amsterdã|Амстердам|एम्सटर्डम|アムステルダム|阿姆斯特丹
Europe/Berlin|DE|Berlin|Berlín|Berlin|Berlin|Berlim|Берлин|बर्लिन|ベルリン|柏林
Europe/Zurich|CH|Zurich|Zúrich|Zurich|Zürich|Zurique|Цюрих|ज़्यूरिख़|チューリッヒ|苏黎世
Europe/Vienna|AT|Vienna|Viena|Vienne|Wien|Viena|Вена|वियना|ウィーン|维也纳
Europe/Prague|CZ|Prague|Praga|Prague|Prag|Praga|Прага|प्राग|プラハ|布拉格
Europe/Warsaw|PL|Warsaw|Varsovia|Varsovie|Warschau|Varsóvia|Варшава|वारसॉ|ワルシャワ|华沙
Europe/Stockholm|SE|Stockholm|Estocolmo|Stockholm|Stockholm|Estocolmo|Стокгольм|स्टॉकहोम|ストックホルム|斯德哥尔摩
Europe/Oslo|NO|Oslo|Oslo|Oslo|Oslo|Oslo|Осло|ओस्लो|オスロ|奥斯陆
Europe/Copenhagen|DK|Copenhagen|Copenhague|Copenhague|Kopenhagen|Copenhague|Копенгаген|कोपेनहेगन|コペンハーゲン|哥本哈根
Europe/Helsinki|FI|Helsinki|Helsinki|Helsinki|Helsinki|Helsinque|Хельсинки|हेलसिंकी|ヘルシンキ|赫尔辛基
Europe/Madrid|ES|Madrid|Madrid|Madrid|Madrid|Madri|Мадрид|मैड्रिड|マドリード|马德里
Atlantic/Canary|ES|Canary Islands|Canarias|Canaries|Kanaren|Canárias|Канары|कैनरी द्वीप|カナリア諸島|加那利群岛
Europe/Rome|IT|Rome|Roma|Rome|Rom|Roma|Рим|रोम|ローマ|罗马
Europe/Athens|GR|Athens|Atenas|Athènes|Athen|Atenas|Афины|एथेंस|アテネ|雅典
Europe/Kyiv|UA|Kyiv|Kiev|Kiev|Kiew|Kiev|Киев|कीव|キーウ|基辅
Europe/Bucharest|RO|Bucharest|Bucarest|Bucarest|Bukarest|Bucareste|Бухарест|बुखारेस्ट|ブカレスト|布加勒斯特
Europe/Istanbul|TR|Istanbul|Estambul|Istanbul|Istanbul|Istambul|Стамбул|इस्तांबुल|イスタンブール|伊斯坦布尔
Europe/Moscow|RU|Moscow|Moscú|Moscou|Moskau|Moscou|Москва|मॉस्को|モスクワ|莫斯科
Africa/Cairo|EG|Cairo|El Cairo|Le Caire|Kairo|Cairo|Каир|काहिरा|カイロ|开罗
Africa/Lagos|NG|Lagos|Lagos|Lagos|Lagos|Lagos|Лагос|लागोस|ラゴス|拉各斯
Africa/Nairobi|KE|Nairobi|Nairobi|Nairobi|Nairobi|Nairóbi|Найроби|नैरोबी|ナイロビ|内罗毕
Africa/Johannesburg|ZA|Johannesburg|Johannesburgo|Johannesburg|Johannesburg|Joanesburgo|Йоханнесбург|जोहान्सबर्ग|ヨハネスブルグ|约翰内斯堡
Asia/Jerusalem|IL|Jerusalem|Jerusalén|Jérusalem|Jerusalem|Jerusalém|Иерусалим|यरुशलम|エルサレム|耶路撒冷
Asia/Riyadh|SA|Riyadh|Riad|Riyad|Riad|Riade|Эр-Рияд|रियाद|リヤド|利雅得
Asia/Dubai|AE|Dubai|Dubái|Dubaï|Dubai|Dubai|Дубай|दुबई|ドバイ|迪拜
Asia/Tehran|IR|Tehran|Teherán|Téhéran|Teheran|Teerã|Тегеран|तेहरान|テヘラン|德黑兰
Asia/Tbilisi|GE|Tbilisi|Tiflis|Tbilissi|Tiflis|Tbilisi|Тбилиси|तिबिलिसी|トビリシ|第比利斯
Asia/Karachi|PK|Karachi|Karachi|Karachi|Karatschi|Karachi|Карачи|कराची|カラチ|卡拉奇
Asia/Kolkata|IN|Mumbai|Bombay|Bombay|Mumbai|Mumbai|Мумбаи|मुंबई|ムンバイ|孟买
Asia/Kathmandu|NP|Kathmandu|Katmandú|Katmandou|Kathmandu|Katmandu|Катманду|काठमांडू|カトマンズ|加德满都
Asia/Dhaka|BD|Dhaka|Daca|Dacca|Dhaka|Daca|Дакка|ढाका|ダッカ|达卡
Asia/Almaty|KZ|Almaty|Almatý|Almaty|Almaty|Almaty|Алматы|अल्माटी|アルマトイ|阿拉木图
Asia/Bangkok|TH|Bangkok|Bangkok|Bangkok|Bangkok|Bangcoc|Бангкок|बैंकॉक|バンコク|曼谷
Asia/Ho_Chi_Minh|VN|Ho Chi Minh City|Ciudad Ho Chi Minh|Hô Chi Minh-Ville|Ho-Chi-Minh-Stadt|Cidade de Ho Chi Minh|Хошимин|हो ची मिन्ह सिटी|ホーチミン|胡志明市
Asia/Jakarta|ID|Jakarta|Yakarta|Jakarta|Jakarta|Jacarta|Джакарта|जकार्ता|ジャカルタ|雅加达
Asia/Singapore|SG|Singapore|Singapur|Singapour|Singapur|Singapura|Сингапур|सिंगापुर|シンガポール|新加坡
Asia/Kuala_Lumpur|MY|Kuala Lumpur|Kuala Lumpur|Kuala Lumpur|Kuala Lumpur|Kuala Lumpur|Куала-Лумпур|कुआलालंपुर|クアラルンプール|吉隆坡
Asia/Manila|PH|Manila|Manila|Manille|Manila|Manila|Манила|मनीला|マニラ|马尼拉
Asia/Hong_Kong|HK|Hong Kong|Hong Kong|Hong Kong|Hongkong|Hong Kong|Гонконг|हांगकांग|香港|香港
Asia/Shanghai|CN|Shanghai|Shanghái|Shanghai|Shanghai|Xangai|Шанхай|शंघाई|上海|上海
Asia/Taipei|TW|Taipei|Taipéi|Taipei|Taipeh|Taipé|Тайбэй|ताइपे|台北|台北
Asia/Seoul|KR|Seoul|Seúl|Séoul|Seoul|Seul|Сеул|सियोल|ソウル|首尔
Asia/Tokyo|JP|Tokyo|Tokio|Tokyo|Tokio|Tóquio|Токио|टोक्यो|東京|东京
Australia/Perth|AU|Perth|Perth|Perth|Perth|Perth|Перт|पर्थ|パース|珀斯
Australia/Brisbane|AU|Brisbane|Brisbane|Brisbane|Brisbane|Brisbane|Брисбен|ब्रिस्बेन|ブリスベン|布里斯班
Australia/Adelaide|AU|Adelaide|Adelaida|Adélaïde|Adelaide|Adelaide|Аделаида|एडिलेड|アデレード|阿德莱德
Australia/Sydney|AU|Sydney|Sídney|Sydney|Sydney|Sydney|Сидней|सिडनी|シドニー|悉尼
Australia/Melbourne|AU|Melbourne|Melbourne|Melbourne|Melbourne|Melbourne|Мельбурн|मेलबर्न|メルボルン|墨尔本
Pacific/Auckland|NZ|Auckland|Auckland|Auckland|Auckland|Auckland|Окленд|ऑकलैंड|オークランド|奥克兰`;
const ORDER = ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh'];
/** Cities people look for that are not the name of their zone. */
const ALSO: Record<string, string> = { 'Asia/Shanghai': 'beijing pekin pequin peking pékin пекин बीजिंग 北京 shenzhen', 'Asia/Kolkata': 'delhi nueva delhi bangalore bengaluru calcutta kolkata дели दिल्ली デリー 德里', 'America/Sao_Paulo': 'rio de janeiro brasilia', 'Asia/Ho_Chi_Minh': 'hanoi saigon', 'America/New_York': 'washington miami boston atlanta orlando est edt', 'America/Los_Angeles': 'san francisco seattle las vegas san diego pst pdt', 'America/Chicago': 'dallas houston austin cst cdt', 'America/Denver': 'salt lake mst mdt', 'Europe/London': 'edinburgh manchester gmt bst', 'Europe/Madrid': 'barcelona valencia sevilla cet cest', 'Europe/Berlin': 'münchen munich hamburg frankfurt köln', 'Europe/Rome': 'milano milan venezia napoli', 'Asia/Tokyo': 'osaka kyoto 大阪 京都 jst', 'Asia/Dubai': 'abu dhabi', 'America/Mexico_City': 'guadalajara', 'Asia/Jerusalem': 'tel aviv', 'Europe/Kyiv': 'kiev', 'America/Toronto': 'montreal ottawa', 'Europe/Zurich': 'geneva ginebra genève bern', UTC: 'gmt zulu' };
export interface City { tz: string; name: string; country: string; find: string }
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[_\s-]+/g, ' ').trim();
/** Every zone the browser knows, named in the reader's language where a name is known. */
export function cities(lang: string): { known: City[]; all: Map<string, City> } {
  let regions: Intl.DisplayNames | null = null; try { regions = new Intl.DisplayNames(lang, { type: 'region' }); } catch { /* the code is shown */ }
  const at = Math.max(0, ORDER.indexOf(lang)), known: City[] = TABLE.split('\n').map(l => { const [tz, code, ...names] = l.split('|'), country = regions?.of(code) ?? code; return { tz, name: names[at] || names[0], country, find: fold([names[at], names[0], country, tz, ALSO[tz] ?? ''].join(' ')) }; });
  known.push({ tz: 'UTC', name: 'UTC', country: '', find: 'utc gmt zulu' });
  const all = new Map(known.map(c => [c.tz, c])); let ids: string[] = []; try { ids = Intl.supportedValuesOf('timeZone'); } catch { /* the table is enough */ }
  const twins: Record<string, string> = { 'Asia/Calcutta': 'Asia/Kolkata', 'Europe/Kiev': 'Europe/Kyiv', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires' };
  for (const tz of ids) { const twin = all.get(twins[tz] ?? ''); if (twin) all.set(tz, { ...twin, tz }); else if (!all.has(tz)) all.set(tz, plain(tz)); }
  return { known, all };
}
export function plain(tz: string): City { const parts = tz.split('/'), name = (parts.pop() ?? tz).replace(/_/g, ' '); return { tz, name, country: parts.join(', ').replace(/_/g, ' '), find: fold(tz.replace(/\//g, ' ')) }; }
export function search(list: { known: City[]; all: Map<string, City> }, q: string, max = 8): City[] {
  const s = fold(q); if (!s) return list.known.slice(0, max); const names = new Set<string>();
  const rank = (c: City) => (fold(c.name).startsWith(s) || (list.known.includes(c) && fold(c.country).startsWith(s)) ? 0 : c.find.split(' ').some(w => w.startsWith(s)) || c.find.includes(` ${s}`) ? 1 : c.find.includes(s) ? 2 : 9);
  return [...list.known, ...list.all.values()].map((c, i) => [rank(c), i, c] as const).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]).filter(c => !names.has(c.name) && names.add(c.name)).slice(0, max);
}
export const here = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
export const valid = (tz: string): boolean => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
