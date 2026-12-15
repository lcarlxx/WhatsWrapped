import { useState } from 'react';
import type { Quote, SlideProps } from '../types';
import {
  DOW_NAMES,
  MissingData,
  accessibleTimestamp,
  fmt,
  fmtHour,
  fmtHourWord,
  fmtMinutes,
  hhmm,
  lines,
  longDate,
  monthLabel,
  nameOf,
  num,
  pruneRepeatCopy,
  safeName,
  shortDate,
  txt,
} from '../lib';
import { Axis, Avatar, ChapterCopy, ChapterFoot, Figure, Meter, Person, Row, ScreenReader, Sheet, TapCue } from '../prim';
import { Field, Slot, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';

/* modulo for the calendar grid */
const mod = (n: number, m: number) => ((n % m) + m) % m;

/* ----------------------------------------------------------------------- */
/* 01 first_bubble — where it started                                     */
/* ----------------------------------------------------------------------- */

export function FirstBubble({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const q: Quote | null = quotesAllowed ? data?.quote ?? null : null;
  const who =
    (q && safeName(ctx, q.author)) || (data && safeName(ctx, data.author)) || nameOf(ctx, data?.author ?? '') || 'Someone';
  const text = txt(q?.text);
  const stamp = accessibleTimestamp(q?.ts ?? data?.ts) ?? [txt(data?.date), txt(data?.time)].filter(Boolean).join(', ');
  const windowDays = num(data?.window_days);
  const step = useSteps(pb, [80, 620]);

  // "It started here" is both the trace and the headline. Printing it twice at
  // two sizes is the sort of thing that reads as a bug, so the headline wins and
  // the little label steps aside.
  const MARK = 'It started here';
  const head = txt(copy.headline);
  const headIsMark = !!head && head.toLowerCase().replace(/[\s.!]+$/, '') === MARK.toLowerCase();

  return (
    <StagePage className="center first">
      {!headIsMark && (
        <div className="first-mark stamp" style={useDelay(pb, 0)}>
          <Trace>{MARK}</Trace>
        </div>
      )}
      {head && (
        <h2 className="headline l first-head" style={useDelay(pb, 40)}>
          {head}
        </h2>
      )}
      <div className="first-bubble">
        {step >= 2 ? (
          text ? (
            <Sheet text={text} who={who} when={stamp ?? undefined} large style={{ ['--tilt' as string]: '-1.2deg' }} />
          ) : (
            <p className="first-empty">
              The first message is sealed. What we can say: something was said, and nobody could let it go.
            </p>
          )
        ) : null}
      </div>
      <div className="first-foot">
        {lines(copy.body).map((l, i) => (
          <p key={i} className="body first-body">
            {l}
          </p>
        ))}
        {stamp && step >= 1 && <p className="first-when">{stamp}</p>}
        {windowDays !== undefined && windowDays > 0 && (
          <p className="first-window">{fmt(windowDays)} days in the making.</p>
        )}
        <ChapterFoot copy={copy} trace={`${who} · ${ctx.audience === 'public' ? 'public edition' : 'group edition'}`} />
      </div>
      <ScreenReader>
        {text ? `${who} said: ${text}` : 'The first message of the year is withheld by the privacy gate.'}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 02 count_up — the scale                                                */
/* ----------------------------------------------------------------------- */

interface StackStat {
  id?: string;
  label: string;
  value: number;
  suffix?: string;
  note?: string;
}

function stackOf(data: any): StackStat[] {
  const raw = Array.isArray(data?.stack) ? data.stack : [];
  const clean = raw.filter((s: StackStat) => num(s?.value) !== undefined && txt(s?.label)) as StackStat[];
  if (clean.length) return clean.slice(0, 3);
  const counts = data?.counts ?? {};
  const out: StackStat[] = [];
  if (num(counts.messages) !== undefined) out.push({ id: 'messages', label: 'messages', value: counts.messages });
  if (num(counts.words) !== undefined) out.push({ id: 'words', label: 'words', value: counts.words });
  if (num(counts.media) !== undefined) out.push({ id: 'media', label: 'media', value: counts.media });
  if (num(counts.emoji) !== undefined && out.length < 3) out.push({ id: 'emoji', label: 'emojis', value: counts.emoji });
  if (!out.length) throw new MissingData();
  return out.slice(0, 3);
}

export function CountUp({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const stats = stackOf(data);
  const equivs = (Array.isArray(data?.equivalences) ? data.equivalences : [])
    .filter((e: { label?: string }) => txt(e?.label))
    .slice(0, 2) as { id?: string; value?: number; formula?: string; label: string }[];
  const days = num(data?.counts?.days);
  const step = useSteps(pb, [0, 520, 1040]);
  const shown = pb.paused ? stats.length : Math.max(1, step);
  // The figures are already on the slide at display size. Copy that simply
  // restates one of them ("96,012 messages. 534,838 words.") is noise, so it is
  // dropped here rather than printed a second time in a smaller voice.
  const figures = stats.map((s) => fmt(s.value));
  const bare = (s: string) => s.toLowerCase().replace(/[\s.!]+$/g, '').trim();
  const restates = (line: string) =>
    figures.some((f) => line.includes(f)) ||
    equivs.some((e) => txt(e.label) && bare(line) === bare(txt(e.label)!));
  const keptBody = lines(copy.body).filter((l) => !restates(l));
  const keepHeadline = copy.headline && !restates(copy.headline) ? copy.headline : undefined;

  return (
    <StagePage className="end count">
      <div className="count-top">
        <Trace>The scale of it</Trace>
      </div>
      <div className="count-stack">
        {stats.slice(0, shown).map((s, i) => (
          <div
            key={s.id ?? s.label}
            className={`count-row ${i === 0 ? 'lead' : 'tail'} stamp`}
            style={useDelay(pb, i * 120)}
          >
            <Figure value={s.value} suffix={s.suffix} size={i === 0 ? 'xl' : 'm'} />
            <div className="count-note">
              <span className="count-label">{s.label}</span>
              {txt(s.note) && <span className="count-sub">{s.note}</span>}
            </div>
          </div>
        ))}
        {equivs.length > 0 && shown >= stats.length && (
          <div className="count-equivs stamp" style={useDelay(pb, 360)}>
            {equivs.map((e, i) => (
              <p key={e.id ?? i} className="equiv" title={txt(e.formula)}>
                {e.label}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="count-foot">
        {days !== undefined && <p className="count-days">Across {fmt(days)} days.</p>}
        <ChapterCopy copy={{ ...copy, headline: keepHeadline, body: keptBody }} size="m" />
        <ChapterFoot copy={copy} trace={`${fmt(stats[0].value)} ${stats[0].label}`} />
      </div>
      <ScreenReader>
        {stats.map((s) => `${fmt(s.value)} ${s.label}`).join('. ')}
        {equivs.length ? `. ${equivs.map((e) => e.label).join('. ')}` : ''}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 03 monthly_bars — month by month                                       */
/* ----------------------------------------------------------------------- */

export function MonthBars({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const monthlyRaw = Array.isArray(data?.months) ? data.months : Array.isArray(data?.monthly) ? data.monthly : [];
  const raw: { month: string; n: number }[] = monthlyRaw
    .map((m: { month?: string; n?: number }) => ({ month: txt(m?.month) ?? '', n: num(m?.n) ?? NaN }))
    .filter((m: { month: string; n: number }) => !!m.month && Number.isFinite(m.n));
  if (raw.length < 3) throw new MissingData();
  const max = Math.max(1, ...raw.map((m) => m.n));
  const best = raw.reduce((a, b) => (b.n > a.n ? b : a), raw[0]);
  const quietest = raw.filter((m) => m.n > 0).reduce((a, b) => (b.n < a.n ? b : a), raw[0]);
  const january = data?.january as { month?: string } | undefined;
  const janMonth = txt(january?.month) ?? raw.find((m) => m.month.endsWith('-01'))?.month;
  const examples = (Array.isArray(data?.examples) ? data.examples : [])
    .map((e: { quote?: Quote; kind?: string; month?: string; n?: number }) => ({
      quote: e?.quote,
      kind: txt(e?.kind),
      month: txt(e?.month),
      n: num(e?.n),
    }))
    .filter((e: { quote?: Quote }) => !!(e.quote && txt(e.quote.text)));
  const progress = useProgress(pb, 700);

  return (
    <StagePage className="end">
      <ChapterCopy copy={copy} size="l" />
      <div
        className="month-chart"
        role="img"
        aria-label={`Messages per month. Busiest month ${monthLabel(best.month, true)} with ${fmt(best.n)} messages.`}
      >
        {raw.map((m, i) => {
          const h = Math.max(0.02, m.n / max);
          const lit = progress * raw.length;
          const on = i <= lit;
          return (
            <div
              key={m.month}
              className={`mc ${m.month === best.month ? 'peak' : ''} ${m.month === quietest.month ? 'trough' : ''} ${m.month === janMonth ? 'jan' : ''}`}
            >
              <span className="mc-rule" aria-hidden="true">
                <i
                  style={{
                    transform: `scaleY(${on ? h : 0})`,
                    transitionDelay: `${i * 32}ms`,
                  }}
                />
              </span>
              <span className="mc-label">{monthLabel(m.month)}</span>
              <span className="mc-val">{fmt(m.n)}</span>
            </div>
          );
        })}
      </div>
      <div className="chart-key" aria-hidden="true">
        <span><i className="key-swatch jan" /> January</span>
        <span><i className="key-swatch peak" /> Busiest</span>
        <span><i className="key-swatch trough" /> Quietest</span>
      </div>
      <p className="chart-caption">{txt(data?.caption) ?? 'Messages per month. Taller bars mean a louder month.'}</p>
      <div className="month-notes">
        <div className="note-row stamp" style={useDelay(pb, 120)}>
          <span className="note-k">Busiest</span>
          <span className="note-v">
            {monthLabel(best.month, true)} · {fmt(best.n)} messages
          </span>
        </div>
        <div className="note-row stamp" style={useDelay(pb, 180)}>
          <span className="note-k">Quietest</span>
          <span className="note-v">
            {monthLabel(quietest.month, true)} · {fmt(quietest.n)} messages
          </span>
        </div>
      </div>
      {examples.length > 0 && (
        <div className="month-receipts">
          {/* One receipt, not two. The second pushed the card off the bottom of a
              390x844 screen, and the busiest month is the one worth reading. */}
          {examples.slice(0, 1).map((e: { kind?: string; quote?: Quote }, i: number) => (
            <div key={`${e.kind}-${e.quote!.id}`} className="month-receipt lay" style={useDelay(pb, 220 + i * 60)}>
              <span className="receipt-kind">
                {e.kind === 'busiest' ? 'From the busiest month' : 'From the quietest month'}
              </span>
              <Sheet
                text={e.quote!.text}
                who={safeName(ctx, e.quote!.author)}
                when={accessibleTimestamp(e.quote!.ts)}
              />
            </div>
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace={`${raw.length} months`} />
      <ScreenReader>
        {`Monthly messages: ${raw.map((m) => `${monthLabel(m.month, true)} ${fmt(m.n)}`).join(', ')}.`}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 04 avatar_picker — who's in the room                                   */
/* ----------------------------------------------------------------------- */

export function AvatarPicker({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const ids: string[] = Array.isArray(data?.members) ? data.members : [];
  const listed = ids.map((i) => ctx.byId[i]).filter(Boolean);
  const people = listed.length ? listed : ctx.roster;
  if (!people.length) throw new MissingData();
  const [sel, setSel] = useState<string | null>(ctx.viewer?.id ?? null);
  const [guest, setGuest] = useState(ctx.guest && !ctx.viewer);
  const body = lines(copy.body);
  const count = num(data?.count) ?? people.length;

  const choose = (id: string) => {
    setSel(id);
    setGuest(false);
    ctx.setViewer(id);
  };
  const watch = () => {
    setSel(null);
    setGuest(true);
    ctx.setViewer('guest');
  };

  return (
    <StagePage className="end room">
      <div className="room-head">
        <h2 className="headline l">{txt(copy.headline) ?? `${count} people, one thread.`}</h2>
        <TapCue text="Tap your name to personalize" />
      </div>
      <div
        className="picker room-picker"
        role="listbox"
        aria-label="Pick yourself"
        data-interactive="1"
        data-scrollable="1"
        onClick={(e) => e.stopPropagation()}
      >
        {people.map((m, i) => {
          const on = sel === m.id;
          return (
            <button
              type="button"
              key={m.id}
              role="option"
              aria-selected={on}
              className={`tile ${on ? 'on' : ''} ${sel && !on ? 'dim' : ''} stamp`}
              style={useDelay(pb, Math.min(i, 8) * 30)}
              onClick={() => choose(m.id)}
            >
              <Avatar m={m} size={32} />
              <span className="tn">{m.name}</span>
            </button>
          );
        })}
      </div>
      <div className="room-foot" data-interactive="1" onClick={(e) => e.stopPropagation()}>
        <p className="body">
          {sel
            ? body[1] ?? `From here on, this is yours, ${ctx.byId[sel]?.name ?? ''}.`
            : guest
              ? "Just watching. That's fine too."
              : 'Pick your name to make the rest personal.'}
        </p>
        <div className="row-actions">
          {sel && (
            <button type="button" className="btn primary" onClick={ctx.next}>
              That&apos;s me
            </button>
          )}
          {!sel && !guest && (
            <button type="button" className="btn ghost" onClick={watch}>
              Just watch
            </button>
          )}
          {guest && (
            <button type="button" className="btn primary" onClick={ctx.next}>
              Continue
            </button>
          )}
          {sel && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setSel(null);
                ctx.setViewer(null);
              }}
            >
              Not me
            </button>
          )}
        </div>
      </div>
      <ChapterFoot copy={copy} trace={`${count} in the room`} />
      <ScreenReader>
        {`${people.length} members. Choose yourself to personalise the rest of the story, or choose Just watch.`}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 05 warning_card — content notice                                       */
/* ----------------------------------------------------------------------- */

export function WarningCard({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const body = lines(copy.body);
  const spicy = num(data?.approved_spicy);
  const total = num(data?.spicy_total);
  const optedOut = Array.isArray(data?.opted_out_members) ? data.opted_out_members.length : 0;
  const n = num(data?.member_count) ?? ctx.roster.length;
  const step = useSteps(pb, [120, 380]);

  return (
    <StagePage className="center warning">
      <div className="warning-shape stamp" style={useDelay(pb, 0)} aria-hidden="true" />
      <div className="warning-body stamp" style={useDelay(pb, 120)}>
        <h2 className="headline xl">{txt(copy.headline) ?? 'A heads-up before we start.'}</h2>
        {step >= 1 && (
          <div className="lede">
            {(body.length ? body : ['Some chapters quote real messages. Every quote was approved by the person who wrote it.']).map(
              (l, i) => (
                <p key={i} className="body">
                  {l}
                </p>
              )
            )}
          </div>
        )}
      </div>
      <div className="warning-tally stamp" style={useDelay(pb, 220)}>
        {spicy !== undefined && (
          <div>
            <b>{fmt(spicy)}</b>
            <span>receipts used</span>
          </div>
        )}
        {total !== undefined && (
          <div>
            <b>{fmt(total)}</b>
            <span>candidates weighed</span>
          </div>
        )}
        {optedOut > 0 && (
          <div>
            <b>{fmt(optedOut)}</b>
            <span>opted out</span>
          </div>
        )}
        {spicy === undefined && total === undefined && optedOut === 0 && (
          <div>
            <b>{fmt(n)}</b>
            <span>people in the thread</span>
          </div>
        )}
      </div>
      <ChapterFoot copy={copy} trace="please be nice about it" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 06 calendar — when the chat is alive                                   */
/* ----------------------------------------------------------------------- */

export function Calendar({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const grid: number[][] = (Array.isArray(data?.grid) ? data.grid : [])
    .map((row: unknown) => (Array.isArray(row) ? row.map((v) => num(v) ?? 0) : []))
    .filter((row: number[]) => row.length === 24);
  if (grid.length !== 7) throw new MissingData();

  const legend = data?.legend as
    | { rows?: string[]; max?: number; column_labels?: string[]; label?: string }
    | undefined;
  const rows = legend?.rows ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const columnLabels = legend?.column_labels ?? ['00', '06', '12', '18', '23'];
  const max = num(legend?.max) ?? Math.max(1, ...grid.flat());
  const examples = (Array.isArray(data?.examples) ? data.examples : [])
    .map((e: { quote?: Quote; cell?: { dow?: number; hour?: number; n?: number }; label?: string }) => ({
      quote: e?.quote,
      cell: e?.cell,
      label: txt(e?.label),
    }))
    .filter((e: { quote?: Quote; cell?: { dow?: number; hour?: number } }) => !!e.quote && !!e.cell);
  const markByCell = new Map<string, number>();
  examples.forEach((e: { cell?: { dow: number; hour: number } }, i: number) => {
    if (e.cell) markByCell.set(`${e.cell.dow}-${e.cell.hour}`, i + 1);
  });
  const level = (n: number) => (n <= 0 ? 0 : Math.min(4, 1 + Math.floor((n / Math.max(1, max)) ** 0.6 * 3.999)));
  const progress = useProgress(pb, 800);
  const lit = Math.round(progress * 168);
  const hourTick = (h: number) => (columnLabels.includes(String(h).padStart(2, '0')) ? String(h).padStart(2, '0') : '');

  return (
    <StagePage className="end">
      <ChapterCopy copy={copy} size="l" />
      <div className="heat-wrap">
        <div
          className="heat-grid"
          role="img"
          aria-label={`Messages by weekday and hour. Peak ${fmt(num(legend?.max) ?? max)} in one slot.`}
        >
          <span className="heat-corner" />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={`h${h}`} className="heat-col">
              {hourTick(h)}
            </span>
          ))}
          {rows.map((row, d) => (
            <div key={row} className="heat-rowgroup">
              <span className="heat-row">{row}</span>
              {grid[d].map((n, h) => {
                const mark = markByCell.get(`${d}-${h}`);
                return (
                  <i
                    key={`${d}-${h}`}
                    className={`heat-cell l${level(n)} ${mark ? 'marked' : ''} ${d * 24 + h < lit ? 'lit' : ''}`}
                    title={`${row} ${String(h).padStart(2, '0')}:00 — ${fmt(n)} messages`}
                  >
                    {mark ? <b>{mark}</b> : null}
                  </i>
                );
              })}
            </div>
          ))}
        </div>
        <div className="cal-legend" aria-hidden="true">
          <span>quiet</span>
          <i className="cell l0" />
          <i className="cell l1" />
          <i className="cell l2" />
          <i className="cell l3" />
          <i className="cell l4" />
          <span>loud</span>
        </div>
      </div>
      <p className="chart-caption">
        {txt(data?.caption) ?? 'Each cell counts every message sent in that weekday and hour across the year.'}
      </p>
      {examples.length > 0 && (
        <div className="heat-receipts">
          {examples.slice(0, 3).map((e: { quote?: Quote; label?: string }, i: number) => (
            <div key={e.quote!.id} className="heat-receipt lay" style={useDelay(pb, 220 + i * 60)}>
              <span className="receipt-kind">
                <b>{i + 1}</b> {e.label ?? 'From a busiest slot'}
              </span>
              <Sheet
                text={e.quote!.text}
                who={safeName(ctx, e.quote!.author)}
                when={accessibleTimestamp(e.quote!.ts)}
              />
            </div>
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace={`${fmt(168)} weekday-hours`} />
      <ScreenReader>
        {`Messages by weekday and hour. The darkest cells are the busiest slots. ${
          examples.length ? `${examples.length} real messages from those slots follow.` : ''
        }`}
      </ScreenReader>
    </StagePage>
  );
}

/* 07 peak_scroll — the loudest day / busiest minute */
export function PeakScroll({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const day = data?.day as { date?: string; n?: number; people?: number } | undefined;
  const minute = data?.minute as { ts?: string; n?: number; people?: number } | undefined;
  const hour = data?.hour as { start?: string; n?: number; people?: number } | undefined;
  const dayCount = num(day?.n) ?? num(data?.count);
  if (dayCount === undefined) throw new MissingData();

  const counts = (Array.isArray(data?.minute_counts) ? data.minute_counts : []).map((v: unknown) => num(v) ?? 0);
  const msgs = quotesAllowed
    ? (Array.isArray(data?.messages) ? data.messages : []).filter((m: { text?: string }) => txt(m?.text))
    : [];
  const peakTime = hhmm(minute?.ts) ?? hhmm(hour?.start) ?? txt(data?.minute_time) ?? 'peak';
  const peakN = num(minute?.n) ?? num(hour?.n) ?? num(data?.minute_count);
  const progress = useProgress(pb, 900);

  // 1440 minute buckets -> 24 hour columns, tallest column marked
  const buckets = counts.length >= 60 ? 24 : 0;
  const bars: number[] =
    buckets > 0
      ? Array.from({ length: buckets }, (_, i) => {
          const size = Math.floor(counts.length / buckets);
          let s = 0;
          for (let j = 0; j < size; j++) s += counts[i * size + j] ?? 0;
          return s;
        })
      : [];
  const maxBar = Math.max(1, ...bars);
  const peakIdx = bars.indexOf(maxBar);

  return (
    <StagePage className="end peak">
      <div className="peak-head">
        <Figure value={dayCount} label={`messages on ${longDate(day?.date) ?? 'the loudest day'}`} size="l" />
        {num(day?.people) !== undefined && <span className="peak-people">{fmt(day!.people!)} people talking</span>}
      </div>
      {msgs.length >= 8 ? (
        <div className="peak-feed" aria-label="Messages from the busiest hour">
          {msgs.slice(0, 9).map((m: { author?: string; text?: string; ts?: string }, i: number) => {
            const who = safeName(ctx, m.author);
            return (
              <div key={i} className={`feed-line lay ${i % 3 === 1 ? 'right' : ''}`} style={useDelay(pb, Math.min(i, 6) * 40)}>
                <p>{m.text}</p>
                {who && <span>{who}</span>}
              </div>
            );
          })}
        </div>
      ) : bars.length > 0 ? (
        <div className="peak-bars" role="img" aria-label={`Messages by hour on ${longDate(day?.date) ?? 'the busiest day'}.`}>
          {bars.map((b, i) => (
            <i
              key={i}
              className={b === maxBar ? 'peak' : ''}
              style={{
                transform: `scaleY(${progress > 0 ? Math.max(0.03, b / maxBar) : 0.03})`,
                transitionDelay: `${i * 18}ms`,
              }}
            />
          ))}
        </div>
      ) : (
        <div className="peak-plain">
          <p>The day the chat stopped being background noise.</p>
        </div>
      )}
      <div className="peak-stats">
        {peakN !== undefined && (
          <Field label={minute ? 'Busiest minute' : 'Busiest hour'}>
            {peakTime} · {fmt(peakN)} messages
          </Field>
        )}
        {bars.length > 0 && <Field label="Shape of the day">{fmtHour(bars.indexOf(maxBar))} onwards</Field>}
        {msgs.length > 0 && <Field label="Evidence">{fmt(msgs.length)} messages kept</Field>}
      </div>
      <ChapterCopy copy={copy} size="m" />
      <ChapterFoot copy={copy} trace={longDate(day?.date) ?? 'one day'} />
      <ScreenReader>
        {`Loudest day ${longDate(day?.date) ?? ''}: ${fmt(dayCount)} messages.${peakN !== undefined ? ` Peak at ${peakTime}: ${fmt(peakN)} messages.` : ''}`}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 08 clock — messages per hour                                           */
/* ----------------------------------------------------------------------- */

export function Clock({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const hourly = Array.isArray(data?.hourly) ? data.hourly : [];
  const raw = Array.isArray(data?.bars) && data.bars.length
    ? data.bars
    : hourly.map((n: number, hour: number) => ({ hour, n, label: fmtHour(hour) }));
  const bars = raw
    .map((b: { hour?: number; n?: number; label?: string }) => ({
      hour: num(b?.hour) ?? -1,
      n: num(b?.n) ?? 0,
      label: txt(b?.label),
    }))
    .filter((b: { hour: number }) => b.hour >= 0 && b.hour < 24)
    .sort((a: { hour: number }, b: { hour: number }) => a.hour - b.hour);
  if (bars.length < 24) throw new MissingData();
  const max = Math.max(1, ...bars.map((b: { n: number }) => b.n));
  const peak = num(data?.peak_hour) ?? bars.reduce((a: { n: number }, b: { n: number }) => (b.n > a.n ? b : a), bars[0]).hour;
  const quiet = num(data?.quiet_hour) ?? bars.reduce((a: { n: number }, b: { n: number }) => (b.n < a.n ? b : a), bars[0]).hour;
  const examples = (Array.isArray(data?.examples) ? data.examples : [])
    .map((e: { quote?: Quote; kind?: string; hour?: number; n?: number }) => ({
      quote: e?.quote,
      kind: txt(e?.kind),
      hour: num(e?.hour),
      n: num(e?.n),
    }))
    .filter((e: { quote?: Quote }) => !!(e.quote && txt(e.quote.text)));
  const progress = useProgress(pb, 700);
  const hh = (h: number) => String(h).padStart(2, '0');

  return (
    <StagePage className="end clockpage">
      <ChapterCopy copy={copy} size="l" />
      <div className="clock-bars" role="img" aria-label={`Messages by hour of day. Peak at ${fmtHour(peak)}.`}>
        {bars.map((b: { hour: number; n: number; label?: string }, i: number) => (
          <div key={b.hour} className={`cb ${b.hour === peak ? 'peak' : ''} ${b.hour === quiet ? 'quiet' : ''}`}>
            <span className="cb-track" aria-hidden="true">
              <i style={{ transform: `scaleY(${Math.max(0.008, progress * (b.n / max))})` }} />
            </span>
            <span className="cb-label">{b.hour % 3 === 0 ? hh(b.hour) : ''}</span>
            <span className="cb-title">{b.label ?? fmtHour(b.hour)}</span>
          </div>
        ))}
      </div>
      <div className="chart-key" aria-hidden="true">
        <span><i className="key-swatch peak" /> Peak hour</span>
        <span><i className="key-swatch trough" /> Quietest hour</span>
      </div>
      <p className="chart-caption">
        {txt(data?.caption) ?? 'Each bar is one hour of the day, summed across the whole year.'}
      </p>
      {examples.length > 0 && (
        <div className="clock-receipts">
          {examples.slice(0, 2).map((e: { quote?: Quote; kind?: string; hour?: number }, i: number) => (
            <div key={e.quote!.id} className="clock-receipt lay" style={useDelay(pb, 180 + i * 60)}>
              <span className="receipt-kind">
                {e.kind === 'quiet' ? 'From the deadest hour' : 'From the peak hour'} · {fmtHour(e.hour ?? 0)}
              </span>
              <Sheet
                text={e.quote!.text}
                who={safeName(ctx, e.quote!.author)}
                when={accessibleTimestamp(e.quote!.ts)}
              />
            </div>
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace="by the hour" />
      <ScreenReader>
        {`Busiest hour ${fmtHour(peak)} with ${fmt(max)} messages. Quietest hour ${fmtHour(quiet)}.`}
      </ScreenReader>
    </StagePage>
  );
}

/* 08b streak — the longest run, and the silence that broke it */
export function Streak({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const s = data?.streak as
    | { days?: number; start?: string; end?: string; keepers?: { member?: string; messages?: number }[]; opener?: Quote }
    | undefined;
  const days = num(s?.days) ?? num(data?.streak_days);
  if (days === undefined) throw new MissingData();
  const gap = data?.gap as
    | { days?: number; hours?: number; from?: string; to?: string; breaker?: string; after?: Quote }
    | undefined;
  const gapDays = num(gap?.days);
  const gapHours = num(gap?.hours);
  const keepers = (Array.isArray(s?.keepers) ? s!.keepers : []).filter((k) => !!ctx.byId[k?.member ?? '']);
  const opener = quotesAllowed ? (s?.opener as Quote) ?? null : null;
  const revival = quotesAllowed ? (data?.revival as Quote) ?? null : null;
  const after = quotesAllowed ? (gap?.after as Quote) ?? null : null;
  const quotes = [opener, revival, after].filter((q): q is Quote => !!(q && txt(q.text)));
  const deduped = quotes.filter((q, i) => quotes.findIndex((x) => x.id === q.id) === i);
  const progress = useProgress(pb, 800);
  const cells = Math.min(40, Math.max(7, Math.round(days)));

  return (
    <StagePage className="end streak">
      <div className="streak-head">
        <Figure value={days} label="days in a row" size="xl" />
        <p className="streak-line">Nobody let it die.</p>
        {s?.start && s?.end && <span className="streak-span">{shortDate(s.start)} — {shortDate(s.end)}</span>}
      </div>
      <div className="streak-strip" role="img" aria-label={`${days} consecutive days with at least one message.`}>
        {Array.from({ length: cells }).map((_, i) => (
          <i key={i} className={progress * cells > i ? 'on' : ''} style={{ transitionDelay: `${i * 22}ms` }} />
        ))}
      </div>
      {keepers.length > 0 && (
        <div className="streak-keepers">
          <span className="receipt-kind">Kept it alive</span>
          {keepers.slice(0, 3).map((k, i) => (
            <Person
              key={k.member}
              m={ctx.byId[k.member!]}
              avatar={22}
              detail={k.messages !== undefined ? `${fmt(k.messages)} messages` : undefined}
              className={i === 0 ? 'lead' : ''}
            />
          ))}
        </div>
      )}
      {(gapDays !== undefined || gapHours !== undefined) && (
        <div className="streak-gap">
          <span className="receipt-kind">Then silence</span>
          <span className="streak-gap-time">
            {gapDays !== undefined && gapDays >= 1 ? `${fmt(gapDays)} days` : `${fmt(gapHours ?? 0)} hours`}
            {gap?.from ? ` from ${shortDate(gap.from)}` : ''}
            {gap?.to ? ` to ${shortDate(gap.to)}` : ''}
          </span>
          {gap?.breaker && ctx.byId[gap.breaker] && (
            <span className="streak-gap-who">{ctx.byId[gap.breaker].name} broke it.</span>
          )}
        </div>
      )}
      {deduped.length > 0 && (
        <div className="streak-quotes">
          {deduped.slice(0, 2).map((q, i) => (
            <div key={q.id} className="streak-quote lay" style={useDelay(pb, 220 + i * 60)}>
              <span className="receipt-kind">{i === 0 ? 'The first words back' : 'And then this'}</span>
              <Sheet text={q.text} who={safeName(ctx, q.author)} when={accessibleTimestamp(q.ts)} />
            </div>
          ))}
        </div>
      )}
      <ChapterCopy copy={copy} size="m" />
      <ChapterFoot copy={copy} trace="the uninterrupted run" />
      <ScreenReader>
        {`${days} days in a row. Longest silence ${gapHours ?? 0} hours.`}
      </ScreenReader>
    </StagePage>
  );
}

/* 09 reply_web — who talks to who */
export function ReplyWeb({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const rawPairs = Array.isArray(data?.ranked_pairs)
    ? data.ranked_pairs
    : Array.isArray(data?.top_pairs)
      ? data.top_pairs
      : [];
  const pairs = rawPairs
    .map((p: { a?: string; b?: string; source?: string; target?: string; count?: number }) => ({
      a: txt(p?.a) ?? txt(p?.source),
      b: txt(p?.b) ?? txt(p?.target),
      count: num(p?.count),
    }))
    .filter((p: { a?: string; b?: string }) => !!(p.a && p.b && ctx.byId[p.a] && ctx.byId[p.b]))
    .slice(0, 8);
  if (pairs.length < 3) throw new MissingData();
  const maxPair = Math.max(1, ...pairs.map((p: { count?: number }) => p.count ?? 0));

  const exchange = (Array.isArray(data?.exchange) ? data.exchange : [])
    .map((e: { quote?: Quote; pair?: { a?: string; b?: string } }) => ({ quote: e?.quote, pair: e?.pair }))
    .filter((e: { quote?: Quote }) => !!(e.quote && txt(e.quote.text)));
  const progress = useProgress(pb, 800);

  return (
    <StagePage className="end exp-page web">
      <ChapterCopy copy={copy} size="m" />
      <div className="exp-scroll-col" data-scrollable="1">
        <div className="rel-pair-deck" role="list" aria-label={`Top ${pairs.length} reply pairs.`}>
          {pairs.map((p: { a: string; b: string; count?: number }, i: number) => {
            const ma = ctx.byId[p.a];
            const mb = ctx.byId[p.b];
            return (
              <div key={`${p.a}-${p.b}`} role="listitem" className={`rel-pair-card ${i === 0 ? 'lead' : ''} lay`} style={useDelay(pb, i * 35)}>
                <div className="rel-pair-top">
                  <div className="rel-pair-people">
                    <span className="rel-rank">#{i + 1}</span>
                    <Avatar m={ma} size={28} ring={i === 0} />
                    <span className="rel-name">{ma.name}</span>
                    <svg className="rel-link-ico" viewBox="0 0 20 12" aria-hidden="true">
                      <path d="M2 6h16M14 2l4 4-4 4M6 2 2 6l4 4" />
                    </svg>
                    <Avatar m={mb} size={28} ring={i === 0} />
                    <span className="rel-name">{mb.name}</span>
                  </div>
                  <b className="rel-count">{p.count !== undefined ? fmt(p.count) : ''}</b>
                </div>
                <Meter ratio={progress * ((p.count ?? 0) / maxPair)} accent={i === 0} height={6} />
              </div>
            );
          })}
        </div>

        {exchange.length > 0 && (
          <div className="web-exchange">
            <span className="section-kicker">Top duo in the wild</span>
            {exchange.slice(0, 2).map((e: { quote?: Quote }, i: number) => (
              <div key={e.quote!.id} className="web-exchange-quote lay" style={useDelay(pb, 220 + i * 70)}>
                <Sheet
                  text={e.quote!.text}
                  who={safeName(ctx, e.quote!.author)}
                  when={accessibleTimestamp(e.quote!.ts)}
                  variant={i % 2 === 0 ? 'incoming' : 'outgoing'}
                  typingDelay={i * 150}
                />
              </div>
            ))}
          </div>
        )}
      </div>
      <ScreenReader>
        {`Top reply pair: ${ctx.byId[pairs[0].a].name} and ${ctx.byId[pairs[0].b].name}.`}
      </ScreenReader>
    </StagePage>
  );
}

/* 10 word_tetris — words of the year */
export function WordTetris({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const words: {
    word: string;
    count: number;
    peak_month?: string;
    burst?: number;
    top_user?: string;
    top_user_count?: number;
    examples?: Quote[];
  }[] = (Array.isArray(data?.words) ? data.words : [])
    .map((w: {
      word?: string;
      count?: number;
      peak_month?: string;
      burst?: number;
      top_user?: string;
      top_user_count?: number;
      examples?: Quote[];
    }) => ({
      word: txt(w?.word) ?? '',
      count: num(w?.count) ?? 0,
      peak_month: txt(w?.peak_month),
      burst: num(w?.burst),
      top_user: txt(w?.top_user),
      top_user_count: num(w?.top_user_count),
      examples: Array.isArray(w?.examples) ? w.examples.filter((q) => !!txt(q?.text)) : [],
    }))
    .filter((w: { word: string }) => !!w.word)
    .slice(0, 6);
  if (!words.length) throw new MissingData();
  const max = Math.max(1, ...words.map((w) => w.count));
  const woy = data?.word_of_year as { word?: string } | string | undefined;
  const eoy = data?.emoji_of_year as { emoji?: string } | string | undefined;
  const yearWord = (typeof woy === 'string' ? txt(woy) : txt(woy?.word)) ?? words[0].word;
  const yearEmoji = typeof eoy === 'string' ? txt(eoy) : txt(eoy?.emoji);
  const yearExamples = (Array.isArray(data?.examples) ? data.examples : [])
    .filter((q: Quote) => !!txt(q?.text));
  const progress = useProgress(pb, 700);
  const withExamples = words.filter((w) => w.examples && w.examples.length > 0).slice(0, 3);

  return (
    <StagePage className="end words">
      <div className="words-hero stamp" style={useDelay(pb, 0)}>
        <span className="words-k">Word of the year</span>
        <h2 className="headline xl words-word">{yearWord}</h2>
        {yearEmoji && <span className="words-emoji" aria-hidden="true">{yearEmoji}</span>}
      </div>
      <div className="words-list">
        {words.map((w, i) => (
          <div key={w.word} className="word-row lay" style={useDelay(pb, 60 + i * 36)}>
            <span className="word">{w.word}</span>
            <Meter ratio={progress * (w.count / max)} accent={i === 0} height={5} />
            <span className="word-n">{fmt(w.count)}</span>
            <span className="word-m">{w.peak_month ? monthLabel(w.peak_month) : ''}</span>
          </div>
        ))}
      </div>
      {withExamples.length > 0 ? (
        <div className="word-examples">
          {/* One word in the wild, not two. The second quote pushed the footnote
              and the copy clean off the bottom of a 390x844 screen; the caption
              already says "in the wild", so one receipt makes the point. */}
          {withExamples.slice(0, 1).map((w) => (
            <div key={w.word} className="word-example">
              <span className="receipt-kind">“{w.word}” in the wild</span>
              {w.examples!.slice(0, 1).map((q) => (
                <Sheet
                  key={q.id}
                  text={q.text}
                  who={safeName(ctx, q.author)}
                  when={accessibleTimestamp(q.ts)}
                />
              ))}
            </div>
          ))}
        </div>
      ) : yearExamples.length > 0 ? (
        <div className="word-examples">
          <div className="word-example">
            <span className="receipt-kind">“{yearWord}” in the wild</span>
            {yearExamples.slice(0, 1).map((q: Quote) => (
              <Sheet
                key={q.id}
                text={q.text}
                who={safeName(ctx, q.author)}
                when={accessibleTimestamp(q.ts)}
              />
            ))}
          </div>
        </div>
      ) : null}
      <p className="chart-caption">{txt(data?.caption) ?? 'Bars show relative uses. The list also names who used each word most.'}</p>
      <ChapterCopy copy={copy} size="m" />
      <ChapterFoot copy={copy} trace={`${words.length} words that kept coming back`} />
      <ScreenReader>{`Top words: ${words.map((w) => `${w.word} (${fmt(w.count)})`).join(', ')}.`}</ScreenReader>
    </StagePage>
  );
}

/* 11 lifecycle — inside-joke lifecycle, chart untouched by the redesign */
export function Lifecycle({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const phrase = txt(data?.phrase);
  const monthly: { month: string; n: number }[] = (Array.isArray(data?.monthly) ? data.monthly : [])
    .map((m: { month?: string; n?: number }) => ({
      month: txt(m?.month) ?? '',
      n: num(m?.n) ?? 0,
    }))
    .filter((m: { month: string }) => !!m.month);
  if (!phrase || monthly.length < 2) throw new MissingData();

  const W = 660;
  const H = 280;
  const padX = 36;
  const padTop = 34;
  const padBottom = 42;
  const max = Math.max(1, ...monthly.map((m) => m.n));
  const x = (i: number) => padX + (i / Math.max(1, monthly.length - 1)) * (W - padX * 2);
  const y = (n: number) => H - padBottom - (n / max) * (H - padTop - padBottom);
  const line = monthly.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(m.n).toFixed(1)}`).join(' ');
  const area = `${line} L${x(monthly.length - 1).toFixed(1)},${H - padBottom} L${x(0).toFixed(1)},${H - padBottom} Z`;

  const peakIdx = monthly.reduce((best, m, i) => (m.n > monthly[best].n ? i : best), 0);
  const firstIdx = Math.max(0, monthly.findIndex((m) => m.n > 0));
  const reverseLast = [...monthly].reverse().findIndex((m) => m.n > 0);
  const lastIdx = reverseLast >= 0 ? monthly.length - 1 - reverseLast : monthly.length - 1;
  const alive = data?.alive === true;
  const born = txt(data?.born?.month) ?? monthly[firstIdx].month;
  const peak = txt(data?.peak?.month) ?? monthly[peakIdx].month;
  const lastSeen = txt(data?.last_seen?.month) ?? monthly[lastIdx].month;
  const sample: Quote | null = quotesAllowed
    ? ((data?.peak_quote ?? data?.first ?? data?.last) as Quote | undefined) ?? null
    : null;
  const count = num(data?.count);
  const beats = useSteps(pb, [900, 2100, 3300]);

  return (
    <StagePage className="end jokepage">
      <ChapterCopy copy={copy} size="l" />
      <div className="phrase-tag stamp" style={useDelay(pb, 0)}>
        <span>“{phrase}”</span>
        {count !== undefined && <small>{fmt(count)} times</small>}
      </div>
      <div className="life-wrap">
        <svg
          className="life"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Usage of "${phrase}" across ${monthly.length} months. Born ${monthLabel(born)}, peaked ${monthLabel(peak)}, ${
            alive ? 'still alive' : `last seen ${monthLabel(lastSeen)}`
          }.`}
        >
          <path d={area} className="life-fill" />
          <path d={line} className="life-line" pathLength={1} />
          {monthly.map((m, i) => (
            <text key={`${m.month}-${i}`} x={x(i)} y={H - 14} className="life-label">
              {monthLabel(m.month)?.slice(0, 3) || m.month.slice(5)}
            </text>
          ))}
          {beats >= 1 && (
            <g className="pop">
              <circle cx={x(firstIdx)} cy={y(monthly[firstIdx].n)} r="5" className="life-dot a" />
              <text x={x(firstIdx)} y={y(monthly[firstIdx].n) - 12} className="life-mk">
                born
              </text>
            </g>
          )}
          {beats >= 2 && (
            <g className="pop">
              <circle cx={x(peakIdx)} cy={y(monthly[peakIdx].n)} r="6" className="life-dot b" />
              <text x={x(peakIdx)} y={y(monthly[peakIdx].n) - 12} className="life-mk">
                peak
              </text>
            </g>
          )}
          {beats >= 3 && (
            <text
              x={x(monthly.length - 1) - 4}
              y={y(monthly[lastIdx].n) - 12}
              className="life-mk"
              textAnchor="end"
            >
              {alive ? 'alive' : 'last seen'}
            </text>
          )}
        </svg>
      </div>
      {txt(sample?.text) && (
        <div className="joke-ha lay" style={useDelay(pb, 400)}>
          <Sheet text={sample!.text} who={safeName(ctx, sample!.author)} when={accessibleTimestamp(sample!.ts)} />
        </div>
      )}
      <ChapterFoot copy={copy} trace="inside jokes, ranked" />
      <ScreenReader>
        {`Inside joke "${phrase}": born ${monthLabel(born)}, peaked ${monthLabel(peak)}, ${
          alive ? 'still alive' : `last seen ${monthLabel(lastSeen)}`
        }.`}
      </ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 12 emoji_census — the emoji census                                     */
/* ----------------------------------------------------------------------- */

export function EmojiCensus({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const top: { emoji: string; count: number; pct?: number }[] = (Array.isArray(data?.group_top) ? data.group_top : [])
    .map((e: { emoji?: string; count?: number; pct?: number }) => ({
      emoji: txt(e?.emoji) ?? '',
      count: num(e?.count) ?? 0,
      pct: num(e?.pct),
    }))
    .filter((e: { emoji: string }) => !!e.emoji);
  if (!top.length) throw new MissingData();
  const total = num(data?.total);
  const distinct = num(data?.distinct);
  const per = num(data?.per_message);
  const owned = (Array.isArray(data?.owned) ? data.owned : []) as { member?: string; emoji?: string; count?: number }[];
  const showcase = (Array.isArray(data?.showcase) ? data.showcase : []).filter((q: Quote) => !!txt(q?.text));
  const progress = useProgress(pb, 700);

  // The census slide paints its own figures (total, bars, distinct count), so
  // the first body line is a duplicate. The second one is the finding: the
  // group's 😭 count against its entire written laughter. That line carries
  // numbers the slide does not otherwise print, so it survives the prune.
  const extra = pruneRepeatCopy(copy, [total], [top[0].emoji]).body;

  return (
    <StagePage className="end emoji">
      <div className="emoji-hero">
        <span className="emoji-face stamp" style={useDelay(pb, 0)} aria-hidden="true">
          {top[0].emoji}
        </span>
        <div className="emoji-facts">
          <h2 className="headline l">{txt(copy.headline) ?? `${top[0].emoji} won the year.`}</h2>
          {total !== undefined && <p className="body">{fmt(total)} reactions across {fmt(top.length)} finalists.</p>}
        </div>
      </div>
      <div className="emoji-board">
        {top.slice(0, 6).map((e, i) => (
          <div key={e.emoji + i} className="emoji-row lay" style={useDelay(pb, 60 + i * 36)}>
            <span className="emoji-glyph">{e.emoji}</span>
            <Meter ratio={progress * (e.count / Math.max(1, top[0].count))} accent={i === 0} height={5} />
            <span className="emoji-n">{e.pct !== undefined ? `${fmt(e.pct)}%` : fmt(e.count)}</span>
          </div>
        ))}
      </div>
      {(distinct !== undefined || per !== undefined) && (
        <div className="emoji-small note-row">
          {distinct !== undefined && (
            <span>
              <b>{fmt(distinct)}</b> different emojis
            </span>
          )}
          {per !== undefined && (
            <span>
              <b>{fmt(per)}</b> per message
            </span>
          )}
        </div>
      )}
      {owned.length > 0 && (
        <div className="emoji-owned">
          {owned.slice(0, 3).map((o, i) => (
            <Person
              key={i}
              m={o.member ? ctx.byId[o.member] : undefined}
              avatar={22}
              detail={o.emoji ? `${o.emoji}${o.count ? ` ${fmt(o.count)}` : ''}` : undefined}
            />
          ))}
        </div>
      )}
      {showcase.length > 0 && (
        <div className="emoji-showcase">
          <span className="receipt-kind">Text + emoji, never emoji-only</span>
          {/* One quote earns the slide; the bars above are the argument. */}
          {showcase.slice(0, 1).map((q: Quote) => (
            <div key={q.id} className="emoji-showcase-quote lay" style={useDelay(pb, 220)}>
              <Sheet text={q.text} who={safeName(ctx, q.author)} when={accessibleTimestamp(q.ts)} />
            </div>
          ))}
        </div>
      )}
      <p className="chart-caption">
        {txt(data?.caption) ?? "Each bar is one emoji's share of every icon sent."}
      </p>
      {extra.length > 0 && (
        <p className="emoji-finding body">{extra[0]}</p>
      )}
      {/* The hero already carries the headline and the body, so the foot only
          closes with the footnote that explains the method. */}
      <ChapterFoot copy={copy} trace="the emoji census" />
    </StagePage>
  );
}
