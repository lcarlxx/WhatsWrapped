import { useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Ctx, RosterEntry } from './types';
import { fmt, initialsOf, lines, txt } from './lib';
import { downloadNodeAsPng } from './capture';
import { inkOn } from './palette';
import { usePlayback } from './stage';

/**
 * Shared page furniture for the 9:16 stage.
 *
 * The copy is composed once, here: headline (display face, tight tracking but
 * never past -0.04em), body lines (4.5:1 secondary ink, ~34ch measure), and a
 * footer that carries the chapter's trace. There is never an eyebrow above a
 * heading.
 */

export function ChapterCopy({
  copy,
  size = 'l',
  className = '',
  style,
}: {
  copy: { headline?: string | null; body?: string[] | null };
  size?: 'xl' | 'l' | 'm';
  className?: string;
  style?: CSSProperties;
}) {
  const head = txt(copy.headline);
  const body = lines(copy.body);
  if (!head && !body.length) return null;
  return (
    <div className={`chapter-copy ${className}`} style={style}>
      {head && <h2 className={`headline ${size}`}>{head}</h2>}
      {body.length > 0 && (
        <div className="lede">
          {body.map((l, i) => (
            <p key={i} className="body">
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChapterFoot(_props: { copy: { footnote?: string | null }; trace?: string }) {
  return null;
}

/** Baseline-aligned row of chart labels; empty strings keep the rhythm. */
export function Axis({ items, className = '' }: { items: (string | undefined)[]; className?: string }) {
  if (!items.some((s) => !!s)) return null;
  return (
    <div className={`axis ${className}`} aria-hidden="true">
      {items.map((s, i) => (
        <span key={i}>{s ?? ''}</span>
      ))}
    </div>
  );
}

export function Avatar({
  m,
  size = 40,
  muted = false,
  ring = false,
  style,
}: {
  m: RosterEntry;
  size?: number;
  muted?: boolean;
  ring?: boolean;
  style?: CSSProperties;
}) {
  const fill = m.color ?? '#8a8a8a';
  return (
    <span
      className={`avatar ${ring ? 'ring' : ''} ${muted ? 'muted' : ''}`}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        ['--vc' as string]: fill,
        // The initial is ink on the member's own colour, so its ink is chosen
        // by measurement rather than assumed white. See inkOn() in palette.ts.
        ['--vc-ink' as string]: inkOn(fill),
        ...style,
      }}
    >
      {initialsOf(m)}
    </span>
  );
}

/** A person's name, optionally with avatar, in one aligned row. */
export function Person({
  m,
  size = 'body',
  avatar = 0,
  detail,
  className = '',
}: {
  m: RosterEntry | undefined;
  size?: 'body' | 'small';
  avatar?: number;
  detail?: ReactNode;
  className?: string;
}) {
  if (!m) return null;
  return (
    <span className={`person ${size} ${className}`}>
      {avatar > 0 && <Avatar m={m} size={avatar} />}
      <span className="pname">{m.name}</span>
      {detail !== undefined && <span className="pdetail">{detail}</span>}
    </span>
  );
}

/** A big measured figure, tabular, in the display face. */
export function Figure({
  value,
  suffix,
  label,
  size = 'l',
}: {
  value: string | number;
  suffix?: string;
  label?: string;
  size?: 'xl' | 'l' | 'm';
}) {
  return (
    <div className={`figure ${size}`}>
      <b className="fig">
        {typeof value === 'number' ? fmt(value) : value}
        {suffix ? <i className="fig-suffix">{suffix}</i> : null}
      </b>
      {label && <span className="fig-label">{label}</span>}
    </div>
  );
}

/** A single measured bar: track plus fill. Every list uses this one bar. */
export function Meter({
  ratio,
  accent = false,
  height = 6,
  className = '',
}: {
  ratio: number;
  accent?: boolean;
  height?: number;
  className?: string;
}) {
  const pct = Math.max(0.004, Math.min(1, ratio));
  return (
    <span className={`meter ${accent ? 'accent' : ''} ${className}`} style={{ height }} aria-hidden="true">
      <i style={{ transform: `scaleX(${pct})` }} />
    </span>
  );
}

/** One ranked row: rank, label (over an optional meter), value. */
export function Row({
  rank,
  label,
  value,
  ratio,
  accent = false,
}: {
  rank?: number | string;
  label: ReactNode;
  value?: ReactNode;
  ratio?: number;
  accent?: boolean;
}) {
  return (
    <div className="row">
      <span className="rank">{rank ?? ''}</span>
      <span className="row-bar">
        <span className="rlabel">{label}</span>
        {ratio !== undefined && <Meter ratio={ratio} accent={accent} />}
      </span>
      <span className="rvalue">{value ?? ''}</span>
    </div>
  );
}

/** Authentic WhatsApp chat bubble with staggered `•••` typing-to-pop-in animation. */
export function Sheet({
  text,
  who,
  when,
  kind,
  large = false,
  variant,
  typingDelay = 0,
  noTyping = false,
  replyTo,
  style,
  className = '',
}: {
  text: string;
  who?: ReactNode;
  when?: string;
  kind?: string;
  large?: boolean;
  variant?: 'outgoing' | 'incoming';
  typingDelay?: number;
  noTyping?: boolean;
  replyTo?: { who?: ReactNode; text: string };
  style?: CSSProperties;
  className?: string;
}) {
  const isIncoming = variant === 'incoming' || /\b(ctx-sheet|wa-in|reply-bubble|pile-reply)\b/.test(className);
  const revealAt = Math.min(900, Math.max(240, typingDelay + 340));
  const pb = usePlayback(revealAt + 60);
  const showTyping = !noTyping && !pb.paused && !pb.atEnd && pb.elapsed < revealAt;

  if (showTyping) {
    return (
      <div
        className={`wa-typing-bubble ${isIncoming ? 'wa-in' : 'wa-out'} ${className}`}
        style={style}
        aria-live="polite"
      >
        {who && <span className="wa-typing-who">{who}</span>}
        <span className="wa-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
    );
  }

  return (
    <figure
      className={`sheet-quote wa-bubble ${isIncoming ? 'wa-in' : 'wa-out'} ${className}`}
      style={style}
    >
      <div className="wa-head">
        {who && <span className="wa-sender">{who}</span>}
        {kind && <figcaption className="sheet-kind wa-tag">{kind}</figcaption>}
      </div>
      {replyTo && (
        <div className="wa-quoted">
          {replyTo.who && <span className="wa-quoted-who">{replyTo.who}</span>}
          <p className="wa-quoted-txt">{replyTo.text}</p>
        </div>
      )}
      <blockquote className={large ? 'large' : ''}>{text}</blockquote>
      <div className="wa-foot">
        {when && <time className="wa-time">{when}</time>}
        <span className="wa-ticks" aria-hidden="true">✓✓</span>
      </div>
    </figure>
  );
}

/** Crisp inline interactive cue pill so viewers always know what is tappable or swipeable. */
export function TapCue({
  text,
  icon = 'tap',
}: {
  text: string;
  icon?: 'tap' | 'swipe' | 'scroll';
}) {
  return (
    <span className={`tap-cue cue-${icon}`} aria-hidden="true">
      <svg className="cue-ico" viewBox="0 0 16 16">
        {icon === 'swipe' ? (
          <path d="M2 8h12M5 5 2 8l3 3M11 5l3 3-3 3" />
        ) : icon === 'scroll' ? (
          <path d="M8 2.5v10.5M4.5 9.5 8 13l3.5-3.5" />
        ) : (
          <>
            <circle cx="8" cy="8" r="2.2" />
            <circle cx="8" cy="8" r="5.5" strokeDasharray="2.5 2.5" />
          </>
        )}
      </svg>
      <span>{text}</span>
    </span>
  );
}

/** Blinking WhatsApp-style typing... suspense indicator. */
export function TypingLoader({ label = 'typing' }: { label?: string }) {
  return (
    <div className="typing-pill" role="status" aria-label={label}>
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-txt">{label}…</span>
    </div>
  );
}

/** One-tap PNG export button for standout slides (receipts, posters, cards). */
export function SaveSlideButton({
  targetRef,
  filename,
  bgColor = '#080914',
  label = 'Save PNG',
}: {
  targetRef: RefObject<HTMLElement | null>;
  filename: string;
  bgColor?: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const onSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!targetRef.current || busy) return;
    setBusy(true);
    try {
      const ok = await downloadNodeAsPng(targetRef.current, filename, {
        pixelRatio: 2,
        backgroundColor: bgColor,
      });
      setSaved(ok);
    } catch {
      setSaved(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`btn save-png-btn ${saved ? 'saved' : ''}`}
      data-interactive="1"
      onClick={onSave}
      disabled={busy}
      aria-label={label}
    >
      {busy ? 'Saving…' : saved ? 'Saved ✓' : label}
    </button>
  );
}

/** Downloadable high-res Score Card for interactive quiz/prediction/poll slides (55, 56, 57). */
export function ScoreCard({
  gameTitle,
  groupName = 'WhatsWrapped',
  score,
  total,
  results,
  verdict,
  viewer,
  year = new Date().getFullYear(),
  filename,
}: {
  gameTitle: string;
  groupName?: string;
  score: number;
  total: number;
  results: boolean[];
  verdict: string;
  viewer: RosterEntry | null;
  year?: number;
  filename: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const pct = Math.round((score / Math.max(1, total)) * 100);
  const tier =
    pct === 100
      ? 'GC HISTORIAN'
      : pct >= 75
        ? 'LOCKED IN'
        : pct >= 50
          ? 'CASUAL READER'
          : 'MUTE BUTTON USER';

  const downloadCard = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!cardRef.current || busy) return;
    setBusy(true);
    setSaved(false);
    try {
      const ok = await downloadNodeAsPng(cardRef.current, filename, {
        pixelRatio: 2,
        backgroundColor: '#0A0B18',
      });
      setSaved(ok);
    } catch {
      setSaved(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="score-card-wrap" data-interactive="1" onClick={(e) => e.stopPropagation()}>
      <div className="score-card" ref={cardRef}>
        <div className="sc-halftone" aria-hidden="true" />
        <div className="sc-top">
          <span>{groupName.toUpperCase()} · {year}</span>
          <span className="sc-tier">{tier}</span>
        </div>
        <div className="sc-player">
          {viewer ? <Avatar m={viewer} size={36} ring /> : null}
          <div className="sc-player-meta">
            <b>{viewer?.name ?? 'Guest Player'}</b>
            <span>{gameTitle}</span>
          </div>
        </div>
        <div className="sc-score-row">
          <strong className="sc-big">
            {score}
            <i>/{total}</i>
          </strong>
          <span className="sc-pct">{pct}%</span>
        </div>
        <p className="sc-verdict">{verdict}</p>
        {results.length > 0 && (
          <div className="sc-trail" aria-label={`Round results: ${score} right of ${total}`}>
            {results.map((ok, idx) => (
              <span key={idx} className={`sc-dot ${ok ? 'ok' : 'miss'}`}>
                {ok ? '✓' : '✗'}
              </span>
            ))}
          </div>
        )}
        <div className="sc-foot">
          <span>WHATSWRAPPED</span>
          <span>VERIFIED SCORE</span>
        </div>
      </div>
      <button type="button" className="btn primary sc-download-btn" onClick={downloadCard} disabled={busy}>
        {busy ? 'Rendering PNG…' : saved ? 'Score Card Saved ✓' : 'Download Score Card (PNG)'}
      </button>
    </div>
  );
}

export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** A smoothly drawn polyline/area path from values in 0..1. */
export function linePath(values: number[], w: number, h: number, close = false): string {
  if (!values.length) return '';
  const n = values.length;
  const step = n > 1 ? w / (n - 1) : 0;
  const pts = values.map((v, i) => [i * step, h - clamp01(v) * h] as const);
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  if (close) d += ` L${w},${h} L0,${h} Z`;
  return d;
}

export function ScreenReader({ children }: { children: ReactNode }) {
  return <p className="sr-only">{children}</p>;
}

/** Quote text, guarded by the privacy gate, with its author and time. */
export function quoteBody(q: { text?: string; author?: string; ts?: string }): { text: string; who: ReactNode; when?: string } {
  return {
    text: txt(q.text) ?? '',
    who: txt(q.author) ? <span className="qwho">{q.author}</span> : undefined,
    when: txt(q.ts)?.replace('T', ' ').slice(0, 16),
  };
}

export type { Ctx };
