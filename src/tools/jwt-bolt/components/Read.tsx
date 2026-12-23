import React, { useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, ClipboardPaste, Clock, KeyRound, PenLine, X } from 'lucide-react';
import { Button, Code, CopyButton, Editor, Pane, Switch, TextArea, cx, toast, useDebounced } from '../../../components/ui';
import { claimsOf, decodeToken, headerOf } from '../lib/decode';
import { verifySignature } from '../lib/crypto';
import { DEFAULTS, ago, findToken, readKey, tell } from '../lib/words';
import type { VerifyResult } from '../types';

const TINT = ['text-[var(--tok-tag)]', 'text-[var(--tok-kw)]', 'text-[var(--tok-key)]'], KNOWN = ['iss', 'sub', 'aud', 'exp', 'nbf', 'iat', 'jti', 'name', 'email', 'role', 'roles', 'scope'];
const clean = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), paint = (v: string) => { const at = v.search(/eyJ/), lead = at > 0 ? v.slice(0, at) : '', rest = at > 0 ? v.slice(at) : v; return `<span class="text-ui-subtle">${clean(lead)}</span>${rest.split('.').map((p, i) => `<span class="${TINT[Math.min(i, 2)]}">${clean(p)}</span>`).join('<span class="text-ui-subtle">.</span>')}`; };
export function Read({ text, setText, secret, setSecret, onExample, onEdit, lang, t }: { text: string; setText: (v: string) => void; secret: string; setSecret: (v: string) => void; onExample: () => void; onEdit: (header: string, payload: string) => void; lang: string; t: any }) {
  const ui = t.ui, [b64, setB64] = useState(false), [now, setNow] = useState(() => Date.now()), [check, setCheck] = useState<VerifyResult | null>(null), [weak, setWeak] = useState('');
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const raw = findToken(text), tok = useMemo(() => (text.trim() ? decodeToken(raw) : null), [raw, text]), bad = tok?.issues.filter(i => i.level === 'error') ?? [], warn = tok?.issues.filter(i => i.level === 'warning') ?? [], claims = useMemo(() => (tok?.payload.value ? claimsOf(tok) : {}), [tok]), header = useMemo(() => (tok?.header.value ? headerOf(tok) : {}), [tok]);
  const key = useDebounced(secret, 200), shared = !!tok?.alg?.startsWith('HS');
  useEffect(() => { setCheck(null); if (!tok?.ok || !key.trim() || !tok.alg || tok.alg === 'none') return; let live = true; void verifySignature(tok.signingInput, tok.signature, tok.alg, readKey(key, b64), header.kid as string | undefined).then(r => live && setCheck(r)); return () => { live = false; }; }, [tok, key, b64, header]);
  useEffect(() => { setWeak(''); if (!tok?.ok || !tok.alg?.startsWith('HS')) return; let live = true; void (async () => { for (const s of DEFAULTS) { const r = await verifySignature(tok.signingInput, tok.signature, tok.alg, { kind: 'secret-utf8', text: s }); if (!live) return; if (r.state === 'valid') return setWeak(s); } })(); return () => { live = false; }; }, [tok]);
  const exp = typeof claims.exp === 'number' ? claims.exp - now / 1000 : null, nbf = typeof claims.nbf === 'number' ? claims.nbf - now / 1000 : null, start = Number(claims.iat ?? claims.nbf), part = exp !== null && start && Number(claims.exp) > start ? Math.max(0, Math.min(1, (now / 1000 - start) / (Number(claims.exp) - start))) : null;
  const life = nbf !== null && nbf > 0 ? { ok: false, says: t.notYet.replace('{0}', ago(nbf, lang)) } : exp === null ? { ok: true, says: t.never } : exp > 0 ? { ok: true, says: t.expires.replace('{0}', ago(exp, lang)) } : { ok: false, says: t.expired.replace('{0}', ago(exp, lang)) };
  const paste = async () => { try { setText(await navigator.clipboard.readText()); } catch { toast.info('Ctrl + V'); } }, order = Object.keys(claims).sort((a, b) => ((KNOWN.indexOf(a) + 99) % 99) - ((KNOWN.indexOf(b) + 99) % 99));

  return (
    <div className="space-y-5">
      <Pane title={t.token} actions={text ? <Button size="icon-sm" variant="ghost" aria-label={ui.clear} title={ui.clear} icon={<X />} onClick={() => setText('')} /> : <><Button size="sm" variant="ghost" onClick={onExample}>{ui.tryExample}</Button><Button size="sm" variant="ghost" icon={<ClipboardPaste />} onClick={() => void paste()}>{ui.paste}</Button></>}><div className="min-h-32 max-h-60 overflow-auto [&_textarea]:min-h-32"><Editor value={text} onChange={setText} paint={paint} wrap label={t.token} placeholder={t.tokenHint} /></div></Pane>
      {bad.length > 0 && <div role="alert" className="rounded-ui-xl bg-ui-fill p-5 flex gap-3"><CircleAlert className="w-5 h-5 shrink-0 text-ui-danger" /><ul className="space-y-1">{bad.map((i, n) => <li key={n}>{t[`issue_${i.code}`]}{i.where !== 'token' && <span className="text-ui-muted"> ({t[`part_${i.where}`]})</span>}</li>)}</ul></div>}
      {tok?.payload.value !== undefined && tok?.payload.value !== null && !bad.some(b => b.where === 'payload') && <>
        <section className="grid md:grid-cols-[1fr_auto] items-end gap-x-8 gap-y-4 py-4"><div><p role="status" className={cx('font-display text-3xl sm:text-[2.6rem] leading-tight tracking-tight text-balance', !life.ok && 'text-ui-danger')}>{life.says}</p>{part !== null && <><div className="mt-4 h-2 rounded-full bg-ui-fill overflow-hidden max-w-xl"><div className={cx('h-full rounded-full', part < 1 ? 'bg-acc' : 'bg-ui-danger')} style={{ width: `${part * 100}%` }} /></div><p className="mt-2 max-w-xl flex justify-between text-[13px] text-ui-muted"><span>{tell('iat', start, lang)}</span><span className="text-end">{tell('exp', claims.exp, lang)}</span></p></>}</div><Button icon={<PenLine />} onClick={() => onEdit(tok.header.text, tok.payload.text)}>{t.editIt}</Button></section>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-5 items-start">
          <Pane title={t.says} actions={<CopyButton size="sm" variant="ghost" text={() => JSON.stringify(claims, null, 2)} label="JSON" />}><dl className="py-1.5">{order.map(k => <div key={k} className="grid sm:grid-cols-[11rem_minmax(0,1fr)] gap-x-4 px-5 py-2.5 border-b border-ui-border last:border-0"><dt className="text-ui-muted text-sm">{t[`claim_${k}`] ?? k}{t[`claim_${k}`] && <code className="ms-2 text-ui-subtle text-xs">{k}</code>}</dt><dd className="break-words">{tell(k, claims[k], lang)}{k === 'exp' || k === 'iat' || k === 'nbf' ? <span className="text-ui-muted text-sm ms-2">{ago(Number(claims[k]) - now / 1000, lang)}</span> : null}</dd></div>)}{!order.length && <p className="p-5 text-ui-muted">{t.nothing}</p>}</dl></Pane>
          <div className="space-y-5">
            <Pane title={t.signature} meta={tok.alg ?? undefined}><div className="p-5 space-y-4">
              {tok.alg === 'none' || !tok.alg ? <p className="flex gap-2 text-ui-danger"><CircleAlert className="w-5 h-5 shrink-0" />{t[tok.alg === 'none' ? 'issue_alg-none' : 'issue_alg-unknown']}</p> : <>
                <p className="text-sm text-ui-muted">{shared ? t.sharedKey : t.publicKey}</p>
                <TextArea code rows={shared ? 2 : 5} aria-label={shared ? t.secret : t.publicOne} placeholder={shared ? t.secret : '-----BEGIN PUBLIC KEY-----'} value={secret} onChange={e => setSecret(e.target.value)} className="rounded-2xl bg-ui-fill! break-all" />
                {shared && <label className="flex items-center gap-3 text-sm"><Switch label={t.isB64} checked={b64} onChange={setB64} />{t.isB64}</label>}
                <p role="status" className={cx('flex gap-2 font-medium', check?.state === 'valid' ? 'text-ui-success' : check ? 'text-ui-danger' : 'text-ui-muted')}>{check?.state === 'valid' ? <CircleCheck className="w-5 h-5 shrink-0" /> : check ? <CircleAlert className="w-5 h-5 shrink-0" /> : <KeyRound className="w-5 h-5 shrink-0" />}{check?.state === 'valid' ? t.isGood : check ? t[`reason_${check.reason}`] ?? t.isBad : t.addKey}</p></>}
              {weak && <p className="flex gap-2 text-sm text-ui-warning"><CircleAlert className="w-5 h-5 shrink-0" />{t.weak.replace('{0}', weak)}</p>}
              {warn.filter(w => !w.code.startsWith('alg')).map((w, i) => <p key={i} className="flex gap-2 text-sm text-ui-warning"><Clock className="w-5 h-5 shrink-0" />{t[`issue_${w.code}`]}</p>)}
            </div></Pane>
            <Pane title={t.part_header} actions={<CopyButton size="sm" variant="ghost" text={() => JSON.stringify(header, null, 2)} label="JSON" />}><div className="p-5"><Code lang="json" code={JSON.stringify(header, null, 2)} /></div></Pane>
          </div>
        </div></>}
    </div>
  );
}
