import { useState } from 'react';
import { Share } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Popover, Segmented, Switch, copyText, downloadBlob, toast } from '../../../components/ui';
import { squash } from '../../../lib/squash';
import type { Desk } from '../lib/desk';
import { grown, rows, withInside } from '../lib/geo';
import { allPictures, asUrl, picture } from '../lib/files';
import { slim, toText } from '../lib/io';
import { toCanvas, toPng, toSvg, type Shot } from '../lib/paint';

const FORMATS = ['png', 'svg', 'pdf'] as const, LONG = 12_000;

/** Everything that takes the board out of the page. */
export function SavePanel({ t, desk, night, name }: { t: ToolProps['t']; desk: Desk; night: boolean; name: string }) {
  const [format, setFormat] = useState<(typeof FORMATS)[number]>('png'), [paper, setPaper] = useState(true), [busy, setBusy] = useState(false);
  const file = (name || t.board).replace(/[<>:"/\\|?*]+/g, ' ').trim(), part = desk.selected.size > 0;
  const items = () => { if (!part) return desk.items; const ids = withInside(desk.selected, desk.items, desk.find); return desk.items.filter(i => ids.has(i.id)); };
  const shot = async (): Promise<Shot> => { await allPictures(desk.items.flatMap(i => i.file ?? [])); return { night, hand: desk.doc.hand, paper, pictures: id => picture(id, () => undefined) }; };
  const busyWith = (job: () => Promise<unknown>) => async () => { desk.write(null); setBusy(true); try { await job(); } catch { toast(t.ui.failed, 'error'); } setBusy(false); };

  const download = async () => {
    const list = items(), how = await shot();
    if (format === 'png') return downloadBlob(await toPng(list, how), `${file}.png`);
    if (format === 'svg') { const urls = new Map(await Promise.all(list.flatMap(i => i.file ?? []).map(async id => [id, await asUrl(id)] as const))); return downloadBlob(new Blob([toSvg(list, how, id => urls.get(id))], { type: 'image/svg+xml' }), `${file}.svg`); }
    const { PDFDocument } = await import('pdf-lib'), doc = await PDFDocument.create(), frames = rows(list.filter(i => i.kind === 'frame')).flat();
    // A page for each frame; without frames, all of it in one.
    for (const area of frames.length ? frames.map(f => grown(f, 0)) : [undefined]) {
      const c = toCanvas(list, { ...how, paper: true, area }), png = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('png'))))), k = Math.min(1, 1400 / Math.max(c.width / 2, c.height / 2)), page = doc.addPage([(c.width / 2) * k, (c.height / 2) * k]);
      page.drawImage(await doc.embedPng(await png.arrayBuffer()), { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    }
    downloadBlob(new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' }), `${file}.pdf`);
  };
  const copyPicture = async () => { const how = await shot(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(items(), how) })]); toast(t.ui.copied); };
  const link = async () => {
    const code = await squash(slim(desk.doc, false));
    if (code.length > LONG) return toast(t.linkLong, 'error');
    await copyText(`${location.origin}${location.pathname}#b=${code}`);
    toast(desk.items.some(i => i.kind === 'image') ? t.linkNoImages : t.ui.linkCopied);
  };
  const board = async () => { const pictures = Object.fromEntries((await Promise.all(desk.items.flatMap(i => i.file ?? []).map(async id => [id, await asUrl(id)] as const))).filter(p => p[1])); downloadBlob(new Blob([JSON.stringify({ app: 'whiteboard-flow', name, ...slim(desk.doc), pictures })], { type: 'application/json' }), `${file}.json`); };
  const text = async () => { await copyText(toText(items())); toast(t.ui.copied); };
  return (
    <Popover label={t.share} className="w-80" trigger={p => <Button variant="primary" icon={<Share />} disabled={!desk.items.length} aria-label={t.share} {...p}><span className="max-sm:hidden">{t.share}</span></Button>}>
      <div className="space-y-4">
        <Segmented fill label={t.ui.format} value={format} onChange={setFormat} options={FORMATS.map(f => ({ value: f, label: f.toUpperCase() }))} />
        {format === 'pdf' ? <p className="text-[13px] text-ui-muted">{t.pdfHint}</p> : <label className="flex items-center justify-between text-[15px]">{t.withPaper}<Switch label={t.withPaper} checked={paper} onChange={setPaper} /></label>}
        <Button variant="primary" className="h-12 w-full" disabled={busy} onClick={busyWith(download)}>{part ? t.saveSelected : t.ui.download}</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={busy} onClick={busyWith(link)}>{t.copyLink}</Button>
          <Button disabled={busy} onClick={busyWith(copyPicture)}>{t.copyImage}</Button>
          <Button disabled={busy} onClick={busyWith(text)}>{t.copyText}</Button>
          <Button disabled={busy} onClick={busyWith(board)}>{t.saveFile}</Button>
        </div>
        <p className="text-[13px] leading-relaxed text-ui-muted">{t.linkHint}</p>
      </div>
    </Popover>
  );
}
