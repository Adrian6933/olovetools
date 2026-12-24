import { EMPTY, lay, onAt, pieceSounds, total, trackSounds, type Film, type Sound, type Spot } from './model';
import { paint, type Picture } from './paint';
import type { Shelf } from './shelf';

/** Something that has to be running between `at` and `end`. */
interface Cue extends Sound { video: boolean }
interface Slot { el: HTMLMediaElement; src: string; level: GainNode | null; want: number }

const AHEAD = 1.5, DRIFT = 0.18;

/** Plays the film from the original files: nothing is rendered until it is exported. */
export class Player {
  private film: Film = EMPTY;
  private shelf: Shelf = {};
  private spots: Spot[] = [];
  private cues: Cue[] = [];
  private slots = new Map<string, Slot>();
  private audio: AudioContext | null = null;
  private frame = 0;
  private before = 0;
  private lent = false;
  time = 0;
  playing = false;

  constructor(private canvas: HTMLCanvasElement, private tell: (time: number, playing: boolean) => void) {}

  set(film: Film, shelf: Shelf): void {
    this.film = film;
    this.shelf = shelf;
    this.spots = lay(film.pieces);
    const loud = new Map(pieceSounds(this.spots).map(s => [s.id, s.gain]));
    this.cues = [
      ...this.spots.filter(s => s.piece.kind === 'video').map(s => ({ id: s.piece.id, src: s.piece.src, at: s.at, end: s.end, from: s.piece.start, speed: s.piece.speed, gain: loud.get(s.piece.id) ?? (() => 0), video: true })),
      ...trackSounds(film).map(s => ({ ...s, video: false })),
    ].filter(c => shelf[c.src]);
    if (this.time > total(film)) this.seek(total(film)); else this.draw();
  }

  seek(t: number): void {
    this.time = Math.max(0, Math.min(t, total(this.film)));
    this.tell(this.time, this.playing);
    this.draw();
  }

  play(): void {
    const end = total(this.film);
    if (!end) return;
    if (this.time >= end - 0.05) this.time = 0;
    this.audio ??= new AudioContext();
    void this.audio.resume();
    this.playing = true;
    this.before = performance.now();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.tick);
    this.tell(this.time, true);
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.frame);
    this.slots.forEach(s => s.el.pause());
    this.tell(this.time, false);
    this.draw();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.slots.forEach((_, id) => this.drop(id));
    void this.audio?.close();
  }

  /** Paints what there is at this moment, asking the files to go to it if they are elsewhere. */
  draw(): void {
    const { time } = this, edge = Math.min(time, total(this.film) - 1e-3), on = onAt(this.spots, edge);
    this.lend(edge);
    if (!this.playing) for (const c of this.cues) if (c.video && edge >= c.at && edge < c.end) this.go(this.slots.get(c.id)!, c.from + (edge - c.at) * c.speed);
    // While a file is on its way the last picture stays: better than a black flash.
    const missing = on.some(s => s.piece.kind === 'video' && this.shelf[s.piece.src] && (this.slots.get(s.piece.id)?.el.readyState ?? 0) < 2);
    if (missing && this.lent) return;
    this.lent = on.length > 0;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (ctx) paint(ctx, this.canvas.width, this.canvas.height, this.film, this.spots, edge, p => this.look(p.id, p.src));
  }

  private look(id: string, src: string): Picture | null {
    const s = this.shelf[src];
    if (s?.image) return { image: s.image, w: s.w, h: s.h };
    const el = this.slots.get(id)?.el;
    return el instanceof HTMLVideoElement && el.readyState >= 2 ? { image: el, w: el.videoWidth, h: el.videoHeight } : null;
  }

  private go(s: Slot, to: number): void {
    s.want = to;
    if (!s.el.seeking && Math.abs(s.el.currentTime - to) > 0.008) s.el.currentTime = to;
  }

  /** Has the files of now and of the next moment open, and closes the rest. */
  private lend(t: number): void {
    const near = this.cues.filter(c => t >= c.at - AHEAD && t < c.end), ids = new Set(near.map(c => c.id));
    this.slots.forEach((_, id) => { if (!ids.has(id)) this.drop(id); });
    for (const c of near) {
      const had = this.slots.get(c.id);
      if (had?.src === c.src) { had.el.playbackRate = c.speed; continue; }
      if (had) this.drop(c.id);
      const el = document.createElement(c.video ? 'video' : 'audio'), slot: Slot = { el, src: c.src, level: null, want: c.from };
      el.preload = 'auto';
      if (el instanceof HTMLVideoElement) el.playsInline = true;
      el.src = this.shelf[c.src].url;
      el.playbackRate = el.defaultPlaybackRate = c.speed;
      el.addEventListener('loadeddata', () => { if (!this.playing) this.draw(); }, { once: true });
      el.addEventListener('seeked', () => { if (this.playing) return; if (Math.abs(el.currentTime - slot.want) > 0.03) el.currentTime = slot.want; else this.draw(); });
      el.currentTime = c.from;
      this.slots.set(c.id, slot);
    }
    if (this.audio) this.slots.forEach(s => { if (!s.level) { s.level = this.audio!.createGain(); this.audio!.createMediaElementSource(s.el).connect(s.level).connect(this.audio!.destination); } });
  }

  private drop(id: string): void {
    const s = this.slots.get(id);
    if (!s) return;
    this.slots.delete(id);
    s.level?.disconnect();
    s.el.pause();
    s.el.removeAttribute('src');
    s.el.load();
  }

  private tick = (now: number): void => {
    if (!this.playing) return;
    const dt = Math.min(0.25, (now - this.before) / 1000), end = total(this.film);
    this.before = now;
    this.lend(this.time);
    const on = this.cues.filter(c => this.time >= c.at && this.time < c.end);
    // If one file is late everybody waits, so picture and music stay together.
    const late = on.some(c => { const { el } = this.slots.get(c.id)!; return !el.error && (el.readyState < 3 || el.seeking); });
    if (!late) this.time += dt;
    for (const [i, c] of on.entries()) {
      const { el, level } = this.slots.get(c.id)!, should = c.from + (this.time - c.at) * c.speed, off = el.currentTime - should;
      if (level) level.gain.value = c.gain(this.time);
      if (late) { if (!el.paused) el.pause(); continue; }
      if (Math.abs(off) > DRIFT * Math.max(1, c.speed) && !el.seeking) el.currentTime = should;
      else if (i === 0 && !el.paused) this.time += (off / c.speed) * 0.1;
      if (el.paused && !el.ended) void el.play().catch(() => { el.muted = true; void el.play().catch(() => undefined); });
    }
    this.slots.forEach((s, id) => { if (!on.some(c => c.id === id) && !s.el.paused) s.el.pause(); });
    if (this.time >= end) { this.time = end; this.tell(end, true); this.pause(); return; }
    this.draw();
    this.tell(this.time, true);
    this.frame = requestAnimationFrame(this.tick);
  };
}
