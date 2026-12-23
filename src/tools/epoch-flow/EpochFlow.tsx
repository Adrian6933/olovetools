import React, { useEffect, useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Between } from './components/Between';
import { Log } from './components/Log';
import { One } from './components/One';
import { localZone } from './lib/format';

export default function EpochFlow(props: ToolProps) {
  const [mode] = useHashMode(['convert', 'text', 'between'] as const, 'convert'), [zone, setZone] = useState('UTC'), [now, setNow] = useState(0);
  useEffect(() => { setZone(localZone()); setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  if (!now) return <div className="min-h-[46rem]" aria-busy="true" />;
  const p = { ...props, zone, setZone, now };
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'text' ? <Log {...p} /> : mode === 'between' ? <Between {...p} /> : <One {...p} />}</>;
}
