import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, FolderOpen } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, Code, Progress, downloadBlob, formatBytes, type CodeLang } from '../../../components/ui';
import type { Item } from '../lib/open';
import { extensionOf, kindOf } from '../lib/presets';
import { FileIcon } from './FileIcon';

const LANG: Record<string, CodeLang> = { json: 'json', js: 'javascript', mjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', css: 'css', scss: 'css', html: 'markup', htm: 'markup', xml: 'markup', svg: 'markup', vue: 'markup', sql: 'sql', sh: 'bash', py: 'python', php: 'php', md: 'markdown', yml: 'yaml', yaml: 'yaml' };
/** One file of the archive, seen without taking it out. */
export function Look({ lang, t, item, read, onBack, onOpen }: ToolProps & { item: Item; read: (path: string, onProgress: (n: number) => void) => Promise<Blob>; onBack: () => void; onOpen: (f: File) => void }) {
  const [got, setGot] = useState<{ blob: Blob; url: string; text?: string } | null>(null), [error, setError] = useState(''), [share, setShare] = useState(0), kind = kindOf(item.path), name = item.path.split('/').pop() ?? item.path, heavy = item.size > 300 * 1024 ** 2;
  useEffect(() => {
    let live = true, url = ''; setGot(null); setError(''); setShare(0); if (heavy || kind === 'other') return;
    void read(item.path, n => { if (live) setShare(n / Math.max(1, item.size)); }).then(async blob => { if (!live) return; url = URL.createObjectURL(blob); setGot({ blob, url, text: kind === 'text' ? (await blob.slice(0, 400_000).text()) : undefined }); }, (e: { why?: string }) => { if (live) setError(t[`trouble_${e.why ?? 'unknown'}`] ?? t.trouble_unknown); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [item.path, read]);
  const save = async () => downloadBlob(got?.blob ?? (await read(item.path, n => setShare(n / Math.max(1, item.size)))), name);
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-2 p-2.5 border-b border-ui-border"><Button size="icon" variant="ghost" className="lg:hidden" icon={<ArrowLeft />} aria-label={t.back} onClick={onBack} /><span className="lg:ps-2.5"><FileIcon path={item.path} /></span><p className="flex-1 min-w-0"><b className="block truncate font-medium text-[15px]">{name}</b><span className="block text-xs text-ui-muted">{formatBytes(item.size, lang)}{item.date > 0 && <span className="ms-3">{new Date(item.date).toLocaleDateString(lang, { dateStyle: 'medium' })}</span>}</span></p><Button size="icon" variant="ghost" icon={<Download />} aria-label={`${t.ui.download} ${name}`} onClick={() => void save().catch(() => setError(t.trouble_unknown))} /></div>
      <div className="flex-1 min-h-64 overflow-auto grid">
        {error ? <p role="alert" className="place-self-center p-6 text-center text-ui-danger">{error}</p>
          : kind === 'other' || heavy ? <p className="place-self-center p-6 text-center text-ui-muted">{t.noPreview}</p>
            : !got ? <Progress className="place-self-center w-40" label={t.ui.working} value={share * 100} />
              : kind === 'image' ? <img src={got.url} alt={name} className="place-self-center max-w-full max-h-[60vh] object-contain p-4" />
                : kind === 'video' ? <video src={got.url} controls className="place-self-center max-w-full max-h-[60vh]" />
                  : kind === 'audio' ? <audio src={got.url} controls className="place-self-center w-[min(24rem,90%)]" />
                    : kind === 'pdf' ? <iframe src={got.url} title={name} className="w-full h-full min-h-[60vh] border-0 bg-white" />
                      : kind === 'archive' ? <div className="place-self-center"><Button variant="primary" icon={<FolderOpen />} onClick={() => onOpen(new File([got.blob], name))}>{t.lookInside}</Button></div>
                        : <Code code={got.text ?? ''} lang={LANG[extensionOf(item.path)] ?? 'markdown'} className="p-5 text-sm" />}
      </div>
    </div>
  );
}
