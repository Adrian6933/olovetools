import { DEFAULT_TO_JSON, DEFAULT_TO_XML, type ParseIssue, type ToJsonOptions, type ToXmlOptions } from '../types';
import { formatJson, formatXml, jsonToXml, xmlToJson } from './convert';

export type Lang = 'xml' | 'json';
export interface Choices { attrs: '@' | '@_' | ''; numbers: boolean; lists: boolean; bare: boolean; notes: boolean; root: string; item: string; declaration: boolean; minify: boolean }
export const CHOICES: Choices = { attrs: '@', numbers: false, lists: false, bare: false, notes: false, root: 'root', item: 'item', declaration: true, minify: false };
export interface Answer { from: Lang; text: string; issues: ParseIssue[]; ok: boolean }
/** The language of a text: an angle bracket first means XML, anything else is read as JSON. */
export const speak = (text: string): Lang => (/^\ufeff?\s*</.test(text) ? 'xml' : 'json');
export function translate(text: string, to: 'other' | 'same', c: Choices): Answer {
  const from = speak(text);
  if (to === 'same') { const checked = from === 'xml' ? xmlToJson(text, DEFAULT_TO_JSON, false) : jsonToXml(text, DEFAULT_TO_XML, false), f = checked.ok ? (from === 'xml' ? formatXml : formatJson)(text, 2, c.minify) : { text: '' }; return { from, text: f.text, issues: checked.issues, ok: checked.ok }; }
  if (from === 'xml') { const o: ToJsonOptions = { ...DEFAULT_TO_JSON, attrPrefix: c.attrs, coerce: c.numbers, arrays: c.lists ? 'always' : 'smart', namespaces: c.bare ? 'strip' : 'keep', keepComments: c.notes, minify: c.minify }, r = xmlToJson(text, o, false); return { from, text: r.output, issues: r.issues, ok: r.ok }; }
  const o: ToXmlOptions = { ...DEFAULT_TO_XML, attrPrefix: c.attrs || '@', rootName: c.root.trim() || 'root', itemName: c.item.trim() || 'item', declaration: c.declaration, minify: c.minify }, r = jsonToXml(text, o, false); return { from, text: r.output, issues: r.issues, ok: r.ok };
}
/** File text in its own encoding: XML often says UTF-16 or ISO-8859-1 on its first line. */
export async function readText(f: Blob): Promise<string> {
  const b = new Uint8Array(await f.arrayBuffer()), head = new TextDecoder('latin1').decode(b.subarray(0, 200)), mark = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : head.match(/encoding\s*=\s*["']([\w-]+)["']/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(mark).decode(b); } catch { return new TextDecoder().decode(b); }
}
