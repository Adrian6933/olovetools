import React, { useEffect, useState } from 'react';
import { Dices, Eye } from 'lucide-react';
import { Button, Chip, Code, CopyButton, Editor, Group, Pane, Row, Select, TextArea, cx, toast, useDebounced } from '../../../components/ui';
import { generateKeyPair, randomSecret, signToken, type SignOutcome } from '../lib/crypto';
import { readKey, snippet, type Snippet } from '../lib/words';
import type { Algorithm } from '../types';

export interface Draft { alg: Algorithm; header: string; payload: string; key: string; pub: string }
const ALGS: Algorithm[] = ['HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'ES512', 'EdDSA'], LIFE: Array<[string, number]> = [['hour', 3600], ['day', 86400], ['week', 604800], ['month', 2592000]], CODE: Array<[Snippet, string]> = [['node', 'Node.js'], ['python', 'Python'], ['php', 'PHP'], ['go', 'Go'], ['java', 'Java']];
const parse = (s: string): Record<string, unknown> | null => { try { const v = JSON.parse(s); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
export function Create({ draft, set, onRead, t }: { draft: Draft; set: (d: Partial<Draft>) => void; onRead: (token: string, key: string) => void; t: any }) {
  const [out, setOut] = useState<SignOutcome | null>(null), [as, setAs] = useState<Snippet>('node'), shared = draft.alg.startsWith('HS'), body = parse(draft.payload), live = useDebounced(draft, 120);
  useEffect(() => { let on = true; if (!live.key.trim()) return setOut(null); void signToken(JSON.stringify({ ...(parse(live.header) ?? {}), alg: live.alg }), live.payload, live.alg, readKey(live.key, false)).then(r => on && setOut(r)); return () => { on = false; }; }, [live]);
  const make = async (alg: Algorithm) => { if (alg.startsWith('HS')) return set({ alg, key: randomSecret(alg === 'HS256' ? 32 : alg === 'HS384' ? 48 : 64), pub: '' }); try { const k = await generateKeyPair(alg); if (k) set({ alg, key: k.privatePem, pub: k.publicPem }); else set({ alg, key: '', pub: '' }); } catch { set({ alg, key: '', pub: '' }); toast.error(t['reason_alg-unsupported']); } };
  const put = (more: Record<string, unknown>) => { const now = { ...(body ?? {}), ...more }; for (const k of Object.keys(now)) if (now[k] === undefined) delete now[k]; set({ payload: JSON.stringify(now, null, 2) }); };
  const left = body && typeof body.exp === 'number' && typeof body.iat === 'number' ? body.exp - body.iat : null, sec = () => Math.floor(Date.now() / 1000);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="space-y-5">
        <Pane title={t.says} footer={!body && <span className="text-ui-danger">{t['issue_not-json']}</span>}><div className="h-64"><Editor value={draft.payload} onChange={payload => set({ payload })} lang="json" label={t.says} /></div></Pane>
        <Group title={t.lasts}><div className="p-3 flex flex-wrap gap-1.5">{LIFE.map(([k, s]) => <Chip key={k} active={left === s} onClick={() => put({ iat: sec(), exp: sec() + s })}>{t[`life_${k}`]}</Chip>)}<Chip active={!!body && !('exp' in body)} onClick={() => put({ exp: undefined })}>{t.life_never}</Chip></div></Group>
        <Group title={t.signature}><Row label={t.alg} hint={shared ? t.sharedKey : t.publicKey}><Select label={t.alg} value={draft.alg} onChange={v => void make(v)} options={ALGS.map(value => ({ value, label: value }))} /></Row>
          <div className="p-3 space-y-3"><TextArea code rows={shared ? 2 : 6} aria-label={shared ? t.secret : t.privateOne} placeholder={shared ? t.secret : '-----BEGIN PRIVATE KEY-----'} value={draft.key} onChange={e => set({ key: e.target.value, pub: '' })} className="rounded-2xl bg-ui-fill! break-all" /><div className="flex flex-wrap gap-2"><Button size="sm" icon={<Dices />} onClick={() => void make(draft.alg)}>{t.newKey}</Button>{draft.key && <CopyButton size="sm" variant="secondary" text={draft.key} label={shared ? t.copySecret : t.copyPrivate} />}{draft.pub && <CopyButton size="sm" variant="secondary" text={draft.pub} label={t.copyPublic} />}</div></div></Group>
      </div>
      <div className="space-y-5 lg:sticky lg:top-24">
        <Pane title={t.token} actions={out?.token && <><Button size="sm" variant="ghost" icon={<Eye />} onClick={() => onRead(out.token!, draft.pub || draft.key)}>{t.readIt}</Button><CopyButton size="sm" text={out.token} label={t.ui.copy} /></>}><p dir="ltr" className={cx('p-5 min-h-32 font-mono text-sm leading-relaxed break-all', !out?.token && 'text-ui-muted font-sans')} role="status">{out?.token ? out.token.split('.').map((p, i) => <span key={i} className={['text-[var(--tok-tag)]', 'text-[var(--tok-kw)]', 'text-[var(--tok-key)]'][i]}>{i ? '.' : ''}{p}</span>) : out?.error ? t[`signError_${out.error}`] ?? t['reason_bad-key'] : t.addKey}</p></Pane>
        <Pane title={<div className="flex gap-1.5">{CODE.map(([id, label]) => <Chip key={id} active={as === id} onClick={() => setAs(id)}>{label}</Chip>)}</div>} actions={<CopyButton size="icon-sm" variant="ghost" text={snippet(as, draft.alg)} />} footer={t.codeHint}><div className="p-5"><Code lang={as === 'python' ? 'python' : as === 'php' ? 'php' : 'javascript'} code={snippet(as, draft.alg)} /></div></Pane>
      </div>
    </div>
  );
}
