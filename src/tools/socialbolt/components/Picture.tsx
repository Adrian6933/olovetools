import { useState } from 'react';
import { proxyUrl } from '../lib/socialApi';

/** A picture from someone else's CDN; if it refuses to be shown here, it comes through our relay. */
export function Picture({ url, className, onSize }: { url: string; className?: string; onSize?: (w: number, h: number) => void }) {
  const [step, setStep] = useState(0);
  if (!url || step > 1) return <span className={className} aria-hidden />;
  return <img src={step ? proxyUrl(url, 'image.jpg') : url} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" className={className}
    onError={() => setStep(s => s + 1)} onLoad={e => onSize?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} />;
}
