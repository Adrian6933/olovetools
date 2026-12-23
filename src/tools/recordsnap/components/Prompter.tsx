import React, { useEffect, useRef, useState } from 'react';
import { Slider } from '../../../components/ui';

/** Script that scrolls over the camera preview while recording. It is page furniture: it never reaches the video. */
export function Prompter({ text, running, t }: { text: string; running: boolean; t: Record<string, any> }) {
  const box = useRef<HTMLDivElement>(null);
  const [speed, setSpeed] = useState(28);
  useEffect(() => {
    if (!running) return;
    let last = performance.now(), y = box.current?.scrollTop ?? 0, id = 0;
    const step = (now: number) => {
      y += ((now - last) / 1000) * speed; last = now;
      if (box.current) box.current.scrollTop = y;
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [running, speed]);
  return (
    <div className="absolute inset-x-0 top-0 h-[46%] bg-gradient-to-b from-black/85 to-black/0 text-white">
      <div ref={box} className="h-full overflow-y-auto no-scrollbar px-[12%] pt-14 pb-[30%] text-center text-[clamp(1.1rem,2.6vw,1.9rem)] leading-snug font-medium whitespace-pre-wrap">{text}</div>
      <label className="absolute top-3 end-4 flex items-center gap-2 text-[13px]">{t.ui.speed}<Slider className="w-24" label={t.ui.speed} min={5} max={90} value={speed} onChange={setSpeed} /></label>
    </div>
  );
}
