import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, X } from 'lucide-react';
import { Button, cx } from '../../../components/ui';
import type { StagedFile } from '../types';
import { formatBytes } from '../utils/lottieFile';

/**
 * One small looping preview. The player is only created while the card is on
 * screen, so a pack of 40 stickers does not run 40 animations at once.
 */
function Thumb({ lottie, file, playing }: { lottie: any; file: StagedFile; playing: boolean }) {
  const box = useRef<HTMLDivElement | null>(null);
  const anim = useRef<any>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!lottie || !box.current || !visible) return;
    try {
      anim.current = lottie.loadAnimation({
        container: box.current,
        renderer: 'svg',
        loop: true,
        autoplay: playing,
        // Each card gets its own copy: lottie-web mutates the data it is given.
        animationData: structuredClone(file.json),
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: true },
      });
    } catch {
      anim.current = null;
    }
    return () => {
      anim.current?.destroy();
      anim.current = null;
    };
    // `playing` is applied below without rebuilding the player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lottie, file, visible]);

  useEffect(() => {
    if (!anim.current) return;
    if (playing) anim.current.play();
    else anim.current.pause();
  }, [playing]);

  return <div ref={box} className="w-full aspect-square" />;
}

interface Props {
  lottie: any;
  files: StagedFile[];
  t: any;
  onOpen: (file: StagedFile) => void;
  onClose: () => void;
}

/** Several files dropped at once: a contact sheet of animations, all playing. */
export function Gallery({ lottie, files, t, onOpen, onClose }: Props) {
  const [playing, setPlaying] = useState(true);
  const [bg, setBg] = useState<'dark' | 'light'>('dark');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-semibold tracking-tight me-auto">{t.galleryTitle.replace('{n}', String(files.length))}</h2>
        <Button size="sm" onClick={() => setBg(b => (b === 'dark' ? 'light' : 'dark'))}>{bg === 'dark' ? t.galleryLight : t.galleryDark}</Button>
        <Button size="icon-sm" aria-label={playing ? t.btn_pause : t.btn_play} icon={playing ? <Pause /> : <Play />} onClick={() => setPlaying(p => !p)} />
        <Button size="icon-sm" aria-label={t.btn_close} icon={<X />} onClick={onClose} />
      </div>
      <p className="text-sm text-ui-subtle">{t.galleryHint}</p>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {files.map((file, i) => (
          <li key={`${i}-${file.name}`}>
            <button type="button" onClick={() => onOpen(file)} className="ui-focus w-full text-start rounded-ui-lg overflow-hidden bg-ui-surface shadow-ui-card hover:ring-2 hover:ring-acc-text cursor-pointer">
              <span className={cx('block', bg === 'dark' ? 'bg-[#16161a]' : 'bg-white')}><Thumb lottie={lottie} file={file} playing={playing} /></span>
              <span className="block px-3 py-2.5">
                <span className="block text-[13px] font-medium truncate">{file.name}</span>
                <span className="block text-xs text-ui-subtle tabular-nums">{file.json.w}×{file.json.h}, {formatBytes(file.diagnostics.bytes)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
