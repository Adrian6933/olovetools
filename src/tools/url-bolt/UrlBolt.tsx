import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Campaign } from './components/Campaign';
import { Clean } from './components/Clean';
import { Encode } from './components/Encode';

export default function UrlBolt(props: ToolProps) {
  const [mode] = useHashMode(['clean', 'campaign', 'encode'] as const, 'clean');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'campaign' ? <Campaign {...props} /> : mode === 'encode' ? <Encode {...props} /> : <Clean {...props} />}</>;
}
