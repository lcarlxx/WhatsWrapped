import { useEffect, useRef, useState } from 'react';
import type { SlideProps } from '../types';
import { MissingData, fmt, fmtHour, num, shortDate, txt } from '../lib';
import { Avatar, ChapterCopy, ChapterFoot, Figure, Meter, Person, Row, SaveSlideButton, ScoreCard, ScreenReader, Sheet, TapCue } from '../prim';
import { Field, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';
import {
  buildSyncShareUrl,
  fetchResolutions2027,
  hasRemoteStore,
  loadSharedState,
  recordPollVote,
  recordQuizScore,
  saveResolution2027,
  syncRemoteState,
  type ResolutionEntry,
} from '../multiplayer';

/* ----------------------------------------------------------------------- */
/* 40 quiz — who said it (real game)                                      */
/* ----------------------------------------------------------------------- */

interface Round {
  id?: number;
  quote: { id?: number | string; ts?: string; text?: string };
  choices?: string[];
  answer?: string;
}

export function Quiz({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const rounds: Round[] = quotesAllowed && Array.isArray(data?.rounds) ? data.rounds.filter((r: Round) => txt(r?.quote?.text)) : [];
  const minRounds = num(data?.min_rounds) ?? 5;
  const candidates = num(data?.candidate_count);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);
  const [board, setBoard] = useState(() => Object.values(loadSharedState().quizScores).sort((a, b) => b.score - a.score));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void syncRemoteState().then((s) => setBoard(Object.values(s.quizScores).sort((a, b) => b.score - a.score)));
  }, []);

  if (!rounds.length) {
    return (
      <StagePage className="end quiz-empty">
        <ChapterCopy copy={copy} size="l" />
        <div className="quiz-bench" aria-hidden="true">
          <span className="quiz-seat" />
          <span className="quiz-seat" />
          <span className="quiz-seat" />
          <span className="quiz-seat" />
        </div>
        <p className="body">
          This game needs {minRounds} verified quotes to run
          {candidates !== undefined ? `, and ${fmt(candidates)} are still in review` : ''}. No hints, no game.
        </p>
        <ChapterFoot copy={copy} trace="played next year" />
      </StagePage>
    );
  }

  const round = rounds[Math.min(i, rounds.length - 1)];
  const answered = picked !== null;
  const correct = answered && picked === round.answer;
  const choices = (round.choices ?? []).filter((c) => !!ctx.byId[c]);

  const pick = (id: string) => {
    if (answered) return;
    setPicked(id);
    const hit = id === round.answer;
    setResults((prev) => [...prev, hit]);
    if (hit) setScore((s) => s + 1);
  };
  const advance = () => {
    if (i + 1 >= rounds.length) {
      const next = recordQuizScore('quiz', {
        memberId: ctx.viewer?.id ?? 'guest',
        name: ctx.viewer?.name ?? 'Guest',
        score,
        total: rounds.length,
        ts: Date.now(),
      });
      setBoard(Object.values(next.quizScores).sort((a, b) => b.score - a.score));
      setDone(true);
      return;
    }
    setI(i + 1);
    setPicked(null);
  };

  const copySync = async () => {
    try {
      await navigator.clipboard.writeText(buildSyncShareUrl('who_said_it'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (done) {
    const pct = Math.round((score / rounds.length) * 100);
    const verdict = pct >= 60 ? 'You were actually reading.' : 'You were in the chat, not in it.';
    return (
      <StagePage className="end exp-page quiz-done">
        <div className="exp-scroll-col" data-scrollable="1">
          <ScoreCard
            gameTitle="Who Said It?"
            groupName={ctx.meta?.group_name || 'WhatsWrapped'}
            score={score}
            total={rounds.length}
            results={results}
            verdict={verdict}
            viewer={ctx.viewer}
            year={ctx.meta?.year ?? new Date().getFullYear()}
            filename={`whatswrapped-who-said-it-${ctx.viewer?.id ?? 'guest'}.png`}
          />
          {board.length > 0 && (
            <div className="exp-rows">
              <Trace>{hasRemoteStore ? 'Live group leaderboard' : 'Group scoreboard (synced + local)'}</Trace>
              {board.slice(0, 5).map((b, idx) => (
                <Row key={b.memberId} rank={`#${idx + 1}`} label={b.name} ratio={b.score / Math.max(1, b.total)} accent={idx === 0} value={`${b.score}/${b.total}`} />
              ))}
            </div>
          )}
          <div className="row-actions" data-interactive="1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setI(0);
                setPicked(null);
                setScore(0);
                setResults([]);
                setDone(false);
              }}
            >
              Play again
            </button>
            <button type="button" className="btn ghost" onClick={copySync}>
              {copied ? 'Sync link copied ✓' : 'Share score link'}
            </button>
          </div>
        </div>
        <ChapterFoot copy={copy} trace={hasRemoteStore ? 'synced across devices' : 'share link merges scores'} />
      </StagePage>
    );
  }

  return (
    <StagePage className="end quiz">
      <div className="quiz-head" data-interactive="1" onClick={(e) => e.stopPropagation()}>
        <Trace>
          Round {i + 1} of {rounds.length} · {score} correct
        </Trace>
        <ChapterCopy copy={copy} size="m" />
      </div>
      {answered && (
        <div className="quiz-reveal quiz-reveal-top" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <p className={correct ? 'verdict right' : 'verdict wrong'}>
            {correct ? 'Correct.' : `It was ${ctx.byId[round.answer ?? '']?.name ?? 'someone else'}.`}
          </p>
          <button type="button" className="btn primary quiz-next-cta" onClick={advance}>
            {i + 1 >= rounds.length ? 'See the score →' : 'Next round →'}
          </button>
        </div>
      )}
      <div className="quiz-quote">
        <Sheet text={round.quote.text ?? ''} when={round.quote.ts ? shortDate(round.quote.ts) : undefined} large />
      </div>
      {!answered && <TapCue text="Tap who you think said it" />}
      <div className="quiz-choices" data-interactive="1" onClick={(e) => e.stopPropagation()} role="group" aria-label="Who said it?">
        {choices.map((id) => {
          const m = ctx.byId[id];
          const state = !answered ? '' : id === round.answer ? 'right' : id === picked ? 'wrong' : 'dim';
          return (
            <button
              key={id}
              type="button"
              className={`quiz-choice ${state}`}
              onClick={() => pick(id)}
              aria-pressed={picked === id}
            >
              <Avatar m={m} size={28} />
              <span>{m.name}</span>
            </button>
          );
        })}
      </div>
      <ChapterFoot copy={copy} trace="no server · no votes" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 41 poll — hot takes, guess then reveal                                 */
/* ----------------------------------------------------------------------- */

interface Question {
  id?: string;
  question?: string;
  kind?: string;
  options?: (string | number)[];
  answer?: string | number;
  reveal?: { value?: number; unit?: string; ranking?: unknown };
}

export function Poll({ data, copy, ctx }: SlideProps) {
  const questions: Question[] = (Array.isArray(data?.questions) ? data.questions : []).filter((q: Question) => txt(q?.question));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);

  if (!questions.length) {
    return (
      <StagePage className="end poll-empty">
        <ChapterCopy copy={copy} size="l" />
        <p className="body">The data kept its opinions to itself this year.</p>
        <ChapterFoot copy={copy} trace="solo mode" />
      </StagePage>
    );
  }

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    const verdict = pct >= 60 ? 'Your group chat radar is sharp.' : 'Receipts caught you guessing.';
    return (
      <StagePage className="end exp-page quiz-done">
        <div className="exp-scroll-col" data-scrollable="1">
          <ScoreCard
            gameTitle="Hot Takes Poll"
            groupName={ctx.meta?.group_name || 'WhatsWrapped'}
            score={score}
            total={questions.length}
            results={results}
            verdict={verdict}
            viewer={ctx.viewer}
            year={ctx.meta?.year ?? new Date().getFullYear()}
            filename={`whatswrapped-poll-score-${ctx.viewer?.id ?? 'guest'}.png`}
          />
          <div className="row-actions" data-interactive="1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setI(0);
                setPicked(null);
                setRevealed(false);
                setScore(0);
                setResults([]);
                setDone(false);
              }}
            >
              Play again
            </button>
          </div>
        </div>
      </StagePage>
    );
  }

  const q = questions[Math.min(i, questions.length - 1)];
  const label = (v: string | number) => (q.kind === 'hour' ? fmtHour(Number(v)) : ctx.byId[String(v)]?.name ?? String(v));
  const correct = picked !== null && String(picked) === String(q.answer);
  const ranking = (Array.isArray(q.reveal?.ranking) ? (q.reveal!.ranking as any[]) : [])
    .map((r) => ({ id: String(r?.id ?? ''), value: num(r?.value) }))
    .filter((r) => !!r.id);
  const maxRank = Math.max(1, ...ranking.map((r) => r.value ?? 0));

  return (
    <StagePage className="end poll">
      <div className="poll-head">
        <Trace>
          Question {i + 1} of {questions.length} · Score {score}
        </Trace>
        <h2 className="headline m">{q.question}</h2>
      </div>
      {revealed && (
        <div className="poll-reveal quiz-reveal-top" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <p className={correct ? 'verdict right' : 'verdict wrong'}>
            {correct ? 'Correct.' : `Not quite — it was ${label(q.answer ?? '')}.`}
          </p>
          <button
            type="button"
            className="btn primary quiz-next-cta"
            onClick={() => {
              if (i + 1 >= questions.length) {
                setDone(true);
                return;
              }
              setI(i + 1);
              setPicked(null);
              setRevealed(false);
            }}
          >
            {i + 1 >= questions.length ? 'See my score card →' : 'Next question →'}
          </button>
        </div>
      )}
      {!revealed && <TapCue text="Tap your pick to see the real answer" />}
      <div className="poll-options" data-interactive="1" onClick={(e) => e.stopPropagation()} role="group">
        {(q.options ?? []).map((o) => {
          const on = picked !== null && String(o) === String(picked);
          const isAnswer = revealed && String(o) === String(q.answer);
          return (
            <button
              key={String(o)}
              type="button"
              className={`poll-option ${on ? 'on' : ''} ${isAnswer ? 'answer' : ''} ${revealed && !isAnswer ? 'dim' : ''}`}
              onClick={() => {
                if (revealed) return;
                setPicked(o);
                setRevealed(true);
                const hit = String(o) === String(q.answer);
                setResults((prev) => [...prev, hit]);
                if (hit) setScore((s) => s + 1);
                recordPollVote(q.id ?? `q-${i}`, String(o));
              }}
              disabled={revealed}
              aria-pressed={on}
            >
              {q.kind === 'member' && ctx.byId[String(o)] ? <Avatar m={ctx.byId[String(o)]} size={24} /> : null}
              <span>{label(o)}</span>
              {isAnswer && <span className="poll-tick">was right</span>}
            </button>
          );
        })}
      </div>
      {revealed ? (
        <div className="poll-reveal-details" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          {q.reveal?.value !== undefined && (
            <Figure value={q.reveal.value} label={txt(q.reveal.unit) ?? ''} size="m" />
          )}
          {ranking.length > 1 && (
            <div className="poll-rows">
              {ranking.slice(0, 4).map((r, k) => (
                <Row
                  key={r.id}
                  rank={k + 1}
                  label={ctx.byId[r.id]?.name ?? (q.kind === 'hour' ? fmtHour(Number(r.id)) : r.id)}
                  ratio={(r.value ?? 0) / maxRank}
                  accent={String(r.id) === String(q.answer)}
                  value={r.value !== undefined ? fmt(r.value) : ''}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="poll-hint">Pick one. The data answers whether you were right.</p>
      )}
      <ChapterFoot copy={copy} trace="no votes were collected" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 57 time_capsule — 2027 New Year's Resolutions (Backend-persisted)       */
/* ----------------------------------------------------------------------- */

export function TimeCapsule({ data, copy, ctx }: SlideProps) {
  const targetYear = num(data?.target_year) ?? (ctx.meta?.year ?? 2026) + 1;
  const [resolution, setResolution] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [backendSynced, setBackendSynced] = useState(false);
  const [entries, setEntries] = useState<ResolutionEntry[]>([]);
  const [editing, setEditing] = useState(false);

  const memberId = ctx.viewer?.id ?? 'guest';
  const memberName = ctx.viewer?.name ?? 'Guest';

  useEffect(() => {
    let active = true;
    void fetchResolutions2027().then(({ synced, entries: loaded }) => {
      if (!active) return;
      setBackendSynced(synced);
      setEntries(loaded);
      const mine = loaded.find((e) => e.memberId === memberId && memberId !== 'guest');
      if (mine) {
        setResolution(mine.resolution);
        setSavedOk(true);
      }
    });
    return () => {
      active = false;
    };
  }, [memberId]);

  const handleSave = async () => {
    const trimmed = resolution.trim();
    if (!trimmed || trimmed.length < 3 || saving) return;
    setSaving(true);
    const res = await saveResolution2027({
      memberId,
      name: memberName,
      resolution: trimmed,
    });
    setSaving(false);
    setBackendSynced(res.synced);
    setEntries(res.entries);
    setSavedOk(true);
    setEditing(false);
  };

  return (
    <StagePage className="end exp-page capsule resolution-slide">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        <div className="res-vault-card" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <div className="res-vault-top">
            <span className="res-badge">VAULT · {targetYear} WRAPPED</span>
            <span className={`res-sync ${backendSynced ? 'live' : ''}`}>
              {backendSynced ? 'LIVE BACKEND' : 'VAULT READY'}
            </span>
          </div>

          <div className="res-who-row">
            {ctx.viewer ? (
              <>
                <Avatar m={ctx.viewer} size={30} ring />
                <span>
                  Filing as <b>{ctx.viewer.name}</b>
                </span>
              </>
            ) : (
              <div className="res-guest-prompt">
                <span>Filing as Guest —</span>
                {ctx.openPicker && (
                  <button type="button" className="text-link" onClick={ctx.openPicker}>
                    pick your name first
                  </button>
                )}
              </div>
            )}
          </div>

          <label className="cap-k" htmlFor="res-2027-input">
            {savedOk && !editing
              ? `Locked in for ${targetYear} Wrapped.`
              : `What's your ${targetYear} New Year's resolution?`}
          </label>

          <textarea
            id="res-2027-input"
            value={resolution}
            rows={3}
            maxLength={280}
            disabled={savedOk && !editing}
            placeholder={`e.g. "Actually show up on time, stop ghosting the GC, and hit the gym..."`}
            onChange={(e) => setResolution(e.target.value)}
          />

          <div className="capsule-actions">
            {savedOk && !editing ? (
              <button type="button" className="btn ghost" onClick={() => setEditing(true)}>
                Edit my resolution
              </button>
            ) : (
              <button
                type="button"
                className="btn primary"
                onClick={handleSave}
                disabled={resolution.trim().length < 3 || saving}
              >
                {saving ? 'Locking in…' : savedOk ? `Update ${targetYear} Resolution` : `Lock in for ${targetYear} Wrapped`}
              </button>
            )}
          </div>

          <p className="capsule-fine">
            {backendSynced
              ? `Saved to your ${targetYear} backend vault — ready for next year's receipts.`
              : `Saved locally on this device — zero data leaves your browser.`}
          </p>
        </div>

        {entries.length > 0 && (
          <div className="res-wall-card">
            <span className="section-kicker">Locked in so far · {entries.length}</span>
            <ul className="res-wall-list">
              {entries.slice(0, 12).map((e, idx) => (
                <li key={`${e.memberId}-${idx}`} className="res-wall-item">
                  <b>{e.name}</b>
                  <p>&ldquo;{e.resolution}&rdquo;</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 43 group_card — the group's personality                               */
/* ----------------------------------------------------------------------- */

export function GroupCard({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const posterRef = useRef<HTMLDivElement | null>(null);
  const axes = (data?.axes ?? {}) as Record<string, number>;
  const keys = Object.keys(axes).filter((k) => num(axes[k]) !== undefined);
  const title = txt(data?.title) ?? 'The Group Chat';
  const horoscope = txt(data?.horoscope);
  const lucky = txt(data?.lucky_emoji) ?? txt(data?.top_emoji);
  const progress = useProgress(pb, 900);
  const steps = useSteps(pb, [0, 500]);
  if (!keys.length && !horoscope) throw new MissingData();

  return (
    <StagePage className="end groupcard">
      <div className="group-poster-card" ref={posterRef}>
        <div className="groupcard-head">
          <Trace>The group, in one card</Trace>
          <h2 className="headline l">{title}</h2>
        </div>
        {keys.length > 0 && (
          <div className="groupcard-axes">
            {keys.map((k, i) => (
              <div key={k} className="gax lay" style={useDelay(pb, i * 40)}>
                <span className="gax-k">{k}</span>
                <Meter ratio={progress * ((axes[k] ?? 0) / 100)} accent={i === 1} height={6} />
                <span className="gax-v">{Math.round(axes[k])}</span>
              </div>
            ))}
          </div>
        )}
        {horoscope && steps >= 1 && (
          <blockquote className="groupcard-horo lay" style={{ ['--tilt' as string]: '-0.5deg' }}>
            {horoscope}
          </blockquote>
        )}
        {lucky && (
          <p className="groupcard-lucky">
            Lucky emoji <span aria-hidden="true">{lucky}</span>
          </p>
        )}
      </div>
      <div className="exp-foot-bar">
        <ChapterFoot copy={copy} trace="collective diagnosis" />
        {!ctx.preview && (
          <SaveSlideButton targetRef={posterRef} filename="whatswrapped-group-poster.png" bgColor="#07071A" label="Save Poster" />
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 44 credits — a slow roll                                               */
/* ----------------------------------------------------------------------- */

export function Credits({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const cast: { id?: string; title?: string; silly_line?: string }[] = (Array.isArray(data?.cast) ? data.cast : [])
    .map((c: { id?: string; title?: string; silly_line?: string }) => ({ id: txt(c?.id), title: txt(c?.title), silly_line: txt(c?.silly_line) }))
    .filter((c: { id?: string }) => !!c.id && !!ctx.byId[c.id!]);
  const thanks = (Array.isArray(data?.thanks) ? data.thanks : []).map(txt).filter(Boolean) as string[];
  if (!cast.length) throw new MissingData();
  const shown = pb.paused || pb.atEnd ? cast.length : Math.min(cast.length, shots(pb.elapsed, cast.length));

  return (
    <StagePage className="end credits">
      <ChapterCopy copy={copy} size="m" />
      <ol className="credits-roll" data-scrollable="1">
        {cast.slice(0, shown).map((c, i) => (
          <li key={c.id} className="credit stamp" style={useDelay(pb, Math.min(3, i) * 30)}>
            <Avatar m={ctx.byId[c.id!]} size={26} />
            <span className="credit-name">{ctx.byId[c.id!].name}</span>
            <span className="credit-role">{c.silly_line ?? c.title ?? 'Chat Member'}</span>
          </li>
        ))}
      </ol>
      {thanks.length > 0 && <p className="credits-thanks">{thanks.join(' · ')}</p>}
      <ChapterFoot copy={copy} trace="that's the year" />
      <ScreenReader>{`Cast: ${cast.map((c) => ctx.byId[c.id!].name).join(', ')}.`}</ScreenReader>
    </StagePage>
  );
}

/** One credit per ~140ms, all 18 revealed smoothly by ~2.6s. */
function shots(elapsed: number, total: number): number {
  return Math.max(1, Math.ceil((elapsed / 2600) * total));
}

/* ----------------------------------------------------------------------- */
/* 60 post_credits — Wrapped message from the developer (tap to unwrap)    */
/* ----------------------------------------------------------------------- */

export function PostCredits({ ctx }: SlideProps) {
  const pb = usePlayback();
  const [unwrapped, setUnwrapped] = useState(false);
  const groupName = ctx.meta?.group_name || 'Your Group Chat';
  const year = ctx.meta?.year ?? new Date().getFullYear();

  return (
    <StagePage className="center postcredits dev-note-page">
      <h2 className="headline l stamp" style={useDelay(pb, 40)}>
        That&apos;s a wrap.
      </h2>

      {!unwrapped ? (
        <div className="dev-envelope-wrap" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <TapCue text="Tap the envelope to open" />
          <button
            type="button"
            className="dev-envelope"
            onClick={() => setUnwrapped(true)}
            aria-label="Open closing card"
          >
            <span className="dev-seal" aria-hidden="true">
              ✉
            </span>
            <b className="dev-env-title">A toast to {groupName}</b>
            <span className="dev-env-cta">Tap to unwrap →</span>
          </button>
        </div>
      ) : (
        <div className="dev-letter" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <div className="dev-letter-top">
            <span>{groupName.toUpperCase()} · {year}</span>
            <span>WHATSWRAPPED</span>
          </div>
          <div className="dev-letter-body" data-scrollable="1">
            <p>
              Here&apos;s to another year of unhinged 3 a.m. messages, chaotic polls, deleted texts nobody forgot,
              and friendships that live inside one endless thread.
            </p>
            <p>
              Everything you just saw was analyzed 100% locally in your browser — no server ever read a single message.
              Save your favorite slides and trading cards, drop them in the group chat, and see you next year!
            </p>
            <div className="dev-letter-sign">— {groupName}</div>
          </div>
        </div>
      )}

      <div className="postcredits-actions" data-interactive="1" onClick={(e) => e.stopPropagation()}>
        {ctx.goCover && (
          <button type="button" className="btn ghost back-cover-btn" onClick={ctx.goCover}>
            ← Back to cover
          </button>
        )}
        {ctx.goUpload && (
          <button type="button" className="btn primary" onClick={ctx.goUpload}>
            Wrap another chat
          </button>
        )}
      </div>
    </StagePage>
  );
}

export { Person, Field, Progress };

function Progress({ value }: { value: number }) {
  return <Meter ratio={value} height={4} />;
}
