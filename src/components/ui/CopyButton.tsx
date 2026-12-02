import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../../lib/clipboard';
import { Button, type ButtonSize, type ButtonVariant } from './Button';

export interface CopyButtonProps {
  /** Text to copy, or a function that builds it at click time. */
  text: string | (() => string);
  label?: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
  onCopied?: () => void;
}

/** Copy button that confirms in place ("Copied!") and announces it to screen readers. */
export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied!',
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  onCopied,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(id);
  }, [copied]);

  const iconOnly = size === 'icon' || size === 'icon-sm';
  const value = () => (typeof text === 'function' ? text() : text);

  return (
    <Button
      variant={variant}
      size={size}
      disabled={disabled}
      className={copied ? `${className ?? ''} bg-emerald-400! text-emerald-950! border-emerald-400!` : className}
      aria-label={iconOnly ? (copied ? copiedLabel : label) : undefined}
      title={iconOnly ? label : undefined}
      onClick={() => {
        const v = value();
        if (!v) return;
        copyText(v)
          .then(() => {
            setCopied(true);
            onCopied?.();
          })
          .catch(() => {});
      }}
      icon={copied ? <Check /> : <Copy />}
    >
      {!iconOnly && <span aria-live="polite">{copied ? copiedLabel : label}</span>}
    </Button>
  );
}
