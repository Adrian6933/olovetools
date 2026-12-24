import React, { useEffect, useSyncExternalStore } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cx } from './cx';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: React.ReactNode;
  duration: number;
}

// One tiny store per page. Each tool is its own island, so a module-level store
// lets any code (event handlers, workers' callbacks) call toast() without a provider.
let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export function toast(message: React.ReactNode, kind: ToastKind = 'info', duration = kind === 'error' ? 6000 : 3200): number {
  const id = nextId++;
  items = [...items.slice(-2), { id, kind, message, duration }];
  emit();
  return id;
}
toast.success = (m: React.ReactNode, d?: number) => toast(m, 'success', d);
toast.error = (m: React.ReactNode, d?: number) => toast(m, 'error', d);
toast.info = (m: React.ReactNode, d?: number) => toast(m, 'info', d);

export function dismissToast(id: number) {
  items = items.filter(t => t.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => items;
const NONE: ToastItem[] = [];
const serverSnapshot = (): ToastItem[] => NONE;

const ICONS: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-ui-success" />,
  error: <AlertTriangle className="w-4 h-4 text-ui-danger" />,
  info: <Info className="w-4 h-4 text-acc-text" />,
};

function ToastRow({ item, closeLabel }: { item: ToastItem; closeLabel: string }) {
  useEffect(() => {
    const id = setTimeout(() => dismissToast(item.id), item.duration);
    return () => clearTimeout(id);
  }, [item.id, item.duration]);

  return (
    <div
      role={item.kind === 'error' ? 'alert' : 'status'}
      className={cx(
        'pointer-events-auto animate-ui-toast-in flex items-start gap-2.5 ps-3.5 pe-1.5 py-1.5 rounded-ui-lg bg-ui-raised shadow-ui-pop text-sm text-ui-text max-w-[min(92vw,26rem)]',
      )}
    >
      <span className="mt-2.5 shrink-0" aria-hidden="true">{ICONS[item.kind]}</span>
      <p className="flex-1 py-2 leading-snug">{item.message}</p>
      <button
        type="button"
        onClick={() => dismissToast(item.id)}
        aria-label={closeLabel}
        className="ui-focus shrink-0 w-9 h-9 rounded-ui-sm flex items-center justify-center text-ui-subtle hover:text-ui-text hover:bg-ui-fill cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

/** Renders the toasts. Put one inside each tool island that calls toast(). */
export function Toaster({ closeLabel = 'Close', top }: { closeLabel?: string; /** For tools with their own bar at the bottom. */ top?: boolean }) {
  const list = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return (
    <div
      className={`fixed z-[400] ${top ? 'top-18' : 'bottom-4'} inset-x-0 flex flex-col items-center gap-2 px-3 pointer-events-none`}
      aria-live="polite"
    >
      {list.map(t => (
        <ToastRow key={t.id} item={t} closeLabel={closeLabel} />
      ))}
    </div>
  );
}
