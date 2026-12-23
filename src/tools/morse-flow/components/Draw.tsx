import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, ColorInput, Field, Row, Segmented, Switch, TextInput, downloadBlob, toast } from '../../../components/ui';
import { draw, type Look } from '../lib/draw';
import { encode } from '../lib/translate';

export function Draw({ t }: ToolProps) {
  const [text, setText] = useState(t.drawExample as string), [look, setLook] = useState<Omit<Look, 'caption' | 'back'>>({ shape: 'line', down: false, perWord: true, color: '#111111' }), [caption, setCaption] = useState(false), [clear, setClear] = useState(true), code = useMemo(() => encode(text).output, [text]), pic = useMemo(() => draw(code, { ...look, back: clear ? null : '#ffffff', caption: caption ? text.trim() : '' }), [code, look, caption, clear, text]), put = (v: Partial<typeof look>) => setLook({ ...look, ...v });
  const png = async () => { const k = Math.min(24, 6000 / Math.max(pic.width, pic.height)), c = document.createElement('canvas'), img = new Image(); c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k); img.src = `data:image/svg+xml,${encodeURIComponent(pic.svg.replace('<svg ', `<svg width="${c.width}" height="${c.height}" `))}`; try { await img.decode(); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b && downloadBlob(b, 'morse.png')); } catch { toast(t.ui.failed, 'error'); } };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
      <section className="rounded-ui-xl bg-white shadow-ui-card min-h-72 lg:min-h-[30rem] grid place-items-center p-6"><img src={`data:image/svg+xml,${encodeURIComponent(pic.svg)}`} alt={code} className={look.down ? 'h-[26rem] max-w-full object-contain' : 'w-full max-h-[26rem] object-contain'} /></section>
      <div className="space-y-4"><section className="rounded-ui-xl bg-ui-surface shadow-ui-card divide-y divide-ui-border overflow-hidden"><div className="p-4"><Field label={t.words}><TextInput value={text} maxLength={120} onChange={e => setText(e.target.value)} /></Field></div><Row stack label={t.shape}><Segmented fill label={t.shape} value={look.shape} onChange={shape => put({ shape })} options={[{ value: 'line', label: t.shapeLine }, { value: 'beads', label: t.shapeBeads }, { value: 'block', label: t.shapeBlock }]} /></Row><Row label={t.vertical}><Switch label={t.vertical} checked={look.down} onChange={down => put({ down })} /></Row><Row label={t.perWord}><Switch label={t.perWord} checked={look.perWord} onChange={perWord => put({ perWord })} /></Row><Row label={t.caption}><Switch label={t.caption} checked={caption} onChange={setCaption} /></Row><Row label={t.clear}><Switch label={t.clear} checked={clear} onChange={setClear} /></Row><Row label={t.ui.color}><ColorInput label={t.ui.color} value={look.color} onChange={color => put({ color })} /></Row></section>
        <div className="grid grid-cols-2 gap-2"><Button variant="primary" icon={<Download />} disabled={!code} onClick={() => void png()}>PNG</Button><Button variant="secondary" icon={<Download />} disabled={!code} onClick={() => downloadBlob(new Blob([pic.svg], { type: 'image/svg+xml' }), 'morse.svg')}>SVG</Button></div><p className="text-[13px] text-ui-muted">{t.drawNote}</p></div>
    </div>
  );
}
