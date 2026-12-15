import { useEffect, useState } from 'react';

export interface LocalTrack {
  id: string;
  url: string;
  title: string;
}

const TARGET_VOLUME = 0.36;

function randInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function shuffle<T>(list: readonly T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface MusicSnapshot {
  hasTracks: boolean;
  playing: boolean;
  muted: boolean;
  track: LocalTrack | null;
  count: number;
}

type Listener = (snap: MusicSnapshot) => void;

class LocalMusicPlayer {
  private audio: HTMLAudioElement | null = null;
  private queue: LocalTrack[] = [];
  private idx = 0;
  private playing = false;
  private muted = false;
  private userPaused = false;
  private pausedByVisibility = false;
  private listeners = new Set<Listener>();
  private fadeTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        const el = this.audio;
        if (!el) return;
        if (document.visibilityState === 'hidden') {
          if (!el.paused) {
            this.pausedByVisibility = true;
            el.pause();
          }
        } else if (document.visibilityState === 'visible') {
          if (this.pausedByVisibility && !this.userPaused && !this.muted) {
            this.pausedByVisibility = false;
            el.play().then(() => this.fadeIn(el)).catch(() => {});
          }
        }
      });
    }
  }

  public setLocalFiles(files: File[]): void {
    // Revoke previous object URLs
    for (const t of this.queue) URL.revokeObjectURL(t.url);
    const tracks: LocalTrack[] = files.map((f, i) => ({
      id: `local-${i}-${f.name}`,
      url: URL.createObjectURL(f),
      title: f.name.replace(/\.(mp3|m4a|ogg|wav|aac|flac)$/i, '').replace(/[_-]+/g, ' '),
    }));
    this.queue = shuffle(tracks);
    this.idx = 0;
    this.userPaused = false;
    this.muted = false;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('data-track-id');
    }
    this.playing = false;
    this.emit();
  }

  public clear(): void {
    this.setLocalFiles([]);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.preload = 'metadata';
      el.volume = 0;
      el.addEventListener('ended', () => this.next());
      el.addEventListener('playing', () => {
        this.playing = true;
        this.emit();
      });
      el.addEventListener('pause', () => {
        this.playing = false;
        this.emit();
      });
      this.audio = el;
    }
    return this.audio;
  }

  private fadeIn(el: HTMLAudioElement): void {
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    if (this.muted) {
      el.volume = 0;
      return;
    }
    let step = 0;
    el.volume = 0.04;
    this.fadeTimer = setInterval(() => {
      step++;
      if (!this.audio || this.muted) {
        if (this.fadeTimer) clearInterval(this.fadeTimer);
        return;
      }
      el.volume = Math.min(TARGET_VOLUME, (TARGET_VOLUME * step) / 10);
      if (step >= 10 && this.fadeTimer) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 45);
  }

  public start(): void {
    if (!this.queue.length || this.userPaused || this.muted) return;
    const el = this.ensureAudio();
    if (!el) return;
    const track = this.queue[this.idx];
    if (!track) return;
    if (el.getAttribute('data-track-id') !== track.id) {
      el.setAttribute('data-track-id', track.id);
      el.src = track.url;
      el.load();
    }
    el.muted = false;
    el.play()
      .then(() => {
        this.playing = true;
        this.fadeIn(el);
        this.emit();
      })
      .catch(() => {
        this.playing = false;
        this.emit();
      });
  }

  public toggle(): void {
    if (!this.queue.length) return;
    const el = this.ensureAudio();
    if (!el) return;
    if ((this.playing || !el.paused) && !this.muted) {
      this.userPaused = true;
      this.muted = true;
      el.pause();
      this.playing = false;
      this.emit();
    } else {
      this.userPaused = false;
      this.muted = false;
      this.start();
    }
  }

  public next(): void {
    if (!this.queue.length) return;
    this.userPaused = false;
    this.muted = false;
    if (this.idx + 1 < this.queue.length) {
      this.idx++;
    } else {
      this.queue = shuffle(this.queue);
      this.idx = 0;
    }
    this.start();
    this.emit();
  }

  public getSnapshot(): MusicSnapshot {
    return {
      hasTracks: this.queue.length > 0,
      playing: this.playing,
      muted: this.muted,
      track: this.queue[this.idx] ?? null,
      count: this.queue.length,
    };
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const s = this.getSnapshot();
    for (const fn of this.listeners) fn(s);
  }
}

export const musicPlayer = new LocalMusicPlayer();

export function useBackgroundMusic() {
  const [snap, setSnap] = useState<MusicSnapshot>(() => musicPlayer.getSnapshot());
  useEffect(() => {
    setSnap(musicPlayer.getSnapshot());
    return musicPlayer.subscribe(setSnap);
  }, []);
  return {
    ...snap,
    setLocalFiles: (files: File[]) => musicPlayer.setLocalFiles(files),
    clear: () => musicPlayer.clear(),
    start: () => musicPlayer.start(),
    toggle: () => musicPlayer.toggle(),
    next: () => musicPlayer.next(),
  };
}
