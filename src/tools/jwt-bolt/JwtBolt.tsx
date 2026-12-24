import React, { useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { useTextIntake } from '../../lib/useHandoff';
import { Create, type Draft } from './components/Create';
import { Read } from './components/Read';
import { signToken } from './lib/crypto';
import { SECRET } from './lib/words';
import type { Algorithm } from './types';

const start = (): string => { const n = Math.floor(Date.now() / 1000); return JSON.stringify({ sub: '1234567890', name: 'Ada Lovelace', role: 'admin', iat: n, exp: n + 86400 }, null, 2); };
export default function JwtBolt({ lang, t }: ToolProps) {
  const [mode, setMode] = useHashMode(['read', 'create'] as const, 'read'), [text, setText] = useState(''), [secret, setSecret] = useState(''), [draft, setDraft] = useState<Draft>(() => ({ alg: 'HS256', header: '{"typ":"JWT"}', payload: '{}', key: SECRET, pub: '' }));
  const [fresh, setFresh] = useState(true); if (mode === 'create' && fresh && draft.payload === '{}') { setFresh(false); setDraft(d => ({ ...d, payload: start() })); }
  useTextIntake('jwt-bolt', setText);
  const example = async () => { const n = Math.floor(Date.now() / 1000), r = await signToken('{"typ":"JWT"}', JSON.stringify({ iss: 'https://auth.example.com', sub: 'user_42', aud: 'api', name: 'Ada Lovelace', role: 'admin', iat: n - 5400, exp: n + 9000 }), 'HS256', { kind: 'secret-utf8', text: 'k8vQ-3nT_example_only_9sLw2XbZ' }); setText(`Authorization: Bearer ${r.token}`); setSecret('k8vQ-3nT_example_only_9sLw2XbZ'); };
  return (
    <>
      <Toaster closeLabel={t.ui.close} />
      {mode === 'read' ? <Read text={text} setText={setText} secret={secret} setSecret={setSecret} onExample={() => void example()} lang={lang} t={t} onEdit={(header, payload) => { let alg: Algorithm = 'HS256'; try { const a = JSON.parse(header).alg; if (typeof a === 'string' && a.startsWith('HS')) alg = a as Algorithm; payload = JSON.stringify(JSON.parse(payload), null, 2); } catch { /* keep the text as it came */ } setFresh(false); setDraft({ alg, header, payload, key: secret && !secret.includes('PUBLIC KEY') ? secret : SECRET, pub: '' }); setMode('create'); scrollTo({ top: 0 }); }} />
        : <Create draft={draft} set={d => setDraft(o => ({ ...o, ...d }))} t={t} onRead={(token, key) => { setText(token); setSecret(key); setMode('read'); scrollTo({ top: 0 }); }} />}
    </>
  );
}
