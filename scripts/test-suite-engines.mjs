import assert from 'node:assert/strict';
import { build } from 'esbuild';

const results = [];
async function load(file) {
  const built = await build({ entryPoints: [file], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
  return import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].contents).toString('base64'));
}
async function test(tool, run) {
  try { await run(); results.push({ tool, passed: true }); console.log(`PASS ${tool}`); }
  catch (e) { results.push({ tool, passed: false, error: e.message }); console.error(`FAIL ${tool}: ${e.message}`); }
}

await test('base64-bolt', async () => {
  const m = await load('src/tools/base64-bolt/lib/base64.ts');
  for (let length = 0; length <= 256; length++) {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 197 + length) % 256);
    for (const alphabet of ['base64', 'base64url']) {
      const encoded = m.encodeBytes(bytes, { ...m.DEFAULT_ENCODE, alphabet, padding: false });
      const decoded = m.decodeBase64(encoded);
      assert.equal(decoded.error, ''); assert.deepEqual([...decoded.value.bytes], [...bytes]);
    }
  }
  assert.equal(m.encodeBytes(new TextEncoder().encode('Hola ñ 😀')), 'SG9sYSDDsSDwn5iA');
});
await test('json-flow', async () => {
  const p = await load('src/tools/json-flow/lib/parse.ts'), s = await load('src/tools/json-flow/lib/serialize.ts');
  const raw = '{"id":18446744073709551615,"name":"España 😀"}';
  const parsed = p.parseJson(raw); assert.equal(parsed.ok, true);
  assert.equal(s.printJson(parsed.root, { indent: 2, minify: true }), raw);
  assert.equal(p.parseJson('{"a":1,}').ok, false);
  assert.equal(p.parseJson('{"a":1,}', { tolerant: true }).ok, true);
});
await test('xml-json', async () => {
  const m = await load('src/tools/xml-json/lib/xmlParse.ts');
  const xml = m.parseXml('<root title="España &amp; ñ"><a><![CDATA[x < 3]]></a></root>');
  assert.equal(xml.issues.filter(x => x.level === 'error').length, 0);
  assert.ok(m.parseXml('<root><a></root>').issues.some(x => x.level === 'error'));
});
await test('graph-flow', async () => {
  const m = await load('src/tools/graph-flow/lib/data.ts'), look = { hide: [], sort: 'none' };
  const grid = m.fromText('Mes;Ventas;Meta\nEnero;1.234,5;1.100\nFebrero;2.000,75;3.500\n'), table = m.readGrid(grid, look, 'en');
  assert.deepEqual(table.rows, ['Enero', 'Febrero']);
  assert.deepEqual(table.cols[0].values, [1234.5, 2000.75]);
  assert.deepEqual(table.cols[1].values, [1100, 3500]);
  assert.deepEqual(m.readGrid(m.fromText(m.toCsv(grid)), look, 'en').cols.map(c => c.values), table.cols.map(c => c.values));
  assert.deepEqual(m.flip(m.flip(grid)), grid);
  assert.deepEqual(m.readGrid(m.fromText('a\t1,234.5\nb\t(20)\nc\t12 %'), look, 'es').cols[0].values, [1234.5, -20, 12]);
  assert.deepEqual(m.guessUnit([['', 'x'], ['a', '42%'], ['b', '3.5 %']]), { unit: '%', front: false });
  const d = await load('src/tools/graph-flow/lib/draw/index.ts'), y = await load('src/tools/graph-flow/types.ts'), p = await load('src/tools/graph-flow/lib/paint.ts');
  const wide = m.readGrid(m.fromText('Año,A,B,C\n2020,1,2,3\n2021,4,1,2\n2022,2,6,1\n2023,5,5,5'), look, 'es');
  for (const kind of y.KINDS) for (const at of [{}, { grow: 0 }, { grow: 0.4, when: 1.5 }]) { const svg = p.toSvg(d.draw(wide, { ...y.LOOK, title: 'T <b>', kind }, { w: 800, h: 450, measure: p.measureWith('Inter'), lang: 'es', words: { total: 'T', other: 'O' }, ...at })); assert.ok(!/NaN|Infinity|undefined|<b>/.test(svg), `${kind} ${JSON.stringify(at)}`); }
});
await test('list-mixer', async () => {
  const m = await load('src/tools/list-mixer/lib/pipeline.ts'), c = await load('src/tools/list-mixer/lib/catalog.ts');
  const out = m.runPipeline('item10\nitem2\nitem1', '', { split:'lines', custom:'' }, [c.makeStep('sort', false)], 'es');
  assert.deepEqual(out.items, ['item1', 'item2', 'item10']);
});
await test('lorem-flow', async () => {
  const m = await load('src/tools/lorem-flow/lib/generate.ts'), t = await load('src/tools/lorem-flow/types.ts');
  const options = { ...t.DEFAULTS, unit:'words', count:7, seed:'review' };
  const words = m.generate(options); assert.equal(m.countWords(words, options.script), 7);
  assert.equal(m.generate(options), words);
  const chars = m.generate({ ...options, unit:'characters', count:30, script:'japanese' });
  assert.equal([...chars].length, 30);
});
await test('morse-flow', async () => {
  const m = await load('src/tools/morse-flow/lib/translate.ts');
  assert.equal(m.encode('SOS').output, '... --- ...');
  assert.equal(m.decode('... --- ...').output, 'SOS');
  assert.equal(m.encode('canción').issues.length, 0);
});
await test('subtitles-bolt', async () => {
  const p = await load('src/tools/subtitles-bolt/lib/parse.ts'), f = await load('src/tools/subtitles-bolt/lib/format.ts');
  const track = p.parseTrack('1\n00:00:00,500 --> 00:00:01,800\nHola <i>mundo</i>.\n', 'srt');
  assert.equal(track.cues.length, 1);
  assert.match(f.emit(track, 'vtt'), /00:00:00\.500 --> 00:00:01\.800/);
  assert.match(f.emit(track, 'ass'), /\\i1/);
  assert.match(f.emit(track, 'ttml'), /fontStyle="italic"/);
});
await test('entropy-bolt', async () => {
  const m = await load('src/tools/entropy-bolt/lib/charsets.ts'), e = await load('src/tools/entropy-bolt/lib/entropy.ts');
  const opts = { ...m.DEFAULT_OPTIONS, length:24, requireEach:true };
  const batch = m.generateMany(opts, 100);
  const passwords = batch.map(x => x.password);
  assert.equal(new Set(passwords).size, 100);
  for (const pw of passwords) { assert.equal(pw.length, 24); assert.match(pw, /[A-Z]/); assert.match(pw, /[a-z]/); assert.match(pw, /\d/); }
  assert.ok(e.estimateBits('password123', new Set(['password123', 'password'])).bits < 20);
});
await test('time-bolt', async () => {
  const m = await load('src/tools/time-bolt/lib/time.ts');
  const march = new Date('2026-03-15T12:00:00Z'), april = new Date('2026-04-05T12:00:00Z');
  assert.equal(m.offsetMinutes('Europe/Madrid', march), 60);
  assert.equal(m.offsetMinutes('America/New_York', march), -240);
  assert.equal(m.offsetMinutes('Europe/Madrid', april), 120);
  assert.equal(m.offsetMinutes('Europe/London', april), 60);
});
await test('cron-flow', async () => {
  const p = await load('src/tools/cron-flow/lib/cron.ts'), s = await load('src/tools/cron-flow/lib/schedule.ts');
  const parsed = p.parseCron('0 9 * * 1-5');
  const next = s.nextOccurrences(parsed.cron, Date.parse('2026-10-23T10:00:00Z'), 'UTC', 2);
  assert.equal(new Date(next[0].ts).toISOString(), '2026-10-26T09:00:00.000Z');
  assert.equal(new Date(next[1].ts).toISOString(), '2026-10-27T09:00:00.000Z');
});
await test('unitflow', async () => {
  const m = await load('src/tools/unitflow/lib/units.ts');
  const cat = m.CATEGORY_BY_ID.temperature;
  const c = cat.units.find(u => u.symbol === '°C'), f = cat.units.find(u => u.symbol === '°F');
  const value = m.parseQuantity(cat, '-40', c);
  assert.deepEqual(m.fromBase(f, value.base), { n:-40n, d:1n });
});
await test('wordflow', async () => {
  const m = await load('src/tools/wordflow/lib/analyze.ts');
  const text = 'Hola España, esta es una prueba.';
  const words = m.tokenize(text, 'es'); assert.equal(words.length, 6);
  assert.ok(m.tokenize('日本語のテストです', 'ja').length > 1);
});
await test('qr-bolt', async () => {
  const m = await load('src/tools/qr-bolt/lib/qr.ts');
  assert.equal(m.buildWifi({ ssid:'Casa;Ñ', password:'a\\b;c:d', security:'WPA' }), 'WIFI:T:WPA;S:Casa\\;Ñ;P:a\\\\b\\;c\\:d;;');
});
await test('qr-reader', async () => {
  const m = await load('src/tools/qr-reader/lib/parse.ts');
  const payload = m.parsePayload('WIFI:T:WPA;S:Casa\\;Ñ;P:abc;;');
  assert.equal(payload.kind, 'wifi');
  assert.ok(m.reviewUrl('https://user:secret@example.com/')?.warnings.length > 0);
});
await test('colorsnap', async () => {
  const m = await load('src/tools/colorsnap/lib/color.ts');
  assert.equal(m.contrastRatio({r:0,g:0,b:0},{r:255,g:255,b:255}), 21);
  for (const rgb of [[230,57,70],[69,123,157],[0,0,0],[255,255,255]]) {
    const lab = m.rgbToOklab(...rgb), round = m.oklabToRgb(lab.L,lab.a,lab.b);
    assert.ok(Math.abs(round.r-rgb[0]) <= 1 && Math.abs(round.g-rgb[1]) <= 1 && Math.abs(round.b-rgb[2]) <= 1);
  }
});
await test('zip-flow', async () => {
  const m = await load('src/tools/zip-flow/lib/files.ts');
  const taken = new Set();
  assert.equal(m.uniquePath('España.txt', taken), 'España.txt');
  taken.add('España.txt');
  assert.equal(m.uniquePath('España.txt', taken), 'España (2).txt');
  assert.ok(!m.sanitizePath('../../private/file.txt').includes('..'));
});
await test('url-bolt', async () => {
  const m = await load('src/tools/url-bolt/lib/codec.ts');
  const source = 'España 😀 & /?';
  for (const profile of ['component','strict','form','path','query','fragment','rfc5987']) {
    const encoded = m.encode(source, { profile });
    assert.equal(m.decode(encoded.value, { plusAsSpace: profile === 'form' }).value, source);
  }
  assert.ok(m.decode('%ZZ %E0%A4%A').issues.length > 0);
});

