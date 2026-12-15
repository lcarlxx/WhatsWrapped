import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Ctx, Envelope, Part, RosterEntry, Wrapped } from './types';
import { PARTS } from './types';
import { fmt, fmtHour, normaliseParts, num, resolveChapter, txt } from './lib';
import { PART_LABELS, paletteFor } from './palette';
import { useReducedMotion, useSeenChapters, useViewerId } from './store';
import { Avatar } from './prim';
import { FallbackSlide, SlideBoundary, StageClock } from './stage';
import { ACT_META, ActBackdrop, ActBumper, TopoField } from './backdrop';
import { UnwrapCover } from './landing';
import { UploadStudio } from './UploadStudio';
import { TEMPLATES } from './templates';
import { useBackgroundMusic } from './music';
import { downloadNodeAsPng } from './capture';

const SCROLLABLE_SELECTOR =
  '.wa-feed, .wa-scroll, .exp-scroll-col, .pile-list, .receipt-list, .wait-list, .takes-scroll, .night-list, .deleted-regrets, .exit-list, .credits-roll, .simp-pairs-list, .room-picker, .dev-letter-body, [data-scrollable="1"]';

function SaveGalleryIcon({ saved }: { saved: boolean }) {
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      {saved ? (
        <path d="M3 8.5 6.4 11.8 13.2 4.6" />
      ) : (
        <>
          <path d="M8 2.4v7.4M4.8 6.8 8 10l3.2-3.2" />
          <path d="M2.6 11.4v1.6a1 1 0 0 0 1 1h8.8a1 1 0 0 0 1-1v-1.6" />
        </>
      )}
    </svg>
  );
}

function MusicIcon({ playing }: { playing: boolean }) {
  if (playing) {
    return (
      <span className="music-eq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    );
  }
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6.5 11.8V4.2l6-1.2v7.2" />
      <circle cx="4.8" cy="11.8" r="1.7" />
      <circle cx="10.8" cy="10.3" r="1.7" />
      <path d="M2.5 2.5l11 11" />
    </svg>
  );
}

function NextTrackIcon() {
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.2 4.2 8.8 8l-5.6 3.8V4.2ZM9.4 4.2 13 8l-3.6 3.8V4.2Z" />
      <path d="M13.2 4.2v7.6" />
    </svg>
  );
}

