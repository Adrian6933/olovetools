import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Convert } from './components/Convert';
import { Kitchen } from './components/Kitchen';
import { Sizes } from './components/Sizes';

export default function UnitFlow(props: ToolProps) {
  const [mode] = useHashMode(['convert', 'kitchen', 'sizes'] as const, 'convert');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'kitchen' ? <Kitchen {...props} /> : mode === 'sizes' ? <Sizes {...props} /> : <Convert {...props} />}</>;
}