await test('jwt-bolt', async () => {
  const m = await load('src/tools/jwt-bolt/lib/crypto.ts');
  const key = { kind:'secret-utf8', text:'review-secret-only' };
  const signed = await m.signToken('{"alg":"HS256","typ":"JWT"}', '{"sub":"España","admin":false}', 'HS256', key);
  assert.ok(signed.token);
  const parts = signed.token.split('.');
  assert.equal((await m.verifySignature(parts.slice(0,2).join('.'), parts[2], 'HS256', key)).state, 'valid');
  assert.equal((await m.verifySignature(parts.slice(0,2).join('.'), parts[2], 'HS256', { ...key, text:'other' })).state, 'invalid');
});
await test('sql-flow', async () => {
  const m = await load('src/tools/sql-flow/lib/analyze.ts');
  const source = "SELECT 'a;b' AS value FROM users WHERE name = 'o''neil'; SELECT 2;";
  assert.equal(m.analyze(source).statements.length, 2);
  assert.ok(m.analyze("SELECT 'unclosed").issues.some(x=>x.severity==='error'));
});
await test('hex-to-rgb', async () => {
  const m = await load('src/tools/hex-to-rgb/lib/color.ts');
  const red = {r:255,g:0,b:0,a:1};
  assert.deepEqual(m.rgbToHsl(red), {h:0,s:100,l:50});
  const round = m.hslToRgb(m.rgbToHsl(red));
  assert.ok(Math.abs(round.r-255)<0.001 && round.g===0 && round.b===0);
});
await test('whiteboard-flow', async () => {
  const io = await load('src/tools/whiteboard-flow/lib/io.ts'), g = await load('src/tools/whiteboard-flow/lib/geo.ts'), l = await load('src/tools/whiteboard-flow/lib/look.ts'), h = await load('src/tools/whiteboard-flow/lib/hand.ts'), tp = await load('src/tools/whiteboard-flow/lib/templates.ts');
  const item = (id, x, y, more = {}) => ({ id, kind: 'box', x, y, w: 100, h: 60, ink: 'blue', size: 2, text: '', fill: 'soft', ...more }), a = item('a', 0, 0), b = item('b', 300, 200), arrow = item('c', 0, 0, { kind: 'arrow', from: { x: 0, y: 0, on: 'a' }, to: { x: 0, y: 0, on: 'b' }, route: 'straight' }), all = new Map([a, b, arrow].map(i => [i.id, i])), find = id => all.get(id);
  const back = io.revive(JSON.parse(JSON.stringify(io.slim({ hand: true, items: [a, b, arrow] })))); assert.equal(back.items.length, 3); assert.equal(back.hand, true); assert.equal(back.items[2].to.on, 'b');
  assert.equal(io.revive({ items: [{ ...a, x: Infinity }] }), null); assert.equal(io.revive({ items: [{ ...a, w: 1e9 }] }), null); assert.equal(io.revive({ items: [{ ...a, kind: 'script' }] }), null); assert.equal(io.revive({ items: [a, a] }).items.length, 1); assert.equal(io.revive({ items: [a, { ...arrow, to: { x: 5, y: 5, on: 'zz' } }] }).items[1].to.on, undefined);
  const old = io.fromOld({ version: 2, layout: 'kanban', nodes: [{ id: 'n', kind: 'note', x: 0, y: 0, w: 208, h: 132, z: 1, text: 'España', color: 'purple', column: 'done' }], edges: [] }, { todo: 'P', inprogress: 'E', done: 'Hecho' }); assert.deepEqual(old.items.map(i => [i.kind, i.text, i.ink]), [['frame', 'Hecho', 'ink'], ['note', 'España', 'violet']]);
  assert.deepEqual(io.toLines('- Pan\n\n3) Huevos\n[x] Sal\n• Té'), ['Pan', 'Huevos', 'Sal', 'Té']);
  assert.equal(io.toText([item('f', -10, -10, { kind: 'frame', w: 200, h: 200, text: 'Uno' }), { ...a, text: 'dentro' }, { ...b, text: 'fuera' }]), '- fuera\n\n## Uno\n\n- dentro\n');
  for (const route of ['straight', 'curve', 'elbow']) { const p = g.route({ ...arrow, route }, find); assert.ok(!g.holds(a, p.a) && !g.holds(b, p.b)); assert.ok(p.a.x < p.b.x); }
  assert.equal(g.pick([a, b], { x: 350, y: 230 }, 4, find).id, 'b'); const ring = item('r', -50, -50, { w: 600, h: 600, fill: 'none' }); assert.equal(g.pick([a, ring], { x: 50, y: 30 }, 4, find).id, 'a'); assert.equal(g.pick([a, ring], { x: 250, y: 400 }, 4, find).id, 'r');
  assert.equal(g.align({ x: 303, y: 0, w: 100, h: 60 }, [b], 6).dx, -3); const neat = g.tidy([item('1', 5, 3), item('2', 130, 9), item('3', 9, 190), item('4', 160, 200)]); assert.equal(new Set(neat.map(i => i.x)).size * new Set(neat.map(i => i.y)).size, 4);
  const ruler = (s, px) => s.length * px * 0.5; assert.deepEqual(l.fold('hola que tal', 40, 10, ruler), ['hola que', 'tal']); assert.deepEqual(l.fold('abcdefghij', 25, 10, ruler), ['abcde', 'fghij']); const f = l.fit('una nota con bastante texto dentro', 100, 60, 40, ruler); assert.ok(f.lines.length * f.lead <= 60 && f.lines.every(x => ruler(x, f.px) <= 100.5));
  const around = (n, at) => Array.from({ length: n }, (_, i) => at(i / (n - 1))); assert.equal(h.guess(around(40, k => ({ x: 60 * Math.cos(k * 6.2), y: 60 * Math.sin(k * 6.2) }))), 'oval'); assert.equal(h.guess(around(20, k => ({ x: k * 200, y: k * 3 }))), 'line'); assert.equal(h.guess(around(40, k => { const s = k * 4, e = Math.min(3, Math.floor(s)), u = (s - e) * 100; return [{ x: u, y: 0 }, { x: 100, y: u }, { x: 100 - u, y: 100 }, { x: 0, y: 100 - u }][e]; })), 'box');
  const words = new Proxy({}, { get: (_, k) => String(k) }); for (const which of tp.TEMPLATES) { const made = tp.build(which, words, 'es'); assert.ok(made.length > 3); assert.equal(io.revive({ items: made }).items.length, made.length); }
});
await test('tts-bolt', async () => {
  const m = await load('src/tools/tts-bolt/lib/captions.ts');
  const cues = [{ startMs:500,endMs:1800,text:'España y ñ' }];
  assert.match(m.toSrt(cues), /00:00:00,500 --> 00:00:01,800/);
  assert.match(m.toVtt(cues), /^WEBVTT/);
  assert.match(m.toVtt(cues), /España y ñ/);
  const w = await load('src/tools/tts-bolt/lib/script.ts'), v = await load('src/tools/tts-bolt/lib/voices.ts');
  const parts = w.fromText('Hola a la NASA. [1.5s] Sigue.\n\nOtro párrafo'); assert.equal(parts.length, 2);
  const list = w.piecesOf({ parts, voice: 'es-ES-ElviraNeural', rate: 1, pitch: 1, gap: 0.5, say: [['NASA', 'la agencia']] });
  assert.equal(list.length, 3); assert.equal(list[0].rest, 1.5); assert.equal(list[1].rest, 0.5); assert.equal(list[2].rest, 0); assert.equal(list[0].text, 'Hola a la la agencia. ');
  const spoken = w.wordsOf(list[0], [['Hola', 0], ['agencia', 300]].map(([x, t]) => ({ k: 'w', x, t, d: 100 }))); assert.deepEqual(spoken.map(q => parts[0].text.slice(q.from, q.to)), ['Hola', 'NASA']);
  assert.equal(parts[0].text.slice(list[1].from(1), list[1].from(5) + 1), 'Sigue');
  const talk = w.fromText('Ana: hola\nLuis: qué tal\nAna: bien'); assert.deepEqual(w.peopleIn(talk), ['Ana', 'Luis']); assert.deepEqual(w.share(talk, { Ana: 'a', Luis: 'b' }).map(p => [p.text, p.voice]), [['hola', 'a'], ['qué tal', 'b'], ['bien', 'a']]);
  assert.deepEqual(w.peopleIn(w.fromText('Nota: esto es un texto normal.\n\nY sigue sin personajes.')), []);
  assert.equal(v.guess('The cat is on the table and it was not for you'), 'en'); assert.equal(v.guess('Esto es una prueba de que el texto está en español'), 'es'); assert.equal(v.guess('これはテストの文章です。よろしくお願いします'), 'ja');
  assert.equal(w.piecesOf({ parts: w.fromText('Una frase larga. '.repeat(400)), voice: 'x', rate: 1, pitch: 1, gap: 0, say: [] }).every(p => p.text.length <= 2800), true);
});

