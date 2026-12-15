import { useEffect } from 'react';
import type { RosterEntry, Wrapped } from './types';
import { fmt, num, txt } from './lib';
import { Avatar } from './prim';
import { TopoField } from './backdrop';

interface UnwrapCoverProps {
  wrapped: Wrapped;
  viewer: RosterEntry | null;
  reduced: boolean;
  hasMusic: boolean;
  musicPlaying: boolean;
  musicLabel: string;
  onSelectViewer: (id: string | null) => void;
  onToggleReduced: () => void;
  onToggleMusic: () => void;
  onUnwrap: () => void;
  onOpenGallery: () => void;
  onChangeChat: () => void;
}

export function UnwrapCover({
  wrapped,
  viewer,
  reduced,
  hasMusic,
  musicPlaying,
  musicLabel,
  onSelectViewer,
  onToggleReduced,
  onToggleMusic,
  onUnwrap,
  onOpenGallery,
  onChangeChat,
}: UnwrapCoverProps) {
  const groupName = wrapped.meta?.group_name || 'Group Chat';
  const year = wrapped.meta?.year ?? new Date().getFullYear();
  const yearLabel = wrapped.meta?.year_label || String(year);
  const counts = (wrapped.meta?.counts ?? {}) as Record<string, unknown>;
  const scaleCh = wrapped.chapters.find((c) => c.id === 'scale');
  const msgCount =
    num(counts.messages) ??
    num(scaleCh?.data?.counts?.messages) ??
    wrapped.roster.reduce((acc, m) => acc + (num(m.messages) ?? 0), 0);
  const daysCount = num(counts.days) ?? num(scaleCh?.data?.counts?.days) ?? 1;
  const windowStart = txt(wrapped.meta?.window_start)?.slice(0, 7);
  const windowEnd = txt(wrapped.meta?.window_end)?.slice(0, 7);

  useEffect(() => {
    const target = (e: KeyboardEvent) => e.target as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      const t = target(e);
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON')) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onUnwrap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onUnwrap]);

  return (
    <div className={`cover-root ${reduced ? 'reduced-motion' : ''}`}>
      <div className="cover-bg" aria-hidden="true">
        <div className="aura-layer cover-auras">
          <span className="aura-orb aura-orb-1" />
          <span className="aura-orb aura-orb-2" />
        </div>
        <TopoField variant="canvas" />
        <div className="act-grain" />
        <div className="cover-rule" />
      </div>

      <header className="cover-nav">
        <div className="cover-brand">
          <button type="button" className="btn ghost" onClick={onChangeChat} title="Upload another WhatsApp chat">
            ← New chat
          </button>
          <span className="cover-meta">
            {groupName} · {windowStart && windowEnd ? `${windowStart} — ${windowEnd}` : yearLabel}
          </span>
        </div>
        <div className="chrome-right">
          {hasMusic && (
            <button
              type="button"
              className={`icon-btn music-btn ${musicPlaying ? 'is-playing' : ''}`}
              data-music-control="1"
              onClick={onToggleMusic}
              aria-pressed={musicPlaying}
              aria-label={musicPlaying ? `Mute music (${musicLabel})` : `Play music (${musicLabel})`}
              title={musicPlaying ? `Playing: ${musicLabel}` : `Play soundtrack`}
            >
              {musicPlaying ? 'Music on' : 'Music'}
            </button>
          )}
          <button
            type="button"
            className={`icon-btn ${reduced ? 'active' : ''}`}
            onClick={onToggleReduced}
            aria-pressed={reduced}
            aria-label={reduced ? 'Motion off. Turn motion on' : 'Motion on. Turn motion off'}
            title={reduced ? 'Motion off' : 'Motion on'}
          >
            {reduced ? 'Motion off' : 'Motion on'}
          </button>
          <button type="button" className="btn ghost" onClick={onOpenGallery}>
            All {wrapped.chapters.length} slides
          </button>
        </div>
      </header>

      <main className="cover-main">
        <div className="cover-hero">
          <p className="cover-trace">A year in a group chat</p>
          <h1 className="cover-lockup" aria-label={`${groupName} Wrapped ${yearLabel}`}>
            <span className="cover-name">{groupName}</span>
            <span className="cover-year">{yearLabel}</span>
          </h1>
          <p className="cover-sub">
            {wrapped.roster.length} people, {fmt(daysCount)} active days, one long scroll. The numbers first, then the
            receipts.
          </p>
          <div className="cover-ctas">
            <button type="button" className="unwrap-btn" onClick={onUnwrap}>
              <span>{viewer ? `Unwrap as ${viewer.name}` : `Unwrap ${yearLabel}`}</span>
              <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 8h10.5M9 4l4 4-4 4" />
              </svg>
            </button>
            <button type="button" className="btn ghost" onClick={onOpenGallery}>
              Browse all {wrapped.chapters.length}
            </button>
          </div>
          <dl className="cover-metrics" aria-label="Chat overview">
            <div>
              <dt>Messages</dt>
              <dd>{fmt(msgCount)}</dd>
            </div>
            <div>
              <dt>People</dt>
              <dd>{fmt(wrapped.roster.length)}</dd>
            </div>
            <div>
              <dt>Active days</dt>
              <dd>{fmt(daysCount)}</dd>
            </div>
          </dl>
        </div>

        <aside className="cover-cast" aria-label="Personalise the story">
          <div className="cover-cast-head">
            <h2 className="cover-cast-title">Who&apos;s opening this?</h2>
            {viewer ? (
              <button type="button" className="text-link" onClick={() => onSelectViewer('guest')}>
                Watch as guest
              </button>
            ) : (
              <span className="cover-cast-hint">Tap your name, or just watch</span>
            )}
          </div>
          <div className="cover-roster" role="listbox" aria-label="Choose yourself">
            {wrapped.roster.map((m) => {
              const on = viewer?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className={`cast-pill ${on ? 'on' : ''}`}
                  style={{ ['--vc' as string]: m.color ?? '#8a8a8a' }}
                  onClick={() => onSelectViewer(m.id)}
                >
                  <Avatar m={m} size={24} />
                  <span>{m.name}</span>
                </button>
              );
            })}
          </div>
          <p className="cover-note">Swipe or tap sides to flip slides · hold to pause · 100% local in your browser.</p>
        </aside>
      </main>

      <footer className="cover-foot-row">
        <span>WhatsWrapped · {groupName}</span>
        <span>Zero servers. Just receipts.</span>
      </footer>
    </div>
  );
}
