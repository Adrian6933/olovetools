import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Check } from './components/Check';
import { Make } from './components/Make';

export default function EntropyBolt(props: ToolProps) {
  const [mode] = useHashMode(['create', 'check'] as const, 'create');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'create' ? <Make {...props} /> : <Check {...props} />}</>;
}
