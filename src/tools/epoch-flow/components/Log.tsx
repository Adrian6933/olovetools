import React, { useMemo, useState } from 'react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, Pane, Segmented, TextPane, downloadBlob, useDebounced } from '../../../components/ui';
import { ZoneSelect } from '../../../lib/ZoneSelect';
import { rewrite, type Way } from '../lib/text';

const SAMPLE = '{"level":"info","ts":1767225600,"msg":"server started"}\n1767225723.482 GET /api/users 200\n1767229999123 worker finished in 84 ms\n1767301200 ERROR timeout after 30 s';
export function Log({ lang, t, zone, setZone, now }: ToolProps & { zone: string; setZone: (z: string) => void; now: number }) {
  const [text, setText] = useState(''), [way, setWay] = useState<Way>('read'), late = useDebounced(text, 120), r = useMemo(() => rewrite(late, way, zone, now), [late, way, zone]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Segmented label={t.way} value={way} onChange={setWay} options={(['read', 'beside', 'stamp'] as const).map(value => ({ value, label: t[`way_${value}`] }))} /><ZoneSelect lang={lang} value={zone} onChange={setZone} label={t.zone} mine={t.mine} className="ms-auto max-w-52" /></div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4"><TextPane ui={t.ui as unknown as Record<string, string>} title={t.yourText} value={text} onChange={setText} placeholder={t.logHint} actions={!text && <Button size="sm" variant="secondary" onClick={() => setText(SAMPLE)}>{t.ui.tryExample}</Button>} /><Pane title={t.result} meta={r.count ? t.changed.replace('{n}', r.count.toLocaleString(lang)) : undefined} actions={<><CopyButton size="sm" variant="secondary" text={r.text} label={t.ui.copy} /><Button size="sm" variant="secondary" disabled={!r.text} onClick={() => downloadBlob(new Blob([r.text]), 'log.txt')}>{t.ui.download}</Button></>}><pre className="min-h-72 max-h-[36rem] overflow-auto p-4 font-mono text-[14px] leading-relaxed whitespace-pre-wrap break-words">{r.text || <span className="text-ui-subtle">{t.resultHint}</span>}</pre></Pane></div>
      {text && !r.count && late === text && <p className="text-ui-muted">{t.noneFound}</p>}
    </div>
  );
}
