import React from 'react';
import type { ToolProps } from '../../sites/props';
import { Toaster, useHashMode, usePersisted } from '../../components/ui';
import { CompareLists } from './components/Compare';
import { Teams } from './components/Teams';
import { TidyUp } from './components/TidyUp';
import { Wheel } from './components/Wheel';

export interface Shared extends ToolProps { list: string; setList: (v: string) => void }
const isText = (v: unknown): v is string => typeof v === 'string' && v.length < 200_000;
/** One list, four things to do with it. */
export default function ListMixer(props: ToolProps) {
  const [mode] = useHashMode(['tidy', 'wheel', 'teams', 'compare'] as const, 'tidy'), [list, setList] = usePersisted('list:text', '', isText), View = { tidy: TidyUp, wheel: Wheel, teams: Teams, compare: CompareLists }[mode];
  return <><Toaster closeLabel={props.t.ui.close} /><View {...props} list={list} setList={setList} /></>;
}