await test('regex-flow', async () => {
  const m = await load('src/tools/regex-flow/lib/engine.ts');
  const request = {id:1, pattern:'(?<name>\\p{L}+)', flags:'gu', text:'Hola España', replacement:'[$<name>]', mode:'replace', limit:100};
  const result = m.run(request); assert.equal(result.ok, true); assert.equal(result.total, 2);
  assert.equal(result.replaced, '[Hola] [España]');
  assert.equal(m.run({...request, pattern:'('}).ok, false);
  const zero = m.run({...request, pattern:'(?=.)', text:'😀a'});
  assert.equal(zero.total, 2);
});
await test('diffsnap', async () => {
  const m = await load('src/tools/diffsnap/lib/diff.ts');
  const options = {whitespace:'none', ignoreCase:false, ignoreBlankLines:false, granularity:'line'};
  const result = m.runDiff('uno\ndos\ntres', 'uno\nDOS\ntres', options);
  assert.equal(result.stats.modified + result.stats.added, 1);
  assert.equal(result.stats.modified + result.stats.removed, 1); assert.equal(result.stats.unchanged, 2);
  const ignored = m.runDiff('uno\ndos ', 'UNO\nDOS', {...options, ignoreCase:true, whitespace:'trailing'});
  assert.equal(ignored.stats.similarity, 1);
});
await test('markdown-live', async () => {
  const p = await load('src/tools/markdown-live/lib/parser.ts'), r = await load('src/tools/markdown-live/lib/render.ts');
  const doc = p.parse('# España\n\n`a_b` y **negrita**\n\n<script>alert(1)</script>\n\n[ataque](javascript:alert%281%29)');
  const html = r.render(doc.blocks);
  assert.match(html, /<code>a_b<\/code>/); assert.match(html, /<strong>negrita<\/strong>/);
  assert.doesNotMatch(html, /<script>|href="javascript:/);
  assert.equal(r.safeUrl('javascript:alert(1)'), '');
});
await test('css-designer', async () => {
  const r = await load('src/tools/css-designer/lib/read.ts'), c = await load('src/tools/css-designer/lib/css.ts'), y = await load('src/tools/css-designer/types.ts'), { IDEAS } = await load('src/tools/css-designer/lib/ideas.ts');
  const d = r.readCss('.card { background: linear-gradient(90deg, #ff0000 0%, rgb(0 0 255 / 50%) 100%); box-shadow: 0 4px 8px rgba(0,0,0,.5), inset 0 1px 2px #fff; border-radius: 12px 24px; border: 2px dashed #123456; backdrop-filter: blur(8px) saturate(150%); filter: grayscale(40%) hue-rotate(90deg); clip-path: polygon(0% 0%, 100% 0%, 50% 100%) }');
  assert.equal(d.shadow.layers.length, 2); assert.equal(d.shadow.layers[1].inset, true); assert.deepEqual(d.corners.px, [12, 24, 12, 24]); assert.equal(d.fill.gradient.angle, 90); assert.equal(d.fill.gradient.stops[1].alpha, 0.5); assert.equal(d.border.style, 'dashed'); assert.equal(d.glass.saturate, 150); assert.equal(d.filter.hue, 90); assert.equal(d.clip.points.length, 3);
  assert.equal(r.readCss('hello world'), null); assert.equal(r.readCss('border-radius: 12px').shadow.on, true); assert.equal(r.readCss('0 2px 4px #000').shadow.layers[0].blur, 4); assert.equal(r.readGradient('linear-gradient(to right, red, blue)').angle, 90);
  for (const { design, id } of IDEAS) { const css = c.write(design, 'css', 'hex', 'x'); assert.ok(!/NaN|undefined|null/.test(css), id); assert.deepEqual(r.revive(JSON.parse(JSON.stringify(design))), design, id); for (const as of ['tailwind', 'react']) for (const space of ['rgb', 'hsl', 'oklch']) assert.ok(!/NaN|undefined/.test(c.write(design, as, space))); if (design.subject === 'text') continue; const back = r.readCss(css.split('}')[0] + '}'); assert.deepEqual(back.shadow.layers.map(l => [l.x, l.y, l.blur, l.spread, l.color, l.inset]), c.layersOf(design).map(l => [l.x, l.y, l.blur, l.spread, l.color, l.inset]), id); assert.deepEqual(back.corners.mode === 'blob' ? back.corners.blob : back.corners.px, design.corners.mode === 'blob' ? design.corners.blob : design.corners.px, id); }
  assert.ok(!/\s/.test(c.write({ ...y.PLAIN, border: { ...y.PLAIN.border, on: true } }, 'tailwind', 'oklch').replace(/ (?=[\w[-])/g, '')));
});
await test('drawsnap', async () => {
  const g = await load('src/tools/drawsnap/lib/geometry.ts'), s = await load('src/tools/drawsnap/lib/svg.ts');
  const shape = {id:'a',type:'rect',color:'#ff0000',width:2,opacity:1,a:{x:10,y:10,p:1},b:{x:50,y:50,p:1},fill:true};
  assert.equal(g.hitTest(shape, {x:30,y:30}, 1), true);
  const svg = s.exportSvg({board:{w:320,h:240},shapes:[shape],surface:'transparent',pattern:'none'});
  assert.match(svg, /viewBox="0 0 320 240"/); assert.match(svg, /#ff0000/);
});
await test('hash-bolt', async () => {
  const m = await load('src/tools/hash-bolt/lib/verify.ts');
  const hash = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const parsed = m.parseExpected(`SHA256 (hello world.txt) = ${hash}\n${hash} *hello.txt`);
  assert.equal(parsed.length, 2); assert.equal(parsed[0].name, 'hello world.txt');
  assert.ok(parsed[0].candidates.includes('sha256'));
  assert.equal(m.toHex(hash.toUpperCase()), hash);
});
await test('codecard', async () => {
  const e = await load('src/tools/codecard/lib/edit.ts'), g = await load('src/tools/codecard/lib/langs.ts'), l = await load('src/tools/codecard/lib/layout.ts'), f = await load('src/tools/codecard/lib/film.ts'), y = await load('src/tools/codecard/types.ts'), k = await load('src/tools/codecard/lib/keep.ts');
  const st = { code: 'one\ntwo\nthree', marks: { 1: 'add' }, veils: [[4, 7]] };
  assert.deepEqual(e.rewrite(st, 'zero\none\ntwo\nthree'), { code: 'zero\none\ntwo\nthree', marks: { 2: 'add' }, veils: [[9, 12]] });
  assert.deepEqual(e.rewrite(st, 'one\ntwo\nthree!').marks, { 1: 'add' });
  assert.deepEqual(e.rewrite(st, 'one\nthree').veils, []);
  assert.deepEqual(e.key('if (a) {}', 8, 8, 'enter'), { code: 'if (a) {\n  \n}', a: 11, b: 11 });
  assert.deepEqual(e.key('a\nb', 0, 3, 'tab'), { code: '  a\n  b', a: 2, b: 7 });
  assert.equal(e.tidy('\n\t\tif a:\n\t\t\tb  \n\n'), 'if a:\n  b');
  const leaky = 'const k = "sk-proj-abcdefghijklmnop1234";\npassword = "hunter22"\nmongodb://me:s3cret@host'; assert.deepEqual(e.secrets({ code: leaky, marks: {}, veils: [] }).map(([a, b]) => leaky.slice(a, b)), ['sk-proj-abcdefghijklmnop1234', 'hunter22', 's3cret']);
  const parts = e.split({ code: Array.from({ length: 60 }, (_, i) => `l${i}`).join('\n'), marks: { 30: 'focus' }, veils: [] }, 24); assert.equal(parts.length, 3); assert.deepEqual(parts[1].marks, { 6: 'focus' });
  const samples = { python: 'def a(x):\n    return None', typescript: 'export async function a(id: string): Promise<User> {\n  const b = 1;\n}', javascript: 'const a = () => {\n  console.log(1);\n};', tsx: 'export const A = ({ a }: { a: string }) => {\n  const [b] = useState<number>(0);\n  return <div className="x">{b}</div>;\n}', json: '{"a": [1, 2]}', sql: 'SELECT a FROM b WHERE c = 1', go: 'package main\n\nfunc main() {\n  x := 1\n}', rust: 'fn main() {\n  let mut a = 1;\n  println!("{}", a);\n}', java: 'public class A {\n  public static void main(String[] a) { System.out.println(1); }\n}', cpp: '#include <iostream>\nint main() { std::cout << 1; }', css: '.a {\n  color: red;\n}', markup: '<!doctype html>\n<html></html>', 'shell-session': '$ npm install\nadded 3 packages', yaml: 'a:\n  b: 1\n  - c', php: '<?php echo 1;', ruby: 'def a\n  puts 1\nend', csharp: 'using System;\nnamespace A { class B { static void Main() { Console.WriteLine(1); } } }', docker: 'FROM node:20\nRUN npm ci\nCMD ["node"]', '': 'hello there' };
  for (const [id, code] of Object.entries(samples)) assert.equal(g.guess(code), id);
  assert.equal(g.byName('Dockerfile'), 'docker'); assert.equal(g.byName('a.min.ts'), 'typescript');
  const o = { style: y.STYLE, wrap: 0, first: 1 }, lines = s => s.split('\n').map(x => x ? x.split(/(?<=\s)|(?=\s)/).map(s => ({ s, names: [] })) : []), set = (code, more) => l.setCode(y.step(code), lines(code), { ...o, ...more }), a = set('let a = 1\nold line'), b = set('let a = 2\nlet b = a');
  assert.equal(a.h, 2 * l.lineOf(y.STYLE)); assert.equal(set('abcdefghij', { wrap: 4 }).nums[0].h, 3 * l.lineOf(y.STYLE));
  const m = f.plan(a, b); assert.deepEqual(m.kept.slice(0, 3), [[0, 0], [1, 1], [2, 2]]); assert.deepEqual(f.between(m, 1).bits.map(x => x.s).sort(), b.bits.map(x => x.s).sort()); assert.deepEqual(f.between(m, 0).bits.map(x => x.s).sort(), a.bits.map(x => x.s).sort());
  assert.equal(f.typed(a, 0).bits.length, 0); assert.equal(f.typed(a, 1).bits.length, a.bits.length);
  const hidden = { ...y.blank('key = abc123'), steps: [{ code: 'key = abc123', marks: {}, veils: [[6, 12]] }] }; assert.ok(!JSON.stringify(k.forLink(hidden)).includes('abc123')); assert.equal(k.reviveDoc({ steps: 'x' }), null); assert.equal(k.reviveDoc(JSON.parse(JSON.stringify(hidden))).steps[0].veils.length, 1);
  for (const window of y.WINDOWS) for (const shape of Object.keys(y.SHAPES)) { const sc = l.dress({ ...y.blank('a'), title: 'T', by: '@me', name: 'a.ts', shape, style: { ...y.STYLE, window, numbers: true } }, a), r = y.SHAPES[shape]; assert.ok(!JSON.stringify(sc.items).includes('null')); if (r) assert.ok(Math.abs(sc.w / sc.h - r) < 0.02); }
});
await test('clip-flow', async () => {
  const w = await load('src/tools/clip-flow/lib/twitch.ts'), t = await load('src/lib/film/time.ts'), l = await load('src/tools/clip-flow/lib/loud.ts'), n = await load('src/lib/film/net.ts'), f = await load('src/lib/film/frame.ts'), ms = await load('src/lib/film/master.ts');
  assert.deepEqual(w.parseLink('https://www.twitch.tv/videos/2345678901?t=1h2m3s'), { vod: '2345678901', from: 3723 });
  assert.deepEqual(w.parseLink('twitch.tv/marta/video/2345678901'), { vod: '2345678901', from: undefined });
  assert.deepEqual(w.parseLink(' @Marta '), { channel: 'marta' }); assert.deepEqual(w.parseLink('https://m.twitch.tv/Marta/videos'), { channel: 'marta' }); assert.deepEqual(w.parseLink('v2345678901'), { vod: '2345678901' });
  for (const [bad, key] of [['https://clips.twitch.tv/Abc', 'clip'], ['https://www.twitch.tv/marta/clip/Abc', 'clip'], ['https://twitch.tv.evil.com/videos/1', 'link'], ['https://twitch.tv/directory', 'link'], ['hola que tal', 'link']]) assert.throws(() => w.parseLink(bad), e => e.key === key);
  const q = ms.parseMaster('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=600000,RESOLUTION=640x360,FRAME-RATE=30.000\nlow/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=8000000,CODECS="avc1.64002A,mp4a.40.2",RESOLUTION=1920x1080,FRAME-RATE=60.000\nhttps://b.net/index.m3u8\n', 'https://a.net/x/master.m3u8');
  assert.deepEqual(q.map(x => [x.height, Math.round(x.fps), x.url]), [[1080, 60, 'https://b.net/index.m3u8'], [360, 30, 'https://a.net/x/low/index.m3u8']]);
  const m = (start, views) => ({ start, end: start + 30, title: '', weight: 0, views }); assert.deepEqual(w.strongest([m(10, 5), m(20, 100), m(90, 50)]).map(x => [x.start, x.weight]), [[20, 1], [90, 0.5]]);
  assert.equal(t.stamp(3723.4, true), '1:02:03.4'); assert.equal(t.stamp(59.96, true), '1:00.0'); assert.equal(t.stamp(65), '1:05');
  assert.equal(t.unstamp('1:02:03,5'), 3723.5); assert.equal(t.unstamp('1h2m3s'), 3723); assert.equal(t.unstamp('62:03'), 3723); assert.equal(t.unstamp('a'), null); assert.equal(t.unstamp(''), null);
  const levels = new Float32Array(600).fill(0.1); levels.fill(0.9, 300, 304); const p = l.peaks(levels); assert.equal(p.length, 1); assert.ok(p[0].start < 300 && p[0].end > 304); assert.equal(l.peaks(new Float32Array(300).fill(0.2)).length, 0);
  assert.equal(n.readable('https://a/4-unmuted.ts'), 'https://a/4-muted.ts');
  const drawn = []; f.layout({}, (_, ...b) => drawn.push(b), 1920, 1080, 1080, 1920, { kind: 'cam', x: 0.5, cam: { x: 0, y: 0, w: 0.25, h: 0.25 }, share: 0.35 });
  assert.equal(drawn[0][7] + drawn[1][7], 1920); for (const [x, y, sw, sh, , , dw, dh] of drawn) { assert.ok(x >= 0 && y >= 0 && x + sw <= 1920.01 && y + sh <= 1080.01); assert.ok(Math.abs(sw / sh - dw / dh) < 0.01); }
});
await test('twitchbolt', async () => {
  const { twitch } = await load('src/lib/clips/twitch.ts'), m = await load('src/lib/clips/make.ts');
  assert.deepEqual(twitch.find('mira clips.twitch.tv/Uno-a_1, https://www.twitch.tv/marta/clip/Dos?filter=clips y https://clips.twitch.tv/Uno-a_1/ https://clips.twitch.tv/embed?clip=Tres https://twitch.tv.evil.com/marta/clip/No https://www.twitch.tv/videos/123'), ['Uno-a_1', 'Dos', 'Tres']);
  assert.equal(twitch.channel(' @Marta '), 'marta'); assert.equal(twitch.channel('https://m.twitch.tv/Marta/clips?range=7d'), 'marta'); assert.equal(twitch.channel('twitch.tv/videos/1'), null); assert.equal(twitch.channel('dos palabras'), null);
  const q = [[1080], [720], [360], [1080, true]].map(([height, hevc]) => ({ name: `${height}`, height, fps: 60, rate: 0, url: '', hevc }));
  assert.equal(m.choose(q, 'best'), q[0]); assert.equal(m.choose(q, 'sharp'), q[3]); assert.equal(m.choose(q, 720), q[1]); assert.equal(m.choose(q, 480), q[2]); assert.equal(m.choose(q, 100), q[2]); assert.equal(m.choose(q.slice(0, 2), 'sharp'), q[0]);
  const e = (who, title, start, end) => ({ id: title, state: 'ready', start, end, shape: null, clip: { who, login: who, title, seconds: 30 } });
  assert.equal(m.chapters([e('Marta', 'A', 0, null), e('Luis', 'B', 5, 20), e('Marta', 'C', 0, null)], s => String(s)), '0 Marta - A\n30 Luis - B\n45 Marta - C');
  const full = { kind: 'full', x: .5, cam: {}, share: .3 }, look = { want: 'best', shape: full, known: {}, sound: false, label: { on: false, text: '{canal}' } };
  assert.ok(m.untouched(e('a', 'b', 0, null), look)); assert.ok(!m.untouched(e('a', 'b', 0, 10), look)); assert.ok(!m.untouched(e('a', 'b', 0, null), { ...look, label: { on: true, text: '{canal}' } }));
  assert.deepEqual(m.shapeOf(e('ana', 'b', 0, null), { ...look, shape: { ...full, kind: 'cam' }, known: { ana: { ...full, kind: 'crop', x: 1 } } }), { ...full, kind: 'cam', x: 1 }); assert.equal(m.labelText(e('Ana', 'b', 0, null), { text: 'twitch.tv/{channel}' }), 'twitch.tv/Ana');
});
await test('kickbolt', async () => {
  const { kick } = await load('src/lib/clips/kick.ts');
  assert.deepEqual(kick.find('kick.com/sara/clips/clip_A1 https://kick.com/sara?clip=clip_B2&x=1 https://www.kick.com/clips/clip_A1 https://kick.com/sara https://notkick.com/sara/clips/clip_C'), ['clip_A1', 'clip_B2']);
  assert.equal(kick.channel('kick.com/Sara-1'), 'sara-1'); assert.equal(kick.channel('kick.com/browse'), null);
});
await test('clip-editor', async () => {
  const m = await load('src/tools/clip-editor/lib/model.ts'), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
  const p = (id, x = {}) => ({ ...m.PIECE, id, src: 'v', kind: 'video', end: 10, ...x }), film = (pieces, x = {}) => ({ ...m.EMPTY, pieces, ...x });
  let s = m.lay([p('a'), p('b', { speed: 2, join: 'fade', joinFor: 1 }), p('c', { start: 4, end: 5, join: 'fade', joinFor: 2 })]);
  near(s[1].at, 9); near(s[1].end, 14); near(s[2].over, 0.5); near(s[2].at, 13.5); near(s.at(-1).end, 14.5);
  assert.deepEqual(m.onAt(s, 9.5).map(x => x.piece.id), ['a', 'b']); assert.deepEqual(m.onAt(s, 12).map(x => x.piece.id), ['b']);
  const cut = m.split(film([p('a'), p('b', { start: 2, speed: 2 })]), 11); near(cut.film.pieces[1].end, 4); near(cut.film.pieces[2].start, 4); near(cut.film.pieces[2].end, 10); near(m.total(cut.film), 14);
  const photo = m.split(film([p('f', { kind: 'image', end: 4 })]), 1.5); near(photo.film.pieces[0].end, 1.5); near(photo.film.pieces[1].end, 2.5); assert.equal(m.split(film([p('a')]), 0.05), null);
  near(m.trim(p('a'), 'start', -3, 10).start, 0); near(m.trim(p('a'), 'end', 99, 12).end, 12); near(m.trim(p('a'), 'start', 11, 12).start, 9.9);
  assert.deepEqual(m.reorder(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  const song = { id: 's', src: 'm', at: 2, start: 1, end: 4, volume: 0.5, fadeIn: 1, fadeOut: 2, loop: true }, sounds = m.trackSounds(film([p('a')], { tracks: [song] }));
  assert.deepEqual(sounds.map(x => [x.at, x.end, x.from]), [[2, 5, 1], [5, 8, 1], [8, 10, 1]]); near(sounds[0].gain(2.5), 0.25); near(sounds[2].gain(9), 0.25);
  s = m.pieceSounds(m.lay([p('a'), p('b', { join: 'fade', joinFor: 1 }), p('c', { mute: true })])); assert.equal(s.length, 2); near(s[0].gain(9.5), 0.5); near(s[1].gain(9.5), 0.5);
  assert.ok(m.asItIs(film([p('a'), p('b', { start: 3 })]), { w: 1920, h: 1080 })); assert.ok(!m.asItIs(film([p('a')]), { w: 1080, h: 1920 })); assert.ok(!m.asItIs(film([p('a', { speed: 2 })]), { w: 1920, h: 1080 }));
  assert.equal(m.nearest(1080, 1920), '9:16'); assert.deepEqual(m.sheetOf('4:5', 1080), { width: 1080, height: 1350 }); assert.equal(m.revive({ name: 'x' }), null); assert.equal(m.revive({ name: 'x', ratio: '1:1', pieces: [{ id: 'a' }, p('b')], titles: [], tracks: [] }).pieces.length, 1);
});
await test('klipy', async () => {
  const m = await load('src/tools/klipy/services/kickService.ts'), a = await load('src/tools/klipy/services/adapt.ts');
  assert.equal(m.categorySlug('Grand Theft Auto V'), 'grand-theft-auto-v');
  assert.equal(m.categorySlug('Pokémon & Friends'), 'pokemon-friends');
  const category = a.toCategory({id:'42',slug:'just-chatting',name:'Just Chatting',thumbnail:'https://example.com/a.png',viewers:123});
  assert.equal(category.id, 'just-chatting');
});

await test('portada', async () => {
  const m = await load('src/hub/match.ts'), { APPS, GROUPS } = await load('src/hub/apps.ts');
  const slugs = Object.values(GROUPS).flat(); assert.equal(new Set(slugs).size, slugs.length); assert.deepEqual([...slugs].sort(), Object.keys(APPS).sort());
  for (const lang of ['en', 'es', 'fr', 'de', 'pt', 'ru', 'hi', 'ja', 'zh']) {
    const hub = (await load(`src/locales/${lang}/hub.ts`)).default; assert.deepEqual(Object.keys(hub.tasks).sort(), Object.keys(APPS).sort(), lang);
    const find = m.indexOf(Object.values(APPS).map(a => ({ slug: a.slug, name: a.name, task: hub.tasks[a.slug], words: '' })));
    for (const a of Object.values(APPS)) { assert.equal(find(hub.tasks[a.slug])[0], a.slug, `${lang}: ${hub.tasks[a.slug]}`); assert.equal(find(a.name)[0], a.slug, a.name); }
  }
  const es = (await load('src/locales/es/hub.ts')).default, find = m.indexOf(Object.values(APPS).map(a => ({ slug: a.slug, name: a.name, task: es.tasks[a.slug], words: '' })));
  assert.equal(find('contrasena')[0], 'entropy-bolt'); assert.equal(find('unir pdfs')[0], 'pdf-flow'); assert.equal(find('compresor de imagenes')[0], 'compresssnap'); assert.deepEqual(find('zzzz'), []); assert.deepEqual(find('  '), []);
  const first = s => { const r = m.matchText(s)[0]; return r ? `${r.slug}${r.query ? `?${r.query}` : ''}` : ''; };
  assert.equal(first('https://clips.twitch.tv/BraveOne-abc_1'), 'twitchbolt?clip=BraveOne-abc_1'); assert.equal(first('twitch.tv/ibai/clip/Hey-1'), 'twitchbolt?clip=Hey-1');
  assert.equal(first('https://www.twitch.tv/videos/2301'), 'clip-flow?v=2301'); assert.equal(first('twitch.tv/ibai'), 'twitchbolt?c=ibai'); assert.equal(first('https://kick.com/x/clips/clip_01'), 'kickbolt?url=https%3A%2F%2Fkick.com%2Fx%2Fclips%2Fclip_01');
  assert.equal(first('https://vm.tiktok.com/ZM1/'), 'socialbolt?url=https%3A%2F%2Fvm.tiktok.com%2FZM1%2F'); assert.equal(first('https://example.com/a?utm_source=x'), 'url-bolt'); assert.equal(m.matchText('example.com')[2].query, 'd=example.com');
  assert.equal(first('#ff8800'), 'hex-to-rgb'); assert.equal(first('0190f1b2-7c3e-7abc-8def-0123456789ab'), 'uuid-generator'); assert.equal(first('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc'), 'jwt-bolt');
  assert.equal(first('1700000000'), 'epoch-flow?t=1700000000'); assert.equal(first('*/5 * * * *'), 'cron-flow?e=*%2F5+*+*+*+*'); assert.equal(first('... --- ...'), 'morse-flow?m=...+---+...'); assert.equal(first('{"a":1}'), 'json-flow');
  assert.equal(first('<p>hola</p>'), 'html-sanitizer'); assert.equal(first('<nota><a/></nota>'), 'xml-json'); assert.equal(first('select * from t where a=1'), 'sql-flow'); assert.equal(first('10 kg en libras'), 'unitflow');
  for (const s of ['pdf', 'quitar fondo', 'foto.jpg', 'informe.pdf', '2024', 'a@b.com', 'c++', 'select a tool']) assert.equal(first(s), '', s);
  const f = (...n) => m.matchFiles(n.map(name => ({ name, type: '' })));
  assert.equal(f('a.JPG')[0], 'compresssnap'); assert.equal(f('a.pdf')[0], 'pdf-flow'); assert.equal(f('a.srt')[0], 'subtitles-bolt'); assert.equal(f('raro.xyz')[0], 'zip-flow'); assert.equal(m.matchFiles([{ name: 'image', type: 'image/png' }])[0], 'compresssnap');
  assert.ok(!f('a.jpg', 'b.png').includes('colorsnap')); assert.deepEqual(f('a.mp4', 'b.srt'), ['subtitles-bolt', 'zip-flow']); assert.deepEqual(f(), []); assert.ok(f('a.jpg', 'b.pdf').includes('pdf-flow'));
  for (const kind of ['a.jpg', 'a.gif', 'a.svg', 'a.mp4', 'a.mp3', 'a.pdf', 'a.srt', 'a.zip', 'a.json', 'a.xml', 'a.html', 'a.css', 'a.csv', 'a.xlsx', 'a.txt', 'a.docx', 'a.py', 'a']) for (const s of f(kind)) assert.ok(APPS[s], s);
});

console.log(JSON.stringify(results));
if (results.some(r => !r.passed)) process.exitCode = 1;
