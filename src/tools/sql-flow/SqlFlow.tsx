import React, { useState } from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { FromTable } from './components/FromTable';
import { Tidy } from './components/Tidy';

export default function SqlFlow(props: ToolProps) {
  const [mode] = useHashMode(['format', 'table'] as const, 'format'), [text, setText] = useState('');
  return <><Toaster closeLabel={props.t.ui.close} />{mode === 'format' ? <Tidy {...props} text={text} setText={setText} /> : <FromTable {...props} />}</>;
}
