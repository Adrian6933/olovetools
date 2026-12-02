import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { cx } from './cx';
import { formatBytes } from '../../lib/download';

export type DropRejectReason = 'type' | 'size' | 'count';

export interface DropZoneProps {
  /** Same syntax as <input accept>: "image/*,.heic,application/pdf". */
  accept?: string;
  multiple?: boolean;
  /** Bytes. Bigger files are rejected with reason "size". */
  maxSize?: number;
  onFiles: (files: File[]) => void;
  onReject?: (file: File, reason: DropRejectReason) => void;
  /** Ctrl+V anywhere on the page adds pasted files (screenshots, copied images). */
  acceptPaste?: boolean;
  /** Dropping anywhere on the page counts, not just on the box. */
  windowDrop?: boolean;
  title?: React.ReactNode;
  hint?: React.ReactNode;
  buttonLabel?: string;
  /** "Drop to add" overlay text while dragging. */
  dropLabel?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  /** When given, replaces the empty state (e.g. the loaded file) and the zone still takes drops. */
  children?: React.ReactNode;
}

/** True if `file` matches an accept string ("image/*", ".png", "application/pdf"). */
export function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return accept
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
    .some(rule => {
      if (rule.startsWith('.')) return name.endsWith(rule);
      if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
      return type === rule;
    });
}

function hasFiles(e: DragEvent | React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes('Files');
}

/**
 * Drop area for file tools: drag & drop on the whole box (or the whole page),
 * click or keyboard to pick, and Ctrl+V for pasted images.
 */
export function DropZone({
  accept,
  multiple = false,
  maxSize,
  onFiles,
  onReject,
  acceptPaste = false,
  windowDrop = false,
  title = 'Drop a file here',
  hint,
  buttonLabel = 'Choose file',
  dropLabel = 'Drop to add',
  icon,
  disabled,
  className,
  children,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const inputId = useId();

  const take = useCallback(
    (list: FileList | File[] | null | undefined) => {
      if (disabled || !list) return;
      let files = Array.from(list);
      if (!files.length) return;
      if (!multiple && files.length > 1) {
        files.slice(1).forEach(f => onReject?.(f, 'count'));
        files = files.slice(0, 1);
      }
      const ok: File[] = [];
      for (const f of files) {
        if (!matchesAccept(f, accept)) onReject?.(f, 'type');
        else if (maxSize && f.size > maxSize) onReject?.(f, 'size');
        else ok.push(f);
      }
      if (ok.length) onFiles(ok);
    },
    [accept, disabled, maxSize, multiple, onFiles, onReject],
  );

  // Page-wide drop and paste. Without the dragover preventDefault the browser
  // would open a file dropped just outside the box and leave the tool.
  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('input, textarea, [contenteditable="true"]'))) return;
      const files = Array.from(e.clipboardData?.files || []);
      if (files.length) {
        e.preventDefault();
        take(files);
      }
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current++;
      setDragging(true);
    };
    const onLeave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      take(e.dataTransfer?.files);
    };
    if (acceptPaste) window.addEventListener('paste', onPaste);
    if (windowDrop) {
      window.addEventListener('dragover', onOver);
      window.addEventListener('dragenter', onEnter);
      window.addEventListener('dragleave', onLeave);
      window.addEventListener('drop', onDrop);
    }
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [acceptPaste, windowDrop, disabled, take]);

  // Box-level handlers, only when the page is not already catching drops.
  const boxHandlers = windowDrop
    ? {}
    : {
        onDragEnter: (e: React.DragEvent) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current++;
          setDragging(true);
        },
        onDragOver: (e: React.DragEvent) => {
          if (hasFiles(e)) e.preventDefault();
        },
        onDragLeave: () => {
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setDragging(false);
        },
        onDrop: (e: React.DragEvent) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current = 0;
          setDragging(false);
          take(e.dataTransfer.files);
        },
      };

  const open = () => {
    if (!disabled) inputRef.current?.click();
  };

  const empty = children === undefined || children === null || children === false;

  return (
    <div
      {...boxHandlers}
      className={cx(
        'relative rounded-ui-xl transition-colors',
        empty && 'border-2 border-dashed',
        empty && (dragging ? 'border-acc bg-acc/10' : 'border-ui-border-strong bg-ui-sunken hover:border-acc/60'),
        disabled && 'opacity-50 pointer-events-none',
        className,
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={e => {
          take(e.target.files);
          e.target.value = '';
        }}
      />

      {empty ? (
        // The whole empty box is the click target; the real button inside keeps keyboard and screen readers happy.
        <div
          className="flex flex-col items-center justify-center text-center gap-3 px-6 py-10 md:py-14 cursor-pointer min-h-[12rem]"
          onClick={open}
        >
          <span className="w-12 h-12 rounded-ui-lg bg-acc/15 text-acc-text flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6" aria-hidden="true">
            {icon ?? <UploadCloud />}
          </span>
          <p className="text-base font-bold text-ui-text text-balance">{title}</p>
          {(hint || maxSize) && (
            <p className="text-xs text-ui-subtle text-pretty max-w-sm">
              {hint}
              {hint && maxSize ? ' · ' : ''}
              {maxSize ? `max ${formatBytes(maxSize)}` : ''}
            </p>
          )}
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              open();
            }}
            className="ui-focus mt-1 inline-flex items-center justify-center min-h-11 px-5 rounded-ui bg-acc text-acc-ink hover:bg-acc-hover text-sm font-bold transition-colors cursor-pointer"
          >
            {buttonLabel}
          </button>
        </div>
      ) : (
        children
      )}

      {dragging && (
        <div
          className={cx(
            'pointer-events-none z-[300] flex items-center justify-center bg-ui-bg/80 backdrop-blur-sm',
            windowDrop ? 'fixed inset-0' : 'absolute inset-0 rounded-ui-xl',
          )}
        >
          <div className="px-6 py-4 rounded-ui-lg border-2 border-dashed border-acc bg-ui-surface text-ui-text text-base font-bold shadow-ui-pop">
            {dropLabel}
          </div>
        </div>
      )}
    </div>
  );
}

/** Opens the file picker from code (for a "Replace file" button). */
export function useFilePicker(accept?: string, multiple = false) {
  return useCallback(
    () =>
      new Promise<File[]>(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        if (accept) input.accept = accept;
        input.multiple = multiple;
        input.onchange = () => resolve(Array.from(input.files || []));
        input.click();
      }),
    [accept, multiple],
  );
}
