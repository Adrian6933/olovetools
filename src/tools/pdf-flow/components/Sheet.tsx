import React, { useEffect, useRef, useState } from 'react';
import { cx } from '../../../components/ui';
import type { Answer, Mark, Sheet, Source } from '../types';
import { ASCENT, LEADING, SIGNS, inkPath, placed, seen } from '../lib/geometry';
import { pageImage } from '../lib/sources';

export const FACES = { sans: 'Helvetica, Arial, sans-serif', serif: '"Times New Roman", Times, serif', mono: '"Courier New", Courier, monospace' } as const;

export function MarkShape({ mark: m, hidden }: { mark: Mark; hidden?: boolean }) {
  return (
    <g transform={`matrix(${placed(m.x, m.y, m.turn).join(' ')})`} opacity={hidden ? 0 : 1}>
      {m.kind === 'text' ? <text fontSize={m.size} fill={m.color} fontWeight={m.bold ? 700 : 400} style={{ fontFamily: FACES[m.face], whiteSpace: 'pre' }}>{m.text.split('\n').map((l, i) => <tspan key={i} x={0} y={m.size * (ASCENT + i * LEADING)}>{l || ' '}</tspan>)}</text>
        : m.kind === 'ink' ? <g fill="none" stroke={m.color} strokeWidth={m.width} strokeLinecap="round" strokeLinejoin="round">{m.lines.map((l, i) => <path key={i} d={inkPath(l)} />)}</g>
          : m.kind === 'sign' ? <g fill="none" stroke={m.color} strokeWidth={m.size * 0.13} strokeLinecap="round" strokeLinejoin="round">{SIGNS[m.shape].map((l, i) => <path key={i} d={inkPath(l.map(v => v * m.size))} />)}</g>
            : m.kind === 'box' ? <rect width={m.w} height={m.h} fill={m.color} opacity={m.look === 'highlight' ? 0.75 : 1} style={m.look === 'highlight' ? { mixBlendMode: 'multiply' } : undefined} />
              : <image href={m.src} width={m.w} height={m.h} preserveAspectRatio="none" />}
    </g>
  );
}

/** A page as it will come out: turned, with its marks and answers. `dots` is how sharp its picture has to be. */
export function PageFace({ sheet, source, dots, answers, eager, hide, children, className }: { sheet: Sheet; source?: Source; dots: number; answers?: Record<string, Answer>; eager?: boolean; hide?: string; children?: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null), [near, setNear] = useState(!!eager), [url, setUrl] = useState<string>(), view = seen(sheet, sheet.turn);
  useEffect(() => { if (near) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setNear(true); o.disconnect(); } }, { rootMargin: '400px' }); o.observe(box.current!); return () => o.disconnect(); }, [near]);
  useEffect(() => { if (!near || !source) return; let live = true; pageImage(source, sheet.page, dots).then(u => { if (live) setUrl(u); }, () => undefined); return () => { live = false; }; }, [near, source, sheet.page, dots]);
  return (
    <div ref={box} className={cx('relative w-full bg-white overflow-hidden', className)} style={{ aspectRatio: `${view.w} / ${view.h}` }}>
      <div className="absolute top-1/2 left-1/2 motion-safe:transition-transform duration-200" style={{ width: `${(sheet.w / view.w) * 100}%`, height: `${(sheet.h / view.h) * 100}%`, transform: `translate(-50%, -50%) rotate(${sheet.turn}deg)` }}>
        {url && <img src={url} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain select-none" />}
        <svg viewBox={`0 0 ${sheet.w} ${sheet.h}`} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
          {answers && source?.fields.filter(f => f.page === sheet.page && answers[f.name] !== undefined).map((f, i) => { const v = answers[f.name], size = f.size || Math.min(12, f.h * 0.66); return <g key={i}>{typeof v === 'string' && f.kind !== 'radio' ? <><rect x={f.x} y={f.y} width={f.w} height={f.h} fill="#fff" /><text x={f.x + 2} y={f.lines ? f.y + size * 1.1 : f.y + f.h / 2 + size * 0.35} fontSize={size} fill="#000" style={{ fontFamily: FACES.sans }}>{v}</text></> : (f.kind === 'radio' ? v === f.on : v) && <path d={`M${f.x + f.w * 0.2} ${f.y + f.h * 0.55}L${f.x + f.w * 0.42} ${f.y + f.h * 0.78}L${f.x + f.w * 0.8} ${f.y + f.h * 0.25}`} fill="none" stroke="#000" strokeWidth={f.h * 0.12} />}</g>; })}
          {sheet.marks.map(m => <MarkShape key={m.id} mark={m} hidden={m.id === hide} />)}
        </svg>
        {children}
      </div>
    </div>
  );
}
