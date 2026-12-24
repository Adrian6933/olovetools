import { useMemo } from 'react';
import type { ToolProps } from '../../../sites/props';
import { toSvg } from '../lib/paint';
import { TEMPLATES, build, type Template } from '../lib/templates';

/** What an empty board offers. It goes away with the first stroke. */
export function Begin({ t, lang, night, onPick }: { t: ToolProps['t']; lang: string; night: boolean; onPick: (which: Template) => void }) {
  const looks = useMemo(() => TEMPLATES.map(which => `data:image/svg+xml,${encodeURIComponent(toSvg(build(which, t, lang), { night, hand: false, paper: false }, () => undefined))}`), [t, lang, night]);
  return (
    <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-6 p-4 pb-32 text-center">
      <p className="max-w-md text-[17px] text-ui-muted">{t.beginHint}</p>
      <ul className="grid max-w-3xl grid-cols-3 gap-2 sm:gap-3">
        {TEMPLATES.map((which, k) => (
          <li key={which}>
            <button type="button" onClick={() => onPick(which)} className="ui-focus pointer-events-auto block w-full rounded-ui bg-ui-surface p-2 shadow-ui-card transition hover:shadow-ui-pop cursor-pointer sm:p-3">
              <img src={looks[k]} alt="" className="h-14 w-full object-contain sm:h-24 sm:w-48" /><span className="mt-1.5 block text-[13px] font-medium sm:text-[15px]">{t[`tpl_${which}`]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
