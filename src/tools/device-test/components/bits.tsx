import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { Button, cx } from '../../../components/ui';
import type { MediaTrouble } from '../lib/checks';

export const Verdict = ({ kind, children }: { kind: 'good' | 'warn' | 'wait'; children: ReactNode }) => <p role="status" className={cx('flex items-center gap-2 text-[17px] font-medium', kind === 'good' ? 'text-ui-success' : kind === 'warn' ? 'text-ui-warning' : 'text-ui-muted')}>{kind === 'good' ? <CircleCheck className="w-5 h-5 shrink-0" aria-hidden="true" /> : kind === 'warn' ? <CircleAlert className="w-5 h-5 shrink-0" aria-hidden="true" /> : null}{children}</p>;
/** Before a test starts, or when it could not. */
export const Start = ({ t, icon, text, button, bad, onStart }: { t: ToolProps['t']; icon: ReactNode; text: string; button: string; bad?: MediaTrouble | null; onStart: () => void }) => <div className="flex-1 grid place-items-center text-center p-6"><div className="max-w-sm space-y-5"><span className="mx-auto grid place-items-center w-20 h-20 rounded-full bg-acc/15 text-acc-text [&>svg]:w-9 [&>svg]:h-9">{icon}</span><p className="text-[17px] text-ui-muted text-pretty">{bad ? t[`bad_${bad}`] : text}</p><Button variant="primary" onClick={onStart}>{bad ? t.retry : button}</Button></div></div>;
/** What only the person can answer. */
export const Question = ({ text, yes, no, onYes, onNo }: { text: string; yes: string; no: string; onYes: () => void; onNo: () => void }) => <div className="flex flex-wrap items-center gap-2"><p className="text-[15px] font-medium me-2">{text}</p><Button size="sm" onClick={onYes}>{yes}</Button><Button size="sm" variant="ghost" onClick={onNo}>{no}</Button></div>;
export const Fact = ({ name, children }: { name: string; children: ReactNode }) => <div className="flex items-baseline justify-between gap-4 py-2 border-b border-ui-border last:border-0 text-[15px]"><dt className="text-ui-muted shrink-0">{name}</dt><dd className="text-end tabular-nums min-w-0 break-words">{children}</dd></div>;
