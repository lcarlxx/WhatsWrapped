import { Component, createContext, useContext, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import type { Envelope, RosterEntry } from './types';
import { MissingData, txt } from './lib';
import { ChapterCopy } from './prim';

/* ----------------------------------------------------------------------- */
/* Playback — one clock per stage, owned by the slide                       */
/* ----------------------------------------------------------------------- */

export interface Playback {
  /** true while time is not moving */
  readonly paused: boolean;
  /** ms since the slide appeared (frozen while paused) */
  readonly elapsed: number;
  /** true once the slide is done: reduced motion, `cap` reached, or finished */
  readonly atEnd: boolean;
}

const ClockContext = createContext<{ elapsed: number } | null>(null);

/**
 * A slide's clock.
 *
 * Every JS timer and CSS delay in a slide reads from this one clock, so
 * navigating away cancels all of it at once. While the stage is held (paused)
 * or the viewer asked for reduced motion, the clock is removed entirely and
 * every template renders its END STATE — a paused frame reads as a finished
 * card, never a blank one.
 */
export function StageClock({ paused, reduced, children }: { paused: boolean; reduced: boolean; children: ReactNode }) {
  const live = !paused && !reduced;
  const clock = useTicker(live);
  // A held or reduced frame must read as FINISHED, so the clock reports an
  // elapsed time past every cap. Reporting 0 here left every progress-driven
  // visual (radar shape, bars, meters) frozen at frame zero.
  const value = live ? clock : ENDED;
  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>;
}

const ENDED = { elapsed: Number.MAX_SAFE_INTEGER };

const TICKER_STOP_MS = 3800;
const TICKER_INTERVAL_MS = 60; // Smooth ~16fps JS counters while CSS animations run at native 60fps on GPU

function useTicker(live: boolean): { elapsed: number } | null {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!live) return;
    const t0 = performance.now();
    let lastEmit = 0;
    let raf = 0;
    const step = () => {
      const dt = performance.now() - t0;
      if (dt >= TICKER_STOP_MS) {
        // Snap past every slide's cap so no slide can ever freeze halfway
        setElapsed(Number.MAX_SAFE_INTEGER);
        return;
      }
      if (dt - lastEmit >= TICKER_INTERVAL_MS) {
        lastEmit = dt;
        setElapsed(dt);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  return { elapsed };
}

/** The slide's playback. Outside a stage (gallery thumbnails) it is already done. */
export function usePlayback(cap = 14000): Playback {
  const clock = useContext(ClockContext);
  if (!clock) return { paused: true, elapsed: cap, atEnd: true };
  const atEnd = clock.elapsed >= cap;
  return { paused: false, elapsed: Math.min(clock.elapsed, cap), atEnd };
}

/** Step function over milestones (ms). Paused/end frames return every step. */
export function useSteps(pb: Playback, milestones: number[]): number {
  if (pb.atEnd || pb.paused) return milestones.length;
  let n = 0;
  for (const m of milestones) if (pb.elapsed >= m) n += 1;
  return n;
}

/** 0..1 progress across `ms`. Paused/end frames sit at 1. */
export function useProgress(pb: Playback, ms = 3000): number {
  if (pb.atEnd || pb.paused) return 1;
  return Math.min(1, Math.max(0, pb.elapsed / Math.max(1, ms)));
}

/** Style carrying an entrance delay; dropped only under pause / reduced motion so animations never flicker at cap. */
export function useDelay(pb: Playback, ms: number): { animationDelay?: string } {
  if (pb.paused) return {};
  return { animationDelay: `${Math.round(ms)}ms` };
}

/* ----------------------------------------------------------------------- */
/* Page furniture                                                          */
/* ----------------------------------------------------------------------- */

export function StagePage({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`page ${className}`} style={style}>
      {children}
    </div>
  );
}

/** A quiet label line: sentence case, never a letterspaced tag above a heading. */
export function Trace({ children }: { children: ReactNode }) {
  return <span className="trace">{children}</span>;
}

/** One line of data evidence. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="field-value">{children}</span>
    </div>
  );
}

/** Collapses completely when `empty`, so a missing slot never leaves a hole. */
export function Slot({ children, empty = false, className = '' }: { children: ReactNode; empty?: boolean; className?: string }) {
  if (empty) return null;
  return <div className={`slot ${className}`}>{children}</div>;
}

/* ----------------------------------------------------------------------- */
/* Fallback + boundary                                                      */
/* ----------------------------------------------------------------------- */

export function FallbackSlide({ headline, body, trace }: { headline?: string; body?: string[]; trace?: string }) {
  return (
    <StagePage className="fallback-page">
      <div className="fallback-mark" aria-hidden="true" />
      <ChapterCopy
        copy={{ headline: headline ?? 'Nothing to show here', body: body?.length ? body : ['This part stayed in the drafts.'] }}
        size="l"
      />
      {trace && <p className="fallback-trace">{trace}</p>}
    </StagePage>
  );
}

interface BoundaryProps {
  chapter: Envelope;
  children: ReactNode;
  trace?: string;
}

/** A template that cannot paint anything useful throws MissingData. */
export class SlideBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(err: Error, info: ErrorInfo) {
    if (!(err instanceof MissingData)) {
      // eslint-disable-next-line no-console
      console.error(`[chapter ${this.props.chapter?.id}]`, err, info.componentStack);
    }
  }

  render() {
    const { chapter, children, trace } = this.props;
    if (this.state.failed) {
      return (
        <FallbackSlide
          headline={txt(chapter.copy?.headline) ?? txt(chapter.fallback?.headline) ?? chapter.title}
          body={txt(chapter.fallback?.body?.[0]) ? chapter.fallback?.body : chapter.copy?.body ?? undefined}
          trace={trace}
        />
      );
    }
    return children;
  }
}

export function initialOf(m: RosterEntry | null | undefined): string {
  return m ? m.initials ?? m.name.slice(0, 1) : '?';
}