function MotionIcon({ reduced }: { reduced: boolean }) {
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      {reduced ? <path d="M3 8h10" /> : <path d="M2 8h9M8.4 4.4 12 8l-3.6 3.6" />}
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function renderChapterSlide(chapter: Envelope, viewerId: string | null, ctx: Ctx) {
  const resolved = resolveChapter(chapter, viewerId);
  const Comp = TEMPLATES[resolved.template] ?? TEMPLATES.fallback;
  if (resolved.template === 'fallback' || resolved.isGuestPersonal) {
    return (
      <FallbackSlide
        headline={resolved.copy.headline ?? chapter.title}
        body={resolved.copy.body ?? chapter.fallback?.body}
        trace={ctx.preview ? undefined : chapter.title}
      />
    );
  }
  return (
    <SlideBoundary
      key={`${chapter.id}-${resolved.template}`}
      chapter={chapter}
      trace={ctx.preview ? undefined : chapter.title}
    >
      <Comp chapter={chapter} data={resolved.data} copy={resolved.copy} ctx={ctx} quotesAllowed={resolved.quotesAllowed} />
    </SlideBoundary>
  );
}

function paletteVars(pal: ReturnType<typeof paletteFor>): React.CSSProperties {
  return {
    background: pal.bg,
    color: pal.fg,
    ['--bg' as string]: pal.bg,
    ['--surface' as string]: pal.surface,
    ['--surface-2' as string]: pal.surface2,
    ['--fg' as string]: pal.fg,
    ['--muted' as string]: pal.muted,
    ['--accent' as string]: pal.accent,
    ['--on-accent' as string]: pal.onAccent,
    ['--hair' as string]: pal.hair,
    ['--accent-2' as string]: pal.second,
    ['--on-accent-2' as string]: pal.onSecond,
    ['--halftone' as string]: pal.halftone,
    ['--wash' as string]: pal.wash,
    ['--ink' as string]: pal.paper ? '#14110D' : '#05050A',
  };
}

function GalleryView({
  wrapped,
  byId,
  reduced,
  seenIds,
  onToggleReduced,
  onOpenSlide,
  onChangeChat,
}: {
  wrapped: Wrapped;
  byId: Record<string, RosterEntry>;
  reduced: boolean;
  seenIds: Set<string>;
  onToggleReduced: () => void;
  onOpenSlide: (index: number, viewerId: string | null) => void;
  onChangeChat: () => void;
}) {
  const [viewerId, setViewerId] = useState<string | null>(wrapped.roster[0]?.id ?? null);
  const [partFilter, setPartFilter] = useState<Part | 'all'>('all');
  const viewer = viewerId && viewerId !== 'guest' ? byId[viewerId] ?? null : null;
  const groupName = wrapped.meta?.group_name || 'Group Chat';

  const ctx: Ctx = useMemo(
    () => ({
      roster: wrapped.roster,
      byId,
      viewer,
      guest: !viewer,
      reduced: true,
      paused: true,
      audience: 'group',
      meta: wrapped.meta ?? {},
      setViewer: (id) => setViewerId(id),
      next: () => undefined,
      preview: true,
    }),
    [wrapped.roster, wrapped.meta, byId, viewer]
  );

  const visible =
    partFilter === 'all' ? wrapped.chapters : wrapped.chapters.filter((c) => c.part === partFilter);

  return (
    <div className="gallery-root">
      <header className="gallery-bar">
        <div className="gallery-brand">
          <b>{groupName} · gallery</b>
          <span className="tiny">{wrapped.chapters.length} chapters · WhatsWrapped</span>
        </div>
        <div className="gallery-controls">
          <label className="gal-select">
            <span>Viewer</span>
            <select value={viewerId ?? 'guest'} onChange={(e) => setViewerId(e.target.value === 'guest' ? null : e.target.value)}>
              <option value="guest">Guest mode</option>
              {wrapped.roster.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="gal-select">
            <span>Part</span>
            <select value={partFilter} onChange={(e) => setPartFilter(e.target.value as Part | 'all')}>
              <option value="all">All parts ({wrapped.chapters.length})</option>
              {PARTS.map((p) => (
                <option key={p} value={p}>
                  {PART_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn ghost" onClick={onToggleReduced}>
            {reduced ? 'Motion off' : 'Motion on'}
          </button>
          <button type="button" className="btn ghost" onClick={onChangeChat}>
            New chat
          </button>
          <button type="button" className="btn primary" onClick={() => onOpenSlide(0, viewerId)}>
            Story mode
          </button>
        </div>
      </header>

      <main className="gallery-grid">
        {visible.map((ch) => {
          const pal = paletteFor(ch.part);
          const chIdx = wrapped.chapters.findIndex((c) => c.id === ch.id);
          return (
            <article key={ch.id} className="gal-item">
              <div className="gal-meta">
                <span className="tiny">
                  {ch.index} · {ch.title}
                </span>
                <div className="gal-badges">
                  {seenIds.has(ch.id) && <span className="badge">seen</span>}
                  <button type="button" className="badge open-btn" onClick={() => onOpenSlide(chIdx, viewer?.id ?? null)}>
                    Open
                  </button>
                </div>
              </div>
              <div className="gal-frame" style={paletteVars(pal)}>
                <div className="gal-scale">
                  <ActBackdrop part={ch.part} viewer={viewer} chapterId={ch.id} />
                  <StageClock paused reduced>
                    {renderChapterSlide(ch, viewer?.id ?? null, ctx)}
                  </StageClock>
                </div>
              </div>
            </article>
          );
        })}
      </main>
    </div>
  );
}

export default function App() {
  const [wrapped, setWrapped] = useState<Wrapped | null>(null);
  const [gallery, setGallery] = useState(false);
  const [showCover, setShowCover] = useState(true);
  const [idx, setIdx] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const [navDir, setNavDir] = useState<'next' | 'prev'>('next');
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [viewerId, setViewerId] = useViewerId(false);
  const [reduced, setReduced] = useReducedMotion(false);
  const [seenIds, markSeen] = useSeenChapters();
  const music = useBackgroundMusic();
  const musicActive = music.playing && !music.muted;
  const musicLabel = music.track?.title ?? 'Local soundtrack';

  const [bumperPart, setBumperPart] = useState<Part | null>(null);
  const [paused, setPaused] = useState(false);
  const [savingSlide, setSavingSlide] = useState(false);
  const [savedSlide, setSavedSlide] = useState(false);
  const [canScrollMore, setCanScrollMore] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLElement | null>(null);
  const scrollTargetRef = useRef<HTMLElement | null>(null);
  const prevPartRef = useRef<Part | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldRef = useRef(false);
  const scrolledRef = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const byId = useMemo(() => {
    const map: Record<string, RosterEntry> = {};
    for (const m of wrapped?.roster ?? []) map[m.id] = m;
    return map;
  }, [wrapped?.roster]);

  const chapters = useMemo(() => normaliseParts(wrapped?.chapters ?? []), [wrapped?.chapters]);
  const total = chapters.length;
  const safeIdx = Math.min(Math.max(idx, 0), Math.max(0, total - 1));
  const chapter = chapters[safeIdx];
  const viewer = viewerId && viewerId !== 'guest' ? byId[viewerId] ?? null : null;
  const guest = !viewer;
  const groupName = wrapped?.meta?.group_name || 'Group Chat';

  const handleNewChat = useCallback(() => {
    setWrapped(null);
    setShowCover(true);
    setGallery(false);
    setIdx(0);
    setMenuOpen(false);
    setPickerOpen(false);
    setViewerId(null);
    prevPartRef.current = null;
  }, [setViewerId]);

  const goNext = useCallback(() => {
    setNavDir('next');
    setIdx((i) => {
      const nxt = Math.min(Math.max(0, total - 1), i + 1);
      if (nxt !== i) setPulseKey((k) => k + 1);
      return nxt;
    });
  }, [total]);

  const goPrev = useCallback(() => {
    setNavDir('prev');
    setIdx((i) => {
      const prev = Math.max(0, i - 1);
      if (prev !== i) setPulseKey((k) => k + 1);
      return prev;
    });
  }, []);

  const jumpTo = useCallback(
    (target: number) => {
      setIdx((curr) => {
        const clamped = Math.min(Math.max(0, total - 1), Math.max(0, target));
        setNavDir(clamped >= curr ? 'next' : 'prev');
        return clamped;
      });
      setShowCover(false);
      setGallery(false);
      setPulseKey((k) => k + 1);
    },
    [total]
  );

  const handleSaveCurrentSlide = useCallback(async () => {
    if (!stageRef.current || !chapter || savingSlide) return;
    setSavingSlide(true);
    setSavedSlide(false);
    try {
      const node = stageRef.current;
      const filter = (el: HTMLElement) => {
        if (!el || !el.classList) return true;
        return !(
          el.classList.contains('top-chrome') ||
          el.classList.contains('stage-nav') ||
          el.classList.contains('pause-pill') ||
          el.classList.contains('first-hint') ||
          el.classList.contains('sheet-wrap') ||
          el.classList.contains('bump') ||
          el.classList.contains('save-toast') ||
          el.classList.contains('scroll-cue-pill') ||
          el.classList.contains('act-sparks') ||
          el.classList.contains('tx-burst') ||
          el.classList.contains('act-orbit-rings') ||
          el.classList.contains('act-beam') ||
          el.classList.contains('act-grain') ||
          el.classList.contains('topo')
        );
      };
      const palNow = paletteFor(chapter.part);
      const slug = groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'whatswrapped';
      const filename = `${slug}-${String(chapter.index).padStart(2, '0')}-${chapter.id}.png`;
      const ok = await downloadNodeAsPng(node, filename, {
        pixelRatio: 1.75,
        backgroundColor: palNow.bg,
        filter,
      });
      if (!ok) throw new Error('capture failed');
      setSavedSlide(true);
      setTimeout(() => setSavedSlide(false), 2200);
    } catch {
      setSavedSlide(false);
    } finally {
      setSavingSlide(false);
    }
  }, [chapter, groupName, savingSlide]);

  useEffect(() => {
    if (safeIdx > 0 && !hintDismissed) setHintDismissed(true);
  }, [safeIdx, hintDismissed]);

  useEffect(() => {
    if (!wrapped || gallery || showCover) {
      setCanScrollMore(false);
      return;
    }
    let cleanupScroll: (() => void) | null = null;
    const bind = () => {
      if (cleanupScroll) {
        cleanupScroll();
        cleanupScroll = null;
      }
      const root = bodyRef.current;
      if (!root) {
        setCanScrollMore(false);
        return;
      }
      const candidates = Array.from(root.querySelectorAll<HTMLElement>(SCROLLABLE_SELECTOR));
      const target = candidates.find((el) => el.scrollHeight > el.clientHeight + 28) ?? null;
      scrollTargetRef.current = target;
      if (!target) {
        setCanScrollMore(false);
        return;
      }
      const check = () => {
        const remaining = target.scrollHeight - target.clientHeight - target.scrollTop;
        setCanScrollMore(remaining > 28);
      };
      check();
      target.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      cleanupScroll = () => {
        target.removeEventListener('scroll', check);
        window.removeEventListener('resize', check);
      };
    };
    const t1 = setTimeout(bind, 180);
    const t2 = setTimeout(bind, 650);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      if (cleanupScroll) cleanupScroll();
    };
  }, [wrapped, gallery, showCover, safeIdx, viewerId]);

  useEffect(() => {
    if (!wrapped || gallery || showCover || !chapter) return;
    markSeen(chapter.id);
  }, [wrapped, gallery, showCover, chapter, markSeen]);

  const activePart = chapter?.part ?? null;
  useEffect(() => {
    if (!activePart || gallery || showCover || !wrapped) return;
    if (prevPartRef.current && prevPartRef.current !== activePart) {
      setPulseKey((k) => k + 1);
      setBumperPart(activePart);
      const t = setTimeout(() => setBumperPart(null), reduced ? 500 : 1000);
      prevPartRef.current = activePart;
      return () => clearTimeout(t);
    }
    prevPartRef.current = activePart;
  }, [activePart, gallery, showCover, wrapped, reduced]);

  useEffect(() => {
    if (gallery || showCover || !wrapped || !total) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pickerOpen) setPickerOpen(false);
        else setMenuOpen((o) => !o);
        return;
      }
      if (typing || menuOpen || pickerOpen) return;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) setPaused(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') setPaused(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
    };
  }, [gallery, showCover, wrapped, total, menuOpen, pickerOpen, goNext, goPrev]);

  if (!wrapped || !chapter) {
    return (
      <UploadStudio
        reduced={reduced}
        onToggleReduced={() => setReduced(!reduced)}
        onReady={(w) => {
          setWrapped(w);
          setViewerId(null);
          setIdx(0);
          setShowCover(true);
          setGallery(false);
        }}
      />
    );
  }

  if (gallery) {
    return (
      <GalleryView
        wrapped={wrapped}
        byId={byId}
        reduced={reduced}
        seenIds={seenIds}
        onToggleReduced={() => setReduced(!reduced)}
        onChangeChat={handleNewChat}
        onOpenSlide={(slideIndex, pickedViewer) => {
          if (pickedViewer) setViewerId(pickedViewer);
          setIdx(slideIndex);
          setShowCover(false);
          setGallery(false);
        }}
      />
    );
  }

  if (showCover) {
    return (
      <UnwrapCover
        wrapped={wrapped}
        viewer={viewer}
        reduced={reduced}
        hasMusic={music.hasTracks}
        musicPlaying={musicActive}
        musicLabel={musicLabel}
        onSelectViewer={(id) => {
          setViewerId(id);
          music.start();
        }}
        onToggleReduced={() => setReduced(!reduced)}
        onToggleMusic={() => music.toggle()}
        onUnwrap={() => {
          music.start();
          setShowCover(false);
          setPulseKey((k) => k + 1);
        }}
        onOpenGallery={() => {
          setShowCover(false);
          setGallery(true);
        }}
        onChangeChat={handleNewChat}
      />
    );
  }

  const pal = paletteFor(chapter.part);
  const motionPaused = paused || reduced;

  const ctx: Ctx = {
    roster: wrapped.roster,
    byId,
    viewer,
    guest,
    reduced,
    paused: motionPaused,
    audience: 'group',
    meta: wrapped.meta ?? {},
    setViewer: (id) => setViewerId(id),
    next: goNext,
    openPicker: () => setPickerOpen(true),
    goCover: () => {
      setShowCover(true);
      setIdx(0);
    },
    goUpload: handleNewChat,
    preview: false,
  };

  const interactive = (target: EventTarget | null) =>
    !!(target as HTMLElement | null)?.closest(
      `button, a, input, textarea, select, [data-interactive="1"], ${SCROLLABLE_SELECTOR}`
    );

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (heldRef.current || scrolledRef.current) {
      heldRef.current = false;
      scrolledRef.current = false;
      return;
    }
    if (menuOpen || pickerOpen) return;
    if (interactive(e.target)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.3) goPrev();
    else goNext();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (interactive(e.target)) return;
    heldRef.current = false;
    scrolledRef.current = false;
    holdTimerRef.current = setTimeout(() => {
      heldRef.current = true;
      setPaused(true);
    }, 280);
  };

  const handlePointerEnd = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (paused) setPaused(false);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    scrolledRef.current = false;
    if (t) touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStart.current) return;
    const t = e.touches[0];
    if (!t) return;
    if (Math.abs(t.clientY - touchStart.current.y) > 8) {
      scrolledRef.current = true;
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStart.current || menuOpen || pickerOpen) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dy) > 12) scrolledRef.current = true;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const grouped = PARTS.map((part) => ({
    part,
    label: PART_LABELS[part],
    items: chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.part === part),
  })).filter((g) => g.items.length > 0);

  const personalStartIdx = chapters.findIndex((c) => c.part === 'personal');
  const shareCardIdx = chapters.findIndex((c) => c.id === 'your_card');
  const twinCh = chapters.find((c) => c.id === 'chat_twin');
  const viewerTwinId = viewer ? txt(twinCh?.data?.by_member?.[viewer.id]?.twin) : undefined;
  const viewerTwinName = viewerTwinId ? byId[viewerTwinId]?.name : undefined;
  const actMeta = ACT_META[chapter.part];

  return (
    <div className={`backdrop part-${chapter.part} ${reduced ? 'reduced-motion' : ''}`} style={paletteVars(pal)}>
      <div className="web-canvas-bg" aria-hidden="true">
        <div className="web-canvas-glow" />
        <TopoField pulseKey={pulseKey} variant="canvas" />
        <div className="act-grain" />
      </div>

      <aside className="rail rail-left" aria-label="Story navigation">
        <button type="button" className="rail-brand" onClick={() => setShowCover(true)} title="Back to cover">
          <b className="rail-logo">
            {groupName} <span className="rail-year">{wrapped.meta?.year_label ?? wrapped.meta?.year ?? ''}</span>
          </b>
          <span className="rail-muted">← cover</span>
        </button>

        <nav className="act-nav" aria-label="Parts">
          {grouped.map((g) => {
            const active = g.part === chapter.part;
            const done = g.items[g.items.length - 1].i < safeIdx;
            return (
              <button
                key={g.part}
                type="button"
                className={`act-nav-item ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                onClick={() => jumpTo(g.items[0].i)}
                aria-current={active ? 'location' : undefined}
              >
                <span className="act-dot" aria-hidden="true" />
                <span className="act-nav-text">
                  <b>{g.label}</b>
                </span>
                <span className="act-cnt">{g.items.length}</span>
              </button>
            );
          })}
        </nav>

        <div className="rail-keys">
          <span>hold to pause</span>
          <span>← → to step</span>
          <span>Space to hold</span>
          <span>Esc for chapters</span>
        </div>
      </aside>

      <div
        ref={stageRef}
        className={`stage-shell kinetic-ink part-${chapter.part} ${pal.paper ? 'paper' : 'ink'} ${motionPaused ? 'is-paused' : ''}`}
        style={paletteVars(pal)}
        onClick={handleStageClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <ActBackdrop part={chapter.part} viewer={viewer} pulseKey={pulseKey} chapterId={chapter.id} direction={navDir} />
        <ActBumper part={bumperPart ?? chapter.part} visible={!!bumperPart} />
        {paused && (
          <div className="pause-pill" aria-live="polite">
            Paused
          </div>
        )}
        {savedSlide && (
          <div className="save-toast" role="status" aria-live="polite">
            Saved PNG ✓
          </div>
        )}
        {safeIdx === 0 && !hintDismissed && !paused && !menuOpen && !pickerOpen && !canScrollMore && (
          <button
            type="button"
            className="first-hint"
            data-interactive="1"
            onClick={(e) => {
              e.stopPropagation();
              setHintDismissed(true);
            }}
          >
            ← Swipe or tap sides · Hold to pause
          </button>
        )}
        {canScrollMore && !paused && !menuOpen && !pickerOpen && (
          <button
            type="button"
            className="scroll-cue-pill"
            data-interactive="1"
            onClick={(e) => {
              e.stopPropagation();
              scrollTargetRef.current?.scrollBy({ top: 260, behavior: 'smooth' });
            }}
            aria-label="Scroll down for more"
          >
            <svg className="cue-ico" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 2.5v10.5M4.5 9.5 8 13l3.5-3.5" />
            </svg>
            <span>Scroll for more</span>
          </button>
        )}

        <header className="top-chrome" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <nav className="progress-bar" aria-label="Chapter progress">
            {chapters.map((c, i) => (
              <button
                type="button"
                key={c.id}
                className={`pseg ${i < safeIdx ? 'done' : i === safeIdx ? 'now' : ''} ${seenIds.has(c.id) ? 'seen' : ''}`}
                onClick={() => {
                  setNavDir(i >= safeIdx ? 'next' : 'prev');
                  setIdx(i);
                  setPulseKey((k) => k + 1);
                }}
                aria-label={`Chapter ${c.index}: ${c.title}`}
                aria-current={i === safeIdx ? 'step' : undefined}
              />
            ))}
          </nav>

          <div className="chrome-row">
            <button type="button" className="viewer-chip" onClick={() => setPickerOpen(true)} aria-label="Switch viewer">
              {viewer ? (
                <>
                  <Avatar m={viewer} size={22} />
                  <span className="viewer-chip-name">{viewer.name}</span>
                  <span className="chip-caret" aria-hidden="true">▾</span>
                </>
              ) : (
                <>
                  <span className="viewer-chip-name">Pick your name</span>
                  <span className="chip-caret" aria-hidden="true">▾</span>
                </>
              )}
            </button>

            <div className="chrome-right">
              <button
                type="button"
                className={`save-gallery-btn ${savedSlide ? 'saved' : ''}`}
                onClick={handleSaveCurrentSlide}
                disabled={savingSlide}
                aria-label="Save current card as PNG"
                title="Download this slide as PNG"
              >
                <SaveGalleryIcon saved={savedSlide} />
                <span>{savingSlide ? 'Saving…' : savedSlide ? 'Saved' : 'Save'}</span>
              </button>
              {music.hasTracks && (
                <button
                  type="button"
                  className={`icon-btn music-btn ${musicActive ? 'is-playing' : ''}`}
                  data-music-control="1"
                  onClick={() => music.toggle()}
                  aria-pressed={musicActive}
                  aria-label={musicActive ? `Mute music (${musicLabel})` : `Play music (${musicLabel})`}
                  title={musicActive ? `Playing: ${musicLabel}` : `Play soundtrack`}
                >
                  <MusicIcon playing={musicActive} />
                </button>
              )}
              <button
                type="button"
                className={`icon-btn ${reduced ? 'active' : ''}`}
                onClick={() => setReduced(!reduced)}
                aria-pressed={reduced}
                aria-label={reduced ? 'Motion off. Turn motion on' : 'Motion on. Turn motion off'}
                title={reduced ? 'Motion off' : 'Motion on'}
              >
                <MotionIcon reduced={reduced} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setMenuOpen(true)}
                aria-label="Open chapter menu"
                title="Chapters (Esc)"
              >
                <MenuIcon />
              </button>
            </div>
          </div>
        </header>

        <main ref={bodyRef} className={`stage-body dir-${navDir}`} key={`${chapter.id}-${viewer?.id ?? 'guest'}`}>
          <StageClock paused={motionPaused} reduced={reduced}>
            {renderChapterSlide({ ...chapter, seen: seenIds.has(chapter.id) }, viewer?.id ?? null, ctx)}
          </StageClock>
        </main>

        <footer className="stage-nav" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <div className="nav-dock">
            <button type="button" className="nav-pill prev" onClick={goPrev} disabled={safeIdx === 0} aria-label="Previous chapter">
              <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M12.5 8H3.8M7.4 4.4 3.8 8l3.6 3.6" />
              </svg>
              <span>Prev</span>
            </button>
            <button type="button" className="nav-center" onClick={() => setMenuOpen(true)} aria-label="Open chapter list">
              <span className="nav-count">
                {String(chapter.index).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
              <span className="nav-part">{PART_LABELS[chapter.part]} ▾</span>
            </button>
            <button type="button" className="nav-pill next" onClick={goNext} disabled={safeIdx === total - 1} aria-label="Next chapter">
              <span>Next</span>
              <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.5 8h8.7M8.6 4.4 12.2 8l-3.6 3.6" />
              </svg>
            </button>
          </div>
        </footer>

        {menuOpen && (
          <div
            className="sheet-wrap"
            role="dialog"
            aria-modal="true"
            aria-label="All chapters"
            data-interactive="1"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setMenuOpen(false);
            }}
          >
            <div className="sheet">
              <div className="sheet-grip" aria-hidden="true" />
              <div className="sheet-head">
                <h3>Chapters · {total}</h3>
                <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                  <CloseIcon />
                </button>
              </div>
              <div className="sheet-scroll" onClick={(e) => e.stopPropagation()}>
                {grouped.map((g) => (
                  <section key={g.part} className="menu-group">
                    <h4 className="menu-group-title">{g.label}</h4>
                    <div className="menu-list">
                      {g.items.map(({ c, i }) => (
                        <button
                          type="button"
                          key={c.id}
                          className={`menu-row ${i === safeIdx ? 'now' : ''}`}
                          onClick={() => {
                            setNavDir(i >= safeIdx ? 'next' : 'prev');
                            setIdx(i);
                            setPulseKey((k) => k + 1);
                            setMenuOpen(false);
                          }}
                        >
                          <span className="idx">{String(c.index).padStart(2, '0')}</span>
                          <span className="menu-title">{c.title}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              {music.hasTracks && (
                <div className="sheet-music" data-music-control="1">
                  <div className="sheet-music-info">
                    <span className="sheet-music-kicker">{musicActive ? 'Now playing · shuffled' : 'Soundtrack paused'}</span>
                    <b className="sheet-music-track">{musicLabel}</b>
                  </div>
                  <div className="sheet-music-btns">
                    <button type="button" className={`icon-btn music-btn ${musicActive ? 'is-playing' : ''}`} onClick={() => music.toggle()} aria-label={musicActive ? 'Pause music' : 'Play music'}>
                      <MusicIcon playing={musicActive} />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => music.next()} aria-label="Next song">
                      <NextTrackIcon />
                    </button>
                  </div>
                </div>
              )}
              <div className="sheet-foot">
                <button type="button" className="btn ghost" onClick={() => { setMenuOpen(false); setShowCover(true); }}>
                  ← Cover
                </button>
                <button type="button" className="btn ghost" onClick={handleNewChat}>
                  New chat
                </button>
                <button type="button" className="btn ghost" onClick={() => { setMenuOpen(false); setGallery(true); }}>
                  Gallery
                </button>
              </div>
            </div>
          </div>
        )}

        {pickerOpen && (
          <div
            className="sheet-wrap"
            role="dialog"
            aria-modal="true"
            aria-label="Choose viewer"
            data-interactive="1"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setPickerOpen(false);
            }}
          >
            <div className="sheet">
              <div className="sheet-grip" aria-hidden="true" />
              <div className="sheet-head">
                <h3>Who are you?</h3>
                <button type="button" className="icon-btn" onClick={() => setPickerOpen(false)} aria-label="Close viewer picker">
                  <CloseIcon />
                </button>
              </div>
              <div className="sheet-scroll" onClick={(e) => e.stopPropagation()}>
                <div className="picker compact">
                  {wrapped.roster.map((m) => {
                    const on = viewer?.id === m.id;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        className={`tile ${on ? 'on' : ''}`}
                        onClick={() => {
                          setViewerId(m.id);
                          setPickerOpen(false);
                        }}
                      >
                        <Avatar m={m} size={40} />
                        <span className="tn">{m.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sheet-foot">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setViewerId('guest');
                    setPickerOpen(false);
                  }}
                >
                  Watch as guest
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <aside className="rail rail-right" aria-label="Viewer passport">
        <div className="passport-card">
          <div className="passport-top">
            <span>{groupName} · {wrapped.meta?.year_label ?? wrapped.meta?.year ?? ''}</span>
            <span>local</span>
          </div>

          {viewer ? (
            <>
              <div className="passport-who">
                <Avatar m={viewer} size={44} />
                <div>
                  <b>{viewer.name}</b>
                  <span className="tiny">
                    {num(viewer.rank) !== undefined ? `#${viewer.rank} of ${wrapped.roster.length}` : 'Member'}
                    {num(viewer.share_pct) !== undefined ? ` · ${fmt(viewer.share_pct!)}%` : ''}
                  </span>
                </div>
              </div>
              <dl className="passport-stats">
                {num(viewer.messages) !== undefined && (
                  <div>
                    <dt>Messages</dt>
                    <dd>{fmt(viewer.messages!)}</dd>
                  </div>
                )}
                {num(viewer.peak_hour) !== undefined && (
                  <div>
                    <dt>Peak hour</dt>
                    <dd className="small">{fmtHour(viewer.peak_hour!)}</dd>
                  </div>
                )}
                {viewerTwinName && (
                  <div>
                    <dt>Chat twin</dt>
                    <dd className="small">{viewerTwinName}</dd>
                  </div>
                )}
                {(txt(viewer.signature_word) || txt(viewer.signature_emoji)) && (
                  <div>
                    <dt>Signature</dt>
                    <dd className="small">
                      {[txt(viewer.signature_word), txt(viewer.signature_emoji)].filter(Boolean).join(' ')}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <div className="passport-guest">
              <b>Guest mode</b>
              <p>Pick yourself to unlock your numbers, your chat twin, and your trading card.</p>
            </div>
          )}

          <button type="button" className="rail-action primary" onClick={() => setPickerOpen(true)}>
            {viewer ? 'Switch person' : 'Pick yourself'}
          </button>
        </div>

        <div className="rail-shortcuts">
          {personalStartIdx >= 0 && (
            <button type="button" className="rail-action" onClick={() => jumpTo(personalStartIdx)}>
              Your part →
            </button>
          )}
          {shareCardIdx >= 0 && (
            <button type="button" className="rail-action" onClick={() => jumpTo(shareCardIdx)}>
              My card ↗
            </button>
          )}
          <button type="button" className="rail-action" onClick={() => setGallery(true)}>
            Gallery of all {total}
          </button>
          <button type="button" className="rail-action" onClick={handleNewChat}>
            Upload another chat
          </button>
        </div>

        {music.hasTracks && (
          <div className="rail-music" data-music-control="1">
            <div className="rail-music-head">
              <span>{musicActive ? 'Now playing' : 'Soundtrack'}</span>
              <div className="rail-music-actions">
                <button type="button" className={`rail-music-btn ${musicActive ? 'is-playing' : ''}`} onClick={() => music.toggle()}>
                  {musicActive ? 'Mute' : 'Play'}
                </button>
                <button type="button" className="rail-music-btn" onClick={() => music.next()}>
                  Next ⏭
                </button>
              </div>
            </div>
            <b className="rail-music-title">{musicLabel}</b>
          </div>
        )}

        <div className="rail-now">
          <span>Now</span>
          <b>
            {chapter.index} · {chapter.title}
          </b>
          <span>{actMeta.note}</span>
        </div>
      </aside>
    </div>
  );
}
