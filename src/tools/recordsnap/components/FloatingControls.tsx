import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Pip = { requestWindow: (o: { width: number; height: number }) => Promise<Window> };
const pip = (): Pip | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { documentPictureInPicture?: Pip }).documentPictureInPicture);
export const canFloat = () => !!pip();

/** Small always-on-top window with the clock, pause and stop, for when the recorded app covers this tab. */
export function FloatingControls({ time, paused, onPause, onStop, onClosed, t }: { time: string; paused: boolean; onPause: () => void; onStop: () => void; onClosed: () => void; t: Record<string, any> }) {
  const [win, setWin] = useState<Window | null>(null);
  useEffect(() => {
    let w: Window | null = null, live = true;
    pip()?.requestWindow({ width: 300, height: 88 }).then(x => {
      if (!live) { x.close(); return; }
      w = x;
      x.document.body.style.cssText = 'margin:0;background:#1c1c1e;color:#fff;font:500 17px system-ui;display:grid;height:100vh;align-items:center';
      x.addEventListener('pagehide', onClosed);
      setWin(x);
    }).catch(onClosed);
    return () => { live = false; w?.removeEventListener('pagehide', onClosed); w?.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!win) return null;
  const btn: React.CSSProperties = { border: 0, borderRadius: 99, height: 40, padding: '0 16px', font: 'inherit', fontSize: 14, color: '#fff', background: 'rgba(255,255,255,.16)', cursor: 'pointer' };
  return createPortal(
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px' }}>
      <span style={{ width: 10, height: 10, borderRadius: 9, background: paused ? '#8e8e93' : '#ff453a' }} />
      <span style={{ flex: 1, fontVariantNumeric: 'tabular-nums' }}>{time}</span>
      <button style={btn} onClick={onPause}>{paused ? t.resumeBtn : t.pauseBtn}</button>
      <button style={{ ...btn, background: '#ff453a', color: '#000' }} onClick={onStop}>{t.stopBtn}</button>
    </div>,
    win.document.body,
  );
}
