import React, { useEffect, useRef, useState } from 'react';
import { Download, QrCode } from 'lucide-react';
import type QRCodeStyling from 'qr-code-styling';
import type { ToolProps } from '../../../sites/props';
import { Button, Popover } from '../../../components/ui';

function Picture({ link, name, t }: { link: string; name: string; t: ToolProps['t'] }) {
  const box = useRef<HTMLDivElement>(null), [qr, setQr] = useState<QRCodeStyling | null>(null);
  useEffect(() => {
    let live = true;
    void import('qr-code-styling').then(({ default: Qr }) => {
      if (!live || !box.current) return;
      const q = new Qr({ width: 1000, height: 1000, type: 'svg', data: link, margin: 40, qrOptions: { errorCorrectionLevel: 'M' }, dotsOptions: { type: 'square', color: '#000' }, backgroundOptions: { color: '#fff' } });
      box.current.replaceChildren(); q.append(box.current); const svg = box.current.querySelector('svg'); svg?.setAttribute('viewBox', '0 0 1000 1000'); svg?.removeAttribute('width'); svg?.removeAttribute('height'); setQr(q);
    });
    return () => { live = false; };
  }, [link]);
  return <div className="w-60 space-y-3"><div ref={box} className="aspect-square rounded-ui bg-white overflow-hidden" role="img" aria-label={t.qr} /><Button fill disabled={!qr} icon={<Download />} onClick={() => void qr?.download({ name, extension: 'png' })}>PNG</Button></div>;
}
export function Qr({ link, name = 'qr', size, t }: { link: string; name?: string; size?: 'sm' | 'md'; t: ToolProps['t'] }) {
  return <Popover label={t.qr} trigger={p => <Button {...p} variant="secondary" size={size} icon={<QrCode />}>QR</Button>}><Picture link={link} name={name} t={t} /></Popover>;
}
