import { useEffect, useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ToolProps } from '../../../sites/props';
import { shown } from '../lib/edit';
import { drawLines, type Look } from '../lib/look';
import { loadFont } from '../../../lib/studioFonts';
import type { Cue } from '../lib/model';
import type { Deck } from '../lib/useDeck';

const clock = (ms: number) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), p = (n: number) => String(n).padStart(2, '0'); return `${h ? `${h}:${p(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${p(s % 60)}`; };
/** The picture with the subtitles on it, exactly as they will be written. */
export default function Stage({ t, deck, cues, look, video, src, picture, length, onSize, onBad }: { t: ToolProps['t']; deck: Deck; cues: Cue[]; look: Look; video: React.RefObject<HTMLVideoElement | null>; src: string | null; picture: boolean; length: number; onSize: (w: number, h: number, seconds: number) => void; onBad: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), time = useRef<HTMLSpanElement>(null), room = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = canvas.current!, x = c.getContext('2d')!; let was = '?', last = 0, w = 0, h = 0;
    const paint = (ms: number, force = false) => { last = ms; if (time.current) time.current.textContent = `${clock(ms)} / ${clock(length)}`; const lines = shown(cues, ms).flatMap(q => q.lines), key = lines.join('\n'); if (key === was && !force) return; was = key; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); drawLines(x, w, h, lines, look); };
    const fit = () => { const r = room.current!, v = video.current, k = picture && v?.videoWidth ? Math.min(r.clientWidth / v.videoWidth, r.clientHeight / v.videoHeight) : 0, d = Math.min(2, devicePixelRatio), cw = k ? v!.videoWidth * k : r.clientWidth, ch = k ? v!.videoHeight * k : r.clientHeight; c.style.width = `${cw}px`; c.style.height = `${ch}px`; w = c.width = Math.round(cw * d); h = c.height = Math.round(ch * d); paint(last, true); };
    fit(); const o = new ResizeObserver(fit); o.observe(room.current!); const stop = deck.watch(ms => paint(ms)); void loadFont(look.font, 600, cues.slice(0, 20).flatMap(q => q.lines).join('')).then(() => paint(last, true)); const v = video.current; v?.addEventListener('loadedmetadata', fit); return () => { o.disconnect(); stop(); v?.removeEventListener('loadedmetadata', fit); };
  }, [cues, look, deck, length, picture, src, video]);
  return (
    <div className="rounded-ui-xl overflow-hidden bg-black shadow-ui-card">
      <div ref={room} onClick={deck.toggle} className="relative aspect-video max-h-[52vh] w-full grid place-items-center cursor-pointer" style={picture ? undefined : { background: 'radial-gradient(circle at 30% 20%,#3b4a6b,#141a2a 70%)' }}>
        {src && <video ref={video} src={src} playsInline preload="metadata" onLoadedMetadata={e => onSize(e.currentTarget.videoWidth, e.currentTarget.videoHeight, e.currentTarget.duration)} onError={onBad} className={picture ? 'absolute inset-0 w-full h-full object-contain' : 'hidden'} />}
        <canvas ref={canvas} className="relative pointer-events-none" role="img" aria-label={t.preview} />
      </div>
      <div className="flex items-center gap-3 px-3 py-2 text-white bg-[#101014]"><button type="button" onClick={deck.toggle} aria-label={deck.playing ? t.pause : t.play} className="ui-focus grid place-items-center w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 cursor-pointer">{deck.playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}</button><span ref={time} className="text-[14px] tabular-nums text-white/75" /></div>
    </div>
  );
}
