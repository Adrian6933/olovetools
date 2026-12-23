import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, Eye, EyeOff } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Field, Segmented, Slider, TextInput, cx, usePersisted } from '../../../components/ui';
import type { PasswordJob } from '../lib/password.worker';

type Answer = { id: number; ms: number; value?: string; ok?: boolean; error?: true };
function useVault() {
  const worker = useRef<Worker | null>(null), wait = useRef(new Map<number, (a: Answer) => void>()), n = useRef(0);
  useEffect(() => () => worker.current?.terminate(), []);
  return useCallback((job: { kind: 'make'; method: 'bcrypt' | 'argon2id'; password: string; cost: number } | { kind: 'check'; password: string; hash: string }) => new Promise<Answer>(done => { if (!worker.current) { worker.current = new Worker(new URL('../lib/password.worker.ts', import.meta.url), { type: 'module' }); worker.current.onmessage = ({ data }: MessageEvent<Answer>) => { wait.current.get(data.id)?.(data); wait.current.delete(data.id); }; } const id = ++n.current; wait.current.set(id, done); worker.current.postMessage({ ...job, id } satisfies PasswordJob); }), []);
}
export function Passwords({ lang, t }: ToolProps) {
  const ui = t.ui, run = useVault(), [password, setPassword] = useState(''), [seen, setSeen] = useState(true), [method, setMethod] = usePersisted<'bcrypt' | 'argon2id'>('hash:method', 'bcrypt', v => v === 'bcrypt' || v === 'argon2id'), [cost, setCost] = useState(11), [passes, setPasses] = useState(2), [made, setMade] = useState<Answer | null>(null), [busy, setBusy] = useState(false), [hash, setHash] = useState(''), [guess, setGuess] = useState(''), [verdict, setVerdict] = useState<Answer | null>(null);
  const make = async () => { setBusy(true); setMade(await run({ kind: 'make', method, password, cost: method === 'bcrypt' ? cost : passes })); setBusy(false); };
  useEffect(() => { setVerdict(null); if (!hash.trim() || !guess) return; let live = true; const id = setTimeout(() => void run({ kind: 'check', password: guess, hash }).then(a => { if (live) setVerdict(a); }), 250); return () => { live = false; clearTimeout(id); }; }, [hash, guess, run]);
  return (
    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8 space-y-6"><div><h2 className="text-2xl font-semibold tracking-tight">{t.makeTitle}</h2><p className="text-ui-muted mt-1">{t.makeText}</p></div>
        <Field label={t.password}><span className="relative block"><TextInput type={seen ? 'text' : 'password'} autoComplete="off" value={password} onChange={e => { setPassword(e.target.value); setMade(null); }} onKeyDown={e => { if (e.key === 'Enter' && password) void make(); }} className="w-full pe-12 font-mono" /><Button size="icon-sm" variant="ghost" className="absolute! end-1.5 top-1/2 -translate-y-1/2" aria-label={seen ? t.hide : t.show} title={seen ? t.hide : t.show} icon={seen ? <EyeOff /> : <Eye />} onClick={() => setSeen(!seen)} /></span></Field>
        <Segmented fill label={t.method} value={method} onChange={m => { setMethod(m); setMade(null); }} options={[{ value: 'bcrypt', label: 'bcrypt' }, { value: 'argon2id', label: 'Argon2id' }]} />
        <label className="block"><span className="flex justify-between text-[15px] mb-2"><span>{t.effort}</span><span className="tabular-nums text-ui-muted">{method === 'bcrypt' ? cost : passes}</span></span>{method === 'bcrypt' ? <Slider label={t.effort} value={cost} min={8} max={15} onChange={setCost} /> : <Slider label={t.effort} value={passes} min={1} max={8} onChange={setPasses} />}<span className="block text-[13px] text-ui-muted mt-2">{t.effortHint}</span></label>
        <Button fill variant="primary" disabled={!password || busy} onClick={() => void make()}>{busy ? ui.working : t.makeHash}</Button>
        {made?.value && <div className="rounded-ui-lg bg-ui-fill p-4"><code dir="ltr" className="block text-sm break-all leading-relaxed">{made.value}</code><div className="flex items-center justify-between gap-3 mt-3"><span className="text-[13px] text-ui-muted">{t.took.replace('{n}', Math.round(made.ms).toLocaleString(lang))}</span><CopyButton size="sm" text={made.value} label={ui.copy} /></div></div>}
      </section>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-8 space-y-6"><div><h2 className="text-2xl font-semibold tracking-tight">{t.tryTitle}</h2><p className="text-ui-muted mt-1">{t.tryText}</p></div>
        <Field label={t.savedHash}><TextInput value={hash} onChange={e => setHash(e.target.value)} placeholder="$2b$11$…" className="w-full font-mono" /></Field><Field label={t.password}><TextInput value={guess} autoComplete="off" onChange={e => setGuess(e.target.value)} className="w-full font-mono" /></Field>
        {hash && guess && <p role="status" className={cx('flex items-center gap-2.5 text-lg font-medium', !verdict ? 'text-ui-muted' : verdict.ok ? 'text-ui-success' : 'text-ui-danger')}>{verdict && (verdict.ok ? <CircleCheck className="w-6 h-6" /> : <CircleX className="w-6 h-6" />)}{!verdict ? ui.working : verdict.error ? t.badHash : verdict.ok ? t.isRight : t.isWrong}</p>}
      </section>
    </div>
  );
}
