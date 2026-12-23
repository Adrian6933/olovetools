import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode } from '../../components/ui';
import { Draw } from './components/Draw';
import { Learn } from './components/Learn';
import { Listen } from './components/Listen';
import { Translate } from './components/Translate';

export default function MorseFlow(props: ToolProps) {
  const [mode] = useHashMode(['translate', 'learn', 'listen', 'draw'] as const, 'translate'), View = { translate: Translate, learn: Learn, listen: Listen, draw: Draw }[mode];
  return <><Toaster closeLabel={props.t.ui.close} /><View {...props} /></>;
}
