import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button, DropZone, Segmented, toast, useFilePicker } from '../../../components/ui';
import { extractPalette, formatHex, formatRgb, type Rgb } from '../lib/color';

/** Photo as a colour source: hover shows a loupe, click takes the pixel, the palette is extracted on its own. */
export function ImagePick({ file, onFile, onPick, onPalette, t }: { file: File | null; onFile: (f: File) => void; onPick: (c: Rgb) => void; onPalette: (c: Rgb[]) => void; t: Record<string, any> }) {
  const ui = t.ui;
  const canvas = useRef<HTMLCanvasElement>(null), loupe = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState('6');
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [found, setFound] = useState<Rgb[]>([]);
  const [hover, setHover] = useState<{ x: number; y: number; px: number; py: number; rgb: Rgb } | null>(null);
  const pick = useFilePicker('image/*');

  useEffect(() => {
    if (!file) return;
    let live = true;
    createImageBitmap(file, { imageOrientation: 'from-image' }).then(b => { if (live) setBmp(b); }).catch(() => toast.error(t.image_error));
    return () => { live = false; };
  }, [file, t]);
  useEffect(() => { if (bmp) setFound(extractPalette(bmp, Number(n))); }, [bmp, n]);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !bmp) return;
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d', { willReadFrequently: true })!.drawImage(bmp, 0, 0, c.width, c.height);
  }, [bmp]);

  const read = (e: React.PointerEvent) => {
    const c = canvas.current!, r = c.getBoundingClientRect();
    const px = Math.min(c.width - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * c.width))), py = Math.min(c.height - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * c.height)));
    const [red, g, b, a] = c.getContext('2d')!.getImageData(px, py, 1, 1).data;
    return { x: e.clientX - r.left, y: e.clientY - r.top, px, py, rgb: { r: red, g, b, a: a / 255 } };
  };
  useEffect(() => {
    const l = loupe.current?.getContext('2d');
    if (!l || !hover) return;
    l.imageSmoothingEnabled = false;
    l.clearRect(0, 0, 110, 110);
    l.drawImage(canvas.current!, hover.px - 5, hover.py - 5, 11, 11, 0, 0, 110, 110);
    l.lineWidth = 2; l.strokeStyle = '#fff'; l.strokeRect(49, 49, 12, 12); l.lineWidth = 1; l.strokeStyle = '#000'; l.strokeRect(47.5, 47.5, 15, 15);
  }, [hover]);

  if (!bmp) return <DropZone accept="image/*" onFiles={fs => onFile(fs[0])} icon={<ImagePlus />} title={t.image_title} hint={t.dropImageHint} buttonLabel={ui.chooseFiles} dropLabel={ui.dropNow} className="min-h-72" />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] items-start">
      <div className="relative rounded-ui-xl bg-ui-surface shadow-ui-card p-3 grid place-items-center">
        <div className="relative max-w-full">
          <canvas ref={canvas} className="block max-w-full max-h-[62vh] rounded-ui-sm cursor-crosshair touch-none" onPointerMove={e => setHover(read(e))} onPointerDown={e => setHover(read(e))} onPointerLeave={() => setHover(null)} onPointerUp={e => onPick(read(e).rgb)} />
          {hover && (
            <div className="absolute z-10 pointer-events-none flex flex-col items-center gap-1.5 -translate-x-1/2 -translate-y-[calc(100%+1.25rem)]" style={{ left: hover.x, top: hover.y }}>
              <canvas ref={loupe} width={110} height={110} className="rounded-full shadow-ui-pop ring-4" style={{ '--tw-ring-color': formatRgb(hover.rgb) } as React.CSSProperties} />
              <span className="rounded-full bg-ui-raised shadow-ui-pop px-2.5 py-1 font-mono text-xs">{formatHex(hover.rgb)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="space-y-4">
        <p className="text-[15px] text-ui-muted">{t.image_hint_short}</p>
        <Segmented fill label={t.image_count.replace('{n}', '')} value={n} onChange={setN} options={['4', '6', '8'].map(v => ({ value: v, label: v }))} />
        <div className="grid grid-cols-2 gap-2">{found.map((c, i) => <button key={i} type="button" onClick={() => onPick(c)} className="ui-focus h-16 rounded-ui-sm cursor-pointer grid place-items-end p-2 font-mono text-xs shadow-[inset_0_0_0_1px_rgba(128,128,128,.25)]" style={{ background: formatRgb(c), color: c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 140 ? '#000' : '#fff' }}>{formatHex(c)}</button>)}</div>
        <Button fill variant="primary" onClick={() => onPalette(found)}>{t.usePalette}</Button>
        <Button fill onClick={async () => { const f = (await pick())[0]; if (f) onFile(f); }}>{t.otherImage}</Button>
      </div>
    </div>
  );
}
