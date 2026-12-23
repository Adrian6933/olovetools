import { hueOf, nameOf } from '../lib/voices';
import { cx } from '../../../components/ui';

/** Each voice has its own colours, always the same. */
export default function Face({ id, className }: { id: string; className?: string }) { const h = hueOf(id); return <span aria-hidden="true" className={cx('grid place-items-center rounded-full font-semibold text-white shrink-0', className)} style={{ background: `radial-gradient(circle at 30% 25%, oklch(0.82 0.13 ${h}), oklch(0.6 0.19 ${(h + 50) % 360}) 60%, oklch(0.45 0.16 ${(h + 90) % 360}))` }}>{nameOf(id)[0]}</span>; }
