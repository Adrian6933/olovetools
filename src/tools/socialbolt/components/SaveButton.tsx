import { ArrowDown, Share } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, cx, downloadBlob, formatBytes, toast } from '../../../components/ui';
import type { Asset } from '../types';
import type { Grab } from '../lib/useGrab';

interface Props { t: ToolProps['t']; lang: string; asset: Asset; name: string; grab: Grab; children: React.ReactNode; className?: string }

/** The big button: fills up while the file comes down and then offers the phone's share sheet. */
export function SaveButton({ t, lang, asset, name, grab, children, className }: Props) {
  const p = grab.progress[asset.url], busy = p !== undefined;
  const save = async () => { try { downloadBlob(await grab.get(asset, name), name); } catch (e) { if ((e as Error).name !== 'AbortError') toast(t.err_download_failed, 'error'); } };
  const blob = grab.ready.includes(asset.url) ? grab.peek(asset) : undefined;
  const file = blob && new File([blob], name, { type: asset.mime });
  const shares = !!file && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] });
  return (
    <div className={cx('space-y-2', className)}>
      <button type="button" disabled={busy} onClick={() => void save()}
        className="ui-focus relative flex w-full h-15 items-center justify-center gap-2.5 overflow-hidden rounded-full bg-acc px-6 text-[17px] font-semibold text-acc-ink cursor-pointer transition active:scale-[.98] disabled:cursor-default">
        {busy && <span className={cx('absolute inset-y-0 start-0 bg-black/20 transition-[width]', p < 0 && 'w-full animate-pulse')} style={p >= 0 ? { width: `${p * 100}%` } : undefined} />}
        <ArrowDown className="relative size-5" strokeWidth={2.5} aria-hidden /><span className="relative truncate">{children}</span>
        {(busy && p > 0 ? `${Math.round(p * 100)} %` : asset.bytes || blob) && <span className="relative font-normal opacity-75 tabular-nums">{busy && p > 0 ? `${Math.round(p * 100)} %` : formatBytes(blob?.size ?? asset.bytes!, lang)}</span>}
      </button>
      {shares && <Button className="w-full h-13" icon={<Share />} onClick={() => void navigator.share({ files: [file] }).catch(() => undefined)}>{t.toPhotos}</Button>}
    </div>
  );
}
