import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Mic, Square } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, CopyButton, toast, useFilePicker } from '../../../components/ui';
import { getContext } from '../lib/audio';
import { listen, type ListenResult } from '../lib/listen';
import { scriptFor } from '../lib/scripts';
import { decode } from '../lib/translate';

const MAX = 90;
export function Listen({ lang, t }: ToolProps) {
  const [on, setOn] = useState(false), [res, setRes] = useState<ListenResult | null>(null), [busy, setBusy] = useState(false), [secs, setSecs] = useState(0), end = useRef<(() => void) | null>(null), pick = useFilePicker('audio/*,video/*,.wav,.mp3,.m4a,.ogg', false);
  useEffect(() => () => end.current?.(), []);
  const open = async (files: File[]) => { const f = files[0]; if (!f) return; end.current?.(); setBusy(true); try { const ctx = await getContext(); if (!ctx) throw new Error(); setRes(await listen(await ctx.decodeAudioData(await f.arrayBuffer()))); } catch { toast(t.ui.fileBad, 'error'); } finally { setBusy(false); } };
  const start = async () => {
    let stream: MediaStream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { toast(t.noMic, 'error'); return; }
    const ctx = await getContext(); if (!ctx) { stream.getTracks().forEach(x => x.stop()); return; }
    const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), parts: Float32Array[] = []; let n = 0, looking = false; setRes(null); setSecs(0); setOn(true);
    node.onaudioprocess = e => { const d = new Float32Array(e.inputBuffer.getChannelData(0)); parts.push(d); n += d.length; if (n > MAX * ctx.sampleRate) end.current?.(); }; src.connect(node); node.connect(ctx.destination);
    const look = async () => { setSecs(Math.floor(n / ctx.sampleRate)); if (looking || n < ctx.sampleRate) return; looking = true; const b = ctx.createBuffer(1, n, ctx.sampleRate); let at = 0; for (const x of [...parts]) { if (at + x.length > n) break; b.copyToChannel(x as Float32Array<ArrayBuffer>, 0, at); at += x.length; } const r = await listen(b); if (r.ok || !parts.length) setRes(r); looking = false; }, timer = window.setInterval(() => void look(), 1200);
    end.current = () => { end.current = null; clearInterval(timer); node.disconnect(); src.disconnect(); stream.getTracks().forEach(x => x.stop()); setOn(false); void look(); };
  };
  const text = res ? (scriptFor(lang) === 'latin' ? res.text : decode(res.morse, scriptFor(lang)).output) : '', wave = res?.envelope ?? [], top = Math.max(...wave, 1e-9);
  return (
    <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void open([...e.dataTransfer.files]); }}>
      <section className="rounded-ui-xl bg-ui-surface shadow-ui-card p-6 sm:p-10 text-center space-y-6">
        {!res && <p className="text-[clamp(1.4rem,3.5vw,2rem)] leading-snug font-medium text-balance max-w-xl mx-auto">{on ? t.listening : t.listenIntro}</p>}
        {wave.length > 1 && <svg viewBox={`0 0 ${wave.length} 40`} preserveAspectRatio="none" className="w-full h-20 fill-acc" aria-hidden="true">{wave.map((v, i) => <rect key={i} x={i} y={40 - (v / top) * 40} width="1.05" height={(v / top) * 40} />)}</svg>}
        {res?.ok ? <div role="status" className="space-y-4"><p className="text-[clamp(1.8rem,5vw,3rem)] leading-tight font-semibold break-words">{text}</p><p className="font-mono text-ui-muted break-words" dir="ltr">{res.morse}</p><p className="text-[15px] text-ui-muted">{t.heard.replace('{w}', String(Math.round(res.wpm))).replace('{h}', String(Math.round(res.frequency)))}</p><CopyButton variant="secondary" text={text} label={t.ui.copy} /></div> : res && <p role="status" className="text-ui-muted">{t.nothing}</p>}
        <div className="flex flex-wrap justify-center gap-2">{on ? <Button variant="danger" icon={<Square />} onClick={() => end.current?.()}>{t.stop} ({secs} s)</Button> : <Button variant="primary" icon={<Mic />} onClick={() => void start()}>{t.useMic}</Button>}<Button variant="secondary" disabled={busy || on} icon={<FolderOpen />} onClick={async () => void open(await pick())}>{t.openSound}</Button></div>
        <p className="text-[15px] text-ui-muted">{t.listenNote}</p>
      </section>
    </div>
  );
}
