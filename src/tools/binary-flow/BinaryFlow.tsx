import React from 'react';
import type { ToolProps } from '../../sites/props';
import { useHashMode } from '../../components/ui';
import { Decimals } from './components/Decimals';
import { Numbers } from './components/Numbers';
import { Practice } from './components/Practice';
import { Sums } from './components/Sums';
import { Text } from './components/Text';

const VIEWS = { numbers: Numbers, text: Text, sums: Sums, decimals: Decimals, practice: Practice };
export default function BinaryFlow(props: ToolProps) {
  const [mode] = useHashMode(['numbers', 'text', 'sums', 'decimals', 'practice'] as const, 'numbers'), View = VIEWS[mode];
  return <View {...props} />;
}
