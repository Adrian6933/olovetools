import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Digests } from './components/Digests';
import { Passwords } from './components/Passwords';

export default function HashBolt(props: ToolProps) {
  const [mode] = useHashMode(['hash', 'password'] as const, 'hash');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'hash' ? <Digests {...props} /> : <Passwords {...props} />}</>;
}
