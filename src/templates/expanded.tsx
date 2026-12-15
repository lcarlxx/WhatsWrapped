import { useState } from 'react';
import type { Quote, SlideProps } from '../types';
import {
  MissingData,
  accessibleTimestamp,
  fmt,
  fmtHour,
  monthLabel,
  num,
  safeName,
  shortDate,
  toQuote,
  txt,
} from '../lib';
import { Avatar, ChapterCopy, Figure, Meter, Row, ScoreCard, ScreenReader, Sheet, TapCue } from '../prim';
import { StagePage, Trace, useDelay, usePlayback, useProgress } from '../stage';
import { buildSyncShareUrl, loadSharedState, recordQuizScore } from '../multiplayer';

/* ----------------------------------------------------------------------- */
/* 03 milestone_reel — Milestones (#1k..#75k), Last Message & Month Openers */
/* ----------------------------------------------------------------------- */

export function MilestoneReel({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const milestones = Array.isArray(data?.milestones) ? data.milestones : [];
  const lastMsg = data?.last_message ?? null;
  const openers = Array.isArray(data?.month_openers) ? data.month_openers : [];

  if (!milestones.length && !lastMsg) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-milestones">
      <div className="exp-head-row">
        <ChapterCopy copy={copy} size="m" />
      </div>

      <div className="exp-scroll-col" data-scrollable="1">
        <span className="section-kicker">Timeline Checkpoints</span>
        <ol className="milestone-list">
          {milestones.map((m: any, i: number) => {
            const q: Quote | null = quotesAllowed ? toQuote(m.quote) : null;
            return (
              <li key={m.milestone ?? i} className="ms-card lay" style={useDelay(pb, i * 45)}>
                <div className="ms-badge-col">
                  <span className="ms-num">{m.label}</span>
                  <span className="ms-date">{m.date}</span>
                </div>
                <div className="ms-body">
                  <Sheet
                    text={q ? q.text : `${m.author_name} hit ${m.label}`}
                    who={m.author_name}
                    when={m.time}
                    typingDelay={Math.min(i, 3) * 120}
                  />
                </div>
              </li>
            );
          })}
          {lastMsg && (
            <li className="ms-card ms-final lay" style={useDelay(pb, 220)}>
              <div className="ms-badge-col">
                <span className="ms-num">{lastMsg.label}</span>
                <span className="ms-date">{lastMsg.date}</span>
              </div>
              <div className="ms-body">
                <Sheet
                  text={quotesAllowed && toQuote(lastMsg.quote)?.text ? toQuote(lastMsg.quote)!.text : `${lastMsg.author_name} closed the year.`}
                  who={lastMsg.author_name}
                  when={lastMsg.time}
                  noTyping
                />
              </div>
            </li>
          )}
        </ol>

        {openers.length > 0 && (
          <>
            <span className="section-kicker">First text of each month</span>
            <div className="opener-grid">
              {openers.map((o: any) => (
                <div key={o.month} className="opener-tile">
                  <span className="opener-mo">{monthLabel(o.month)}</span>
                  <b className="opener-who">{o.author_name}</b>
                  <span className="opener-tm">{o.time}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 05 talker_arcs — Top Talker Percentiles, Glow-Up vs Downfall, Month MVPs */
/* ----------------------------------------------------------------------- */

export function TalkerArcs({ data, copy }: SlideProps) {
  const pb = usePlayback();
  const progress = useProgress(pb, 800);
  const leaders = Array.isArray(data?.leaders) ? data.leaders : [];
  const glowUp = Array.isArray(data?.glow_up) ? data.glow_up : [];
  const downfall = Array.isArray(data?.downfall) ? data.downfall : [];
  const mvps = Array.isArray(data?.monthly_mvps) ? data.monthly_mvps : [];
  const consistent = data?.most_consistent;

  if (!leaders.length) throw new MissingData();
  const maxMsgs = Math.max(1, ...leaders.map((l: any) => num(l.messages) ?? 0));

  return (
    <StagePage className="end exp-page exp-arcs">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        <div className="split-panels">
          <div className="split-card pos">
            <span className="split-tag">H2 Glow-Up ▲</span>
            {glowUp.slice(0, 3).map((g: any) => (
              <div key={g.id} className="arc-row">
                <span className="arc-name">{g.name}</span>
                <b className="arc-delta pos">+{g.delta_pct} pts</b>
              </div>
            ))}
          </div>
          <div className="split-card neg">
            <span className="split-tag">H2 Quiet Exit ▼</span>
            {downfall.slice(0, 3).map((d: any) => (
              <div key={d.id} className="arc-row">
                <span className="arc-name">{d.name}</span>
                <b className="arc-delta neg">{d.delta_pct} pts</b>
              </div>
            ))}
          </div>
        </div>

        {consistent && (
          <div className="callout-strip">
            <span className="callout-k">Most consistent</span>
            <span className="callout-v">
              <b>{consistent.name}</b> · active {consistent.active_days} / {consistent.of_days} days
            </span>
          </div>
        )}

        <span className="section-kicker">Top Talkers</span>
        <div className="exp-rows">
          {leaders.slice(0, 6).map((l: any, i: number) => (
            <Row
              key={l.id}
              rank={`#${i + 1}`}
              label={`${l.name} · top ${l.top_pct}%`}
              ratio={progress * ((l.messages ?? 0) / maxMsgs)}
              accent={i === 0}
              value={`${l.share_pct}%`}
            />
          ))}
        </div>

        {mvps.length > 0 && (
          <>
            <span className="section-kicker">Loudest voice each month</span>
            <div className="opener-grid">
              {mvps.map((m: any) => (
                <div key={m.month} className="opener-tile">
                  <span className="opener-mo">{monthLabel(m.month)}</span>
                  <b className="opener-who">{m.name}</b>
                  <span className="opener-tm">{fmt(m.count)} msgs</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <ScreenReader>{`Top talker ${leaders[0]?.name} with ${leaders[0]?.share_pct}% share.`}</ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 09 weekly_rhythm — Weekly Cycle, Ghost Town Day & Typing Marathon        */
/* ----------------------------------------------------------------------- */

export function WeeklyRhythm({ data, copy }: SlideProps) {
  const pb = usePlayback();
  const progress = useProgress(pb, 750);
  const ready = pb.atEnd || progress > 0;
  const days = Array.isArray(data?.days) ? data.days : [];
  const ghostDays: string[] = Array.isArray(data?.ghost_days) ? data.ghost_days : [];
  const marathon = data?.marathon;

  if (!days.length) throw new MissingData();
  const maxC = Math.max(1, ...days.map((d: any) => num(d.count) ?? num(d.n) ?? 0));
  const loudest = data?.loudest?.day;
  const quietest = data?.quietest?.day;

  return (
    <StagePage className="end exp-page exp-weekly">
      <ChapterCopy copy={copy} size="m" />

      <div className="wk-bars" role="img" aria-label={`Messages by weekday. Loudest ${loudest}, quietest ${quietest}.`}>
        {days.map((d: any, i: number) => {
          const cnt = num(d.count) ?? num(d.n) ?? 0;
          const ratio = Math.max(0.08, cnt / maxC);
          const isPeak = d.day === loudest;
          const isLow = d.day === quietest;
          const valLabel = cnt >= 1000 ? `${(cnt / 1000).toFixed(1)}k` : fmt(cnt);
          return (
            <div key={d.day} className={`wk-col ${isPeak ? 'peak' : ''} ${isLow ? 'low' : ''}`}>
              <span className="wk-val">{valLabel}</span>
              <span className="wk-track">
                <i
                  style={{
                    transform: `scaleY(${ready ? ratio : 0})`,
                    transitionDelay: pb.atEnd ? '0ms' : `${i * 45}ms`,
                  }}
                />
              </span>
              <span className="wk-lbl">{d.short ?? String(d.day).slice(0, 3)}</span>
            </div>
          );
        })}
      </div>

      <div className="wk-cards">
        <div className="callout-strip ghost-strip">
          <span className="callout-k">Ghost Town Day</span>
          <span className="callout-v">
            {ghostDays.length ? (
              <>
                <b>{shortDate(ghostDays[0])}</b> · 0 messages all day ({ghostDays.length} silent {ghostDays.length === 1 ? 'day' : 'days'} all year)
              </>
            ) : (
              '0 silent days all year'
            )}
          </span>
        </div>

        {marathon && (
          <div className="callout-strip marathon-strip">
            <span className="callout-k">Typing Marathon Record</span>
            <span className="callout-v">
              <b>{marathon.duration_min} mins nonstop</b> · {fmt(marathon.messages)} msgs · {marathon.people} people ({marathon.date}, {marathon.start_time}–{marathon.end_time})
            </span>
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 12 sleep_duel — Night Owls vs Early Birds & Final Word of Each Day      */
/* ----------------------------------------------------------------------- */

export function SleepDuel({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const owls = Array.isArray(data?.night_owls) ? data.night_owls : [];
  const birds = Array.isArray(data?.early_birds) ? data.early_birds : [];
  const closers = Array.isArray(data?.closers) ? data.closers : [];
  const owlQ = quotesAllowed ? toQuote(data?.owl_quote) : null;
  const birdQ = quotesAllowed ? toQuote(data?.bird_quote) : null;

  if (!owls.length && !birds.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-sleep">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col sleep-scroll" data-scrollable="1">
        <div className="split-panels duel-panels">
          <div className="split-card owl-card lay" style={useDelay(pb, 60)}>
            <span className="split-tag">Night Shift · 12–5 AM</span>
            {owls.slice(0, 3).map((o: any, i: number) => (
              <div key={o.id} className="arc-row">
                <span className="arc-name">
                  {i === 0 ? '★ ' : ''}
                  {o.name}
                </span>
                <b className="arc-delta pos">{o.pct}%</b>
              </div>
            ))}
            {owls[0] && (
              <span className="sleep-win">
                Offline ~{fmtHour(owls[0].sleep_start)}–{fmtHour(owls[0].sleep_end)}
              </span>
            )}
          </div>

          <div className="split-card bird-card lay" style={useDelay(pb, 140)}>
            <span className="split-tag">Early Shift · 5–9 AM</span>
            {birds.slice(0, 3).map((b: any, i: number) => (
              <div key={b.id} className="arc-row">
                <span className="arc-name">
                  {i === 0 ? '★ ' : ''}
                  {b.name}
                </span>
                <b className="arc-delta accent2">{b.pct}%</b>
              </div>
            ))}
            {birds[0] && (
              <span className="sleep-win">
                Offline ~{fmtHour(birds[0].sleep_start)}–{fmtHour(birds[0].sleep_end)}
              </span>
            )}
          </div>
        </div>

        {closers.length > 0 && (
          <div className="callout-strip">
            <span className="callout-k">Final word of the night</span>
            <span className="callout-v">
              {closers
                .slice(0, 3)
                .map((c: any) => `${c.name} (${c.nights})`)
                .join(' · ')}
            </span>
          </div>
        )}

        {owlQ && (
          <Sheet
            text={owlQ.text}
            who={safeName(ctx, owlQ.author)}
            when={accessibleTimestamp(owlQ.ts)}
            kind="Night shift receipt"
            typingDelay={60}
          />
        )}
        {birdQ && (
          <Sheet
            text={birdQ.text}
            who={safeName(ctx, birdQ.author)}
            when={accessibleTimestamp(birdQ.ts)}
            kind="Early shift receipt"
            variant="incoming"
            typingDelay={200}
          />
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 15 convo_killers — Conversation Killer vs Conversation Necromancer       */
/* ----------------------------------------------------------------------- */

export function ConvoKillers({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const killers = Array.isArray(data?.killers) ? data.killers : [];
  const necros = Array.isArray(data?.necromancers) ? data.necromancers : [];
  const killerQ = quotesAllowed ? toQuote(data?.killer_quote) : null;
  const necroQ = quotesAllowed ? toQuote(data?.necro_quote) : null;

  if (!killers.length && !necros.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-killers">
      <ChapterCopy copy={copy} size="m" />

      <div className="split-panels">
        <div className="split-card neg lay" style={useDelay(pb, 60)}>
          <span className="split-tag">Thread Killers (2h+ silence)</span>
          {killers.slice(0, 3).map((k: any, i: number) => (
            <div key={k.id} className="arc-row">
              <span className="arc-name">
                {i + 1}. {k.name}
              </span>
              <b className="arc-delta neg">{k.count}×</b>
            </div>
          ))}
        </div>

        <div className="split-card pos lay" style={useDelay(pb, 130)}>
          <span className="split-tag">Necromancers (Revivals)</span>
          {necros.slice(0, 3).map((n: any, i: number) => (
            <div key={n.id} className="arc-row">
              <span className="arc-name">
                {i + 1}. {n.name}
              </span>
              <b className="arc-delta pos">{n.count}×</b>
            </div>
          ))}
        </div>
      </div>

      <div className="exp-scroll-col" data-scrollable="1">
        {killerQ && (
          <Sheet
            text={killerQ.text}
            who={safeName(ctx, killerQ.author)}
            when={accessibleTimestamp(killerQ.ts)}
            kind={`Killed the chat for ${data?.killer_silence_hours ?? 2}h`}
            typingDelay={40}
          />
        )}
        {necroQ && (
          <Sheet
            text={necroQ.text}
            who={safeName(ctx, necroQ.author)}
            when={accessibleTimestamp(necroQ.ts)}
            kind={`Revived after ${data?.necro_silence_hours ?? 2}h silence`}
            variant="incoming"
            typingDelay={180}
          />
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 17 code_switch — Group Slang Lexicon & Language Switch Meter            */
/* ----------------------------------------------------------------------- */

export function CodeSwitch({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const terms = Array.isArray(data?.terms) ? data.terms : [];
  const switchers = Array.isArray(data?.top_switchers) ? data.top_switchers : [];
  const examples: Quote[] = quotesAllowed && Array.isArray(data?.examples)
    ? data.examples.map(toQuote).filter((q: Quote | null): q is Quote => !!q)
    : [];

  if (!terms.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-slang">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col slang-scroll" data-scrollable="1">
        <div className="slang-cloud">
          {terms.slice(0, 9).map((t: any, i: number) => (
            <div key={t.term} className={`slang-chip ${i < 2 ? 'lead' : ''} lay`} style={useDelay(pb, i * 35)}>
              <b className="slang-w">{t.term}</b>
              <span className="slang-n">{fmt(t.count)}× · {t.top_user}</span>
            </div>
          ))}
        </div>

        {switchers.length > 0 && (
          <div className="callout-strip">
            <span className="callout-k">Top code-switchers</span>
            <span className="callout-v">
              {switchers
                .slice(0, 3)
                .map((s: any) => `${s.name} (${fmt(s.count)})`)
                .join(' · ')}
            </span>
          </div>
        )}

        {examples.slice(0, 3).map((q, idx) => (
          <Sheet key={q.id} text={q.text} who={safeName(ctx, q.author)} when={shortDate(q.ts)} typingDelay={idx * 140} />
        ))}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 19 lore_timeline — Group Lore, Admin Power Moves & Real Polls           */
/* ----------------------------------------------------------------------- */

export function LoreTimeline({ data, copy }: SlideProps) {
  const pb = usePlayback();
  const timeline = Array.isArray(data?.timeline) ? data.timeline : [];
  const polls = Array.isArray(data?.polls) ? data.polls : [];

  if (!timeline.length && !polls.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-lore">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        {polls.length > 0 && (
          <>
            <span className="section-kicker">Real WhatsApp Polls</span>
            {polls.slice(0, 4).map((p: any, i: number) => (
              <div key={i} className="poll-card lay" style={useDelay(pb, i * 50)}>
                <div className="poll-card-head">
                  <b>{p.question}</b>
                  <span>{p.author} · {p.date}</span>
                </div>
                <div className="poll-card-opts">
                  {(p.options ?? []).map((o: any, k: number) => {
                    const pct = p.total_votes > 0 ? o.votes / p.total_votes : 0;
                    return (
                      <div key={k} className="poll-opt-row">
                        <span className="poll-opt-lbl">{o.label}</span>
                        <Meter ratio={pct} accent={k === 0} height={6} />
                        <span className="poll-opt-v">{o.votes}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}

        {timeline.length > 0 && (
          <>
            <span className="section-kicker">Admin Power Moves · {timeline.length}</span>
            <ol className="lore-list">
              {timeline.map((ev: any, i: number) => (
                <li key={i} className="lore-row lay" style={useDelay(pb, Math.min(i * 35, 350))}>
                  <div className="lore-meta">
                    <span className="lore-when">{ev.date} · {ev.time}</span>
                    {ev.kind && <span className="lore-kind">{ev.kind}</span>}
                  </div>
                  <p className="lore-txt">{ev.text}</p>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 21 chat_quirks — Double-Texter, Monologue, Ratios & Catchphrases        */
/* ----------------------------------------------------------------------- */

export function ChatQuirks({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const dt = data?.double_texter;
  const mono = data?.monologue;
  const ratios = Array.isArray(data?.ratios) ? data.ratios : [];
  const catches = Array.isArray(data?.catchphrases) ? data.catchphrases : [];
  const micro = data?.micro_stats ?? {};
  const bwQ = quotesAllowed ? toQuote(data?.bro_what_quote) : null;
  const monoQ = quotesAllowed ? toQuote(mono?.quote) : null;

  if (!catches.length && !ratios.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-quirks">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        {catches.length > 0 && (
          <>
            <span className="section-kicker">Catchphrases</span>
            <div className="quirk-list">
              {catches.map((c: any, i: number) => {
                const label = c.label ?? c.phrase ?? '';
                const leader = ctx.byId[c.leader]?.name ?? c.leader ?? '';
                return (
                  <div key={`${label}-${i}`} className="quirk-row lay" style={useDelay(pb, i * 35)}>
                    <span className="quirk-k">{label}</span>
                    {leader && <span className="quirk-who">top: {leader}</span>}
                    <b className="quirk-v">{fmt(c.count ?? 0)}</b>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {bwQ && (
          <Sheet text={bwQ.text} who={safeName(ctx, bwQ.author)} when={shortDate(bwQ.ts)} kind={`"bro, what" receipt`} typingDelay={60} />
        )}

        {ratios.length > 0 && (
          <>
            <span className="section-kicker">Ratio Battles</span>
            {ratios.map((r: any, i: number) => {
              const tot = Math.max(1, (r.a ?? 0) + (r.b ?? 0) + (r.c ?? 0));
              return (
                <div key={i} className="ratio-card">
                  <span className="ratio-title">{r.label}</span>
                  <div className="ratio-bar">
                    <span className="rb-a" style={{ width: `${Math.max(12, Math.round((r.a / tot) * 100))}%` }}>
                      {r.a_label} {fmt(r.a)}
                    </span>
                    <span className="rb-b" style={{ width: `${Math.max(12, Math.round((r.b / tot) * 100))}%` }}>
                      {r.b_label} {fmt(r.b)}
                    </span>
                    {r.c !== undefined && (
                      <span className="rb-c" style={{ width: `${Math.max(10, Math.round((r.c / tot) * 100))}%` }}>
                        {r.c_label} {fmt(r.c)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}

        <div className="callout-strip">
          <span className="callout-k">Silent habits</span>
          <span className="callout-v">
            <b>{fmt(micro.question_only ?? 0)}</b> bare &ldquo;?&rdquo; replies · <b>{fmt(micro.edited_total ?? 0)}</b> edits
            {micro.top_editor && (micro.top_editor_count ?? 0) > 0 ? ` (top: ${micro.top_editor} ${micro.top_editor_count}×)` : ''}
          </span>
        </div>

        {dt && (
          <div className="callout-strip">
            <span className="callout-k">Machine-gun texting</span>
            <span className="callout-v">
              <b>{dt.name}</b> averages {dt.avg_per_turn ?? 1} msgs/turn
              {(dt.longest_streak ?? dt.max_burst) ? (
                <>
                  {' '}· <b>{dt.longest_streak_name ?? dt.name}</b> once fired {dt.longest_streak ?? dt.max_burst} uninterrupted texts
                </>
              ) : null}
            </span>
          </div>
        )}

        {monoQ && (
          <>
            <span className="section-kicker">Monologue of the year · {fmt(mono?.words ?? 0)} words</span>
            <Sheet
              text={monoQ.text}
              who={safeName(ctx, monoQ.author)}
              when={shortDate(monoQ.ts)}
              noTyping
            />
          </>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 22 everyday_life & 23 campus_culture — All-Visible Scrollable Feed      */
/* ----------------------------------------------------------------------- */

export function TopicGridSlide({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const cats = Array.isArray(data?.categories) ? data.categories : [];

  if (!cats.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-topics">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        {cats.map((c: any, i: number) => {
          const q = quotesAllowed ? toQuote(c?.quote) : null;
          return (
            <div key={c.id ?? i} className="topic-feed-card lay" style={useDelay(pb, i * 45)}>
              <div className="topic-feed-head">
                <div>
                  <span className="topic-feed-lbl">{c.label}</span>
                  <span className="topic-feed-who">Led by {c.leader} ({fmt(c.leader_count)}×)</span>
                </div>
                <b className="topic-feed-num">{fmt(c.count)}</b>
              </div>
              {q && (
                <Sheet
                  text={q.text}
                  who={safeName(ctx, q.author)}
                  when={shortDate(q.ts)}
                  variant={i % 2 === 1 ? 'incoming' : 'outgoing'}
                  typingDelay={Math.min(i, 2) * 140}
                />
              )}
            </div>
          );
        })}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 45 asymmetric_duos — Shortest→Longest Essay, Crossover & Cold Streak    */
/* ----------------------------------------------------------------------- */

export function AsymmetricDuos({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const pairs = Array.isArray(data?.asymmetric) ? data.asymmetric : [];
  const cross = data?.crossover;
  const cold = data?.cold_streak;
  const lead = pairs[0];
  const shortQ = quotesAllowed && lead ? toQuote(lead.short) : null;
  const essayQ = quotesAllowed && lead ? toQuote(lead.essay) : null;

  if (!lead && !cross && !cold) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-asym">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        {shortQ && essayQ && (
          <div className="asym-stage lay" style={useDelay(pb, 60)}>
            <Sheet
              text={shortQ.text}
              who={safeName(ctx, shortQ.author)}
              when={shortDate(shortQ.ts)}
              kind="Trigger"
              variant="incoming"
              typingDelay={0}
            />
            <div className="asym-arrow" aria-hidden="true">↓ {lead.ratio}× longer reply ↓</div>
            <Sheet
              text={essayQ.text}
              who={safeName(ctx, essayQ.author)}
              when={shortDate(essayQ.ts)}
              kind={`${lead.essay_words}-word essay response`}
              typingDelay={160}
            />
          </div>
        )}

        <div className="wk-cards">
          {cross && (
            <div className="callout-strip">
              <span className="callout-k">Biggest H2 Crossover</span>
              <span className="callout-v">
                <b>{cross.a_name} × {cross.b_name}</b> · {cross.h1} → {cross.h2} exchanges ({cross.mult}× jump)
              </span>
            </div>
          )}
          {cold && (
            <div className="callout-strip">
              <span className="callout-k">Closest Duo Cold Streak</span>
              <span className="callout-v">
                <b>{cold.a_name} &amp; {cold.b_name}</b> went {cold.days} days silent ({cold.from}–{cold.to})
              </span>
            </div>
          )}
        </div>
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 46 ship_speed — Ship of the Year & Reply Speed Demons                   */
/* ----------------------------------------------------------------------- */

export function ShipSpeed({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const progress = useProgress(pb, 800);
  const ships = Array.isArray(data?.ships) ? data.ships : [];
  const speeds = Array.isArray(data?.speed_demons) ? data.speed_demons : [];
  const lead = ships[0];
  const shipQ = quotesAllowed && lead ? toQuote(lead.quote) : null;

  if (!lead && !speeds.length) throw new MissingData();

  return (
    <StagePage className="end exp-page exp-ship">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col">
        {lead && (
          <div className="ship-hero lay" style={useDelay(pb, 60)}>
            <div className="ship-avatars">
              {ctx.byId[lead.a] && <Avatar m={ctx.byId[lead.a]} size={44} ring />}
              <span className="ship-x" aria-hidden="true">×</span>
              {ctx.byId[lead.b] && <Avatar m={ctx.byId[lead.b]} size={44} ring />}
            </div>
            <div className="ship-meta">
              <b>
                {lead.a_name ?? safeName(ctx, lead.a)} × {lead.b_name ?? safeName(ctx, lead.b)}
              </b>
              <span>
                {lead.co_mentions !== undefined
                  ? `Co-mentioned together ${fmt(lead.co_mentions)} times by the chat`
                  : `${fmt(lead.count ?? 0)} quick back-and-forth replies${lead.mutual_pct ? ` · ${lead.mutual_pct}% mutual` : ''}`}
              </span>
            </div>
          </div>
        )}

        {shipQ && (
          <Sheet text={shipQ.text} who={safeName(ctx, shipQ.author)} when={shortDate(shipQ.ts)} kind="Exhibit from the peanut gallery" typingDelay={60} />
        )}

        {speeds.length > 0 && (
          <div className="exp-rows">
            <Trace>Fastest thumbs (% replies under 60s)</Trace>
            {speeds.slice(0, 4).map((s: any, i: number) => (
              <Row
                key={s.id}
                rank={`#${i + 1}`}
                label={s.name}
                ratio={progress * ((s.instant_pct ?? 0) / 100)}
                accent={i === 0}
                value={`${s.instant_pct}%`}
              />
            ))}
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 57 predict_stats — Predict the Stats & Blind Spot Interactive Quiz      */
/* ----------------------------------------------------------------------- */

export function PredictStats({ data, ctx }: SlideProps) {
  const questions = Array.isArray(data?.questions) ? data.questions : [];
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);
  const [board, setBoard] = useState(() => Object.values(loadSharedState().predictScores).sort((a, b) => b.score - a.score));
  const [copied, setCopied] = useState(false);

  if (!questions.length) throw new MissingData();

  const q = questions[Math.min(i, questions.length - 1)];
  const answered = picked !== null;
  const isRight = answered && picked === q.answer;

  const choose = (optId: string) => {
    if (answered) return;
    setPicked(optId);
    const hit = optId === q.answer;
    setResults((prev) => [...prev, hit]);
    if (hit) setScore((s) => s + 1);
  };

  const advance = () => {
    if (i + 1 >= questions.length) {
      const finalScore = score;
      const memberId = ctx.viewer?.id ?? 'guest';
      const name = ctx.viewer?.name ?? 'Guest';
      const next = recordQuizScore('predict', {
        memberId,
        name,
        score: finalScore,
        total: questions.length,
        ts: Date.now(),
      });
      setBoard(Object.values(next.predictScores).sort((a, b) => b.score - a.score));
      setDone(true);
      return;
    }
    setI(i + 1);
    setPicked(null);
  };

  const copySync = async () => {
    try {
      await navigator.clipboard.writeText(buildSyncShareUrl('predict_stats'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    const verdict = pct >= 60 ? 'You actually know this chat.' : 'The data humbled you.';
    return (
      <StagePage className="end exp-page quiz-done">
        <div className="exp-scroll-col" data-scrollable="1">
          <ScoreCard
            gameTitle="Predict the Stats"
            groupName={ctx.meta?.group_name || 'WhatsWrapped'}
            score={score}
            total={questions.length}
            results={results}
            verdict={verdict}
            viewer={ctx.viewer}
            year={ctx.meta?.year ?? new Date().getFullYear()}
            filename={`whatswrapped-predict-score-${ctx.viewer?.id ?? 'guest'}.png`}
          />
          {board.length > 0 && (
            <div className="exp-rows">
              <Trace>Group scoreboard (local + synced)</Trace>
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
              {copied ? 'Sync link copied ✓' : 'Copy challenge link'}
            </button>
          </div>
        </div>
      </StagePage>
    );
  }

  return (
    <StagePage className="end exp-page quiz">
      <div className="quiz-head" data-interactive="1" onClick={(e) => e.stopPropagation()}>
        <Trace>
          Blind Spot · {i + 1}/{questions.length} · Score {score}
        </Trace>
        <h2 className="headline m">{q.prompt}</h2>
      </div>

      {answered && (
        <div className="quiz-reveal quiz-reveal-top" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          <p className={isRight ? 'verdict right' : 'verdict wrong'}>
            {isRight ? 'Spot on!' : `Actually ${ctx.byId[q.answer]?.name ?? q.answer}.`} — {q.stat_label}
          </p>
          <button type="button" className="btn primary quiz-next-cta" onClick={advance}>
            {i + 1 >= questions.length ? 'See scoreboard →' : 'Next guess →'}
          </button>
        </div>
      )}

      {!answered && <TapCue text="Tap your guess to reveal the receipt" />}
      <div className="quiz-choices" data-interactive="1" onClick={(e) => e.stopPropagation()} role="group">
        {(q.options ?? []).map((id: string) => {
          const m = ctx.byId[id];
          if (!m) return null;
          const state = !answered ? '' : id === q.answer ? 'right' : id === picked ? 'wrong' : 'dim';
          return (
            <button key={id} type="button" className={`quiz-choice ${state}`} onClick={() => choose(id)} aria-pressed={picked === id}>
              <Avatar m={m} size={28} />
              <span>{m.name}</span>
            </button>
          );
        })}
      </div>

      {answered && q.blind_spot && (
        <p className="blind-spot-note" data-interactive="1" onClick={(e) => e.stopPropagation()}>
          {q.blind_spot}
        </p>
      )}
    </StagePage>
  );
}
