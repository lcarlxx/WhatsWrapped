import { useRef, useState } from 'react';
import type { Quote, SlideProps } from '../types';
import { downloadNodeAsPng } from '../capture';
import {
  MissingData,
  accessibleTimestamp,
  fmt,
  fmtHour,
  fmtHourWord,
  lines,
  nameOf,
  num,
  pruneRepeatCopy,
  quoteGroups,
  quoteList,
  safeName,
  toQuote,
  txt,
} from '../lib';
import { Axis, Avatar, ChapterCopy, ChapterFoot, Figure, Meter, Person, Row, ScreenReader, Sheet, TapCue } from '../prim';
import { Field, Slot, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';

/* ----------------------------------------------------------------------- */
/* 32 transition — that was us                                            */
/* ----------------------------------------------------------------------- */

export function Transition({ copy, ctx, data }: SlideProps) {
  const pb = usePlayback();
  const viewer = ctx.viewer;
  const body = lines(copy.body);
  return (
    <StagePage className="center transition">
      <div className="transition-rule stamp" style={useDelay(pb, 0)} aria-hidden="true" />
      <div className="transition-copy stamp" style={useDelay(pb, 80)}>
        <h2 className="headline l">{txt(copy.headline) ?? 'That was us.'}</h2>
        {body.map((l, i) => (
          <p key={i} className="body">
            {l}
          </p>
        ))}
      </div>
      {viewer && (
        <div className="transition-you stamp" style={useDelay(pb, 160)}>
          <Avatar m={viewer} size={40} />
          <span>
            From here on: <b>{viewer.name}</b>
          </span>
        </div>
      )}
      <ChapterFoot copy={copy} trace={txt(data?.note) ?? 'now it gets personal'} />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 33 stats_stack — your numbers                                          */
/* ----------------------------------------------------------------------- */

export function StatsStack({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const cards: { id?: string; label?: string; value?: number; suffix?: string }[] = (
    Array.isArray(data?.cards) ? data.cards : []
  ).filter((c: { label?: string; value?: unknown }) => txt(c?.label) && num(c?.value) !== undefined);
  const messages = num(data?.messages);
  const words = num(data?.words);
  const share = num(data?.share_pct);
  const rank = num(data?.rank);
  const of = num(data?.of) ?? ctx.roster.length;
  const active = num(data?.active_days);
  const peak = num(data?.peak_hour);
  const emoji = txt(data?.favorite_emoji);
  if (!cards.length && messages === undefined) throw new MissingData();
  const progress = useProgress(pb, 800);
  const lead = cards[0] ?? { label: 'Messages', value: messages };
  // The figures below are painted at display size; copy that repeats them is
  // dropped rather than printed a second time in a smaller voice.
  const spoken = pruneRepeatCopy(copy, [
    lead.value ?? 0, ...cards.slice(1).map((c) => c.value ?? 0), active ?? 0, words ?? 0,
  ], [tx(lead.label), ...cards.slice(1).map((c) => c.label)]);

  return (
    <StagePage className="end stats">
      <div className="stats-head">
        <Trace>{you.name}</Trace>
        <ChapterCopy copy={{ ...copy, headline: spoken.headline, body: spoken.body }} size="m" />
      </div>
      <div className="stats-lead">
        <Figure value={lead.value ?? 0} suffix={lead.suffix} label={tx(lead.label)} size="xl" />
        {(rank !== undefined || share !== undefined) && (
          <div className="stats-tags">
            {rank !== undefined && (
              <span className="tag">
                #{rank} of {of}
              </span>
            )}
            {share !== undefined && <span className="tag">{fmt(share)}% of the chat</span>}
          </div>
        )}
      </div>
      <div className="stats-grid">
        {cards.slice(1).map((c, i) => (
          <div key={c.id ?? i} className="stat lay" style={useDelay(pb, 80 + i * 40)}>
            <b className="stat-v">
              {fmt(c.value!)}
              {c.suffix ? <i>{c.suffix}</i> : null}
            </b>
            <span className="stat-k">{c.label}</span>
          </div>
        ))}
        {cards.length <= 1 && active !== undefined && (
          <div className="stat lay">
            <b className="stat-v">{fmt(active)}</b>
            <span className="stat-k">active days</span>
          </div>
        )}
        {cards.length <= 2 && peak !== undefined && (
          <div className="stat lay" style={useDelay(pb, 120)}>
            <b className="stat-v">{fmtHour(peak)}</b>
            <span className="stat-k">peak hour</span>
          </div>
        )}
        {cards.length <= 3 && emoji && (
          <div className="stat lay" style={useDelay(pb, 160)}>
            <b className="stat-v stat-emoji">{emoji}</b>
            <span className="stat-k">favourite emoji</span>
          </div>
        )}
      </div>
      {txt(data?.fun_fact) && (
        <div className="callout-strip personal-fact">
          <span className="callout-k">Personal Fun Fact</span>
          <span className="callout-v">{txt(data?.fun_fact)}</span>
        </div>
      )}
      {words !== undefined && (
        <p className="stats-words" style={{ ['--w' as string]: `${Math.min(1, progress)}` }}>
          {fmt(words)} words, which is approximately {fmt(Math.round(words / 250))} pages nobody printed.
        </p>
      )}
      <ChapterFoot copy={copy} trace="your numbers" />
      <ScreenReader>{`${you.name}: ${cards.map((c) => `${c.label} ${fmt(c.value!)}`).join(', ')}.`}</ScreenReader>
    </StagePage>
  );
}

const tx = (s?: string) => txt(s);

/* ----------------------------------------------------------------------- */
/* 34 radar — your archetype (radar draws itself even in review fallback)   */
/* ----------------------------------------------------------------------- */

const AXIS_LABELS: Record<string, string> = {
  volume: 'Volume',
  night: 'Night',
  chaos: 'Chaos',
  warmth: 'Warmth',
  curiosity: 'Curiosity',
  lore: 'Lore',
};

export function Radar({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const radar = (data?.radar ?? {}) as Record<string, number>;
  const axes = Object.keys(radar).filter((k) => num(radar[k]) !== undefined);
  if (!axes.length) throw new MissingData();
  const values = axes.map((k) => Math.max(0, Math.min(100, num(radar[k]) ?? 0)));
  const approved = data?.title_approved === true;
  const title = txt(data?.title);
  const traits = (Array.isArray(data?.traits) ? data.traits : []).map(txt).filter(Boolean).slice(0, 3) as string[];
  const progress = useProgress(pb, 900);

  const W = 260;
  const C = W / 2;
  const R = 96;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = (v / 100) * R;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;
  };
  const shape = values
    .map((v, i) => {
      const [x, y] = pt(i, v * progress);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <StagePage className="end radar">
      <div className="radar-head">
        <Trace>{you.name}&apos;s archetype</Trace>
        <h2 className="headline l">{approved && title ? title : txt(copy.headline) ?? 'Computed, not yet signed off.'}</h2>
      </div>
      <div className="radar-frame" role="img" aria-label={`Six-axis profile: ${axes.map((a, i) => `${AXIS_LABELS[a] ?? a} ${Math.round(values[i])}`).join(', ')}.`}>
        <svg viewBox={`0 0 ${W} ${W}`} aria-hidden="true">
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <polygon
              key={f}
              className="radar-grid"
              points={axes.map((_, i) => pt(i, 100 * f).join(',')).join(' ')}
            />
          ))}
          {axes.map((_, i) => {
            const [x, y] = pt(i, 100);
            return <line key={i} className="radar-spoke" x1={C} y1={C} x2={x} y2={y} />;
          })}
          <path className="radar-shape" d={`${shape} Z`} />
          {values.map((v, i) => {
            const [x, y] = pt(i, Math.max(2, v * progress));
            return <circle key={i} className="radar-dot" cx={x} cy={y} r="2.6" />;
          })}
        </svg>
        <div className="radar-labels" aria-hidden="true">
          {axes.map((a, i) => {
            const [x, y] = pt(i, 122);
            return (
              <span key={a} style={{ left: `${(x / W) * 100}%`, top: `${(y / W) * 100}%` }}>
                {AXIS_LABELS[a] ?? a}
              </span>
            );
          })}
        </div>
      </div>
      {traits.length > 0 && (
        <ul className="radar-traits">
          {traits.map((t, i) => (
            <li key={i} className="lay" style={useDelay(pb, i * 60)}>
              {t}
            </li>
          ))}
        </ul>
      )}
      {!approved && <p className="radar-note">Title still in human review. The shape is computed; the words aren&apos;t final.</p>}
      <ChapterFoot copy={copy} trace="six axes, no verdict" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 35 signature_card — your signatures                                    */
/* ----------------------------------------------------------------------- */

export function SignatureCard({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const word = txt(data?.word);
  const wordCount = num(data?.word_count);
  const emoji = txt(data?.emoji);
  const emojiCount = num(data?.emoji_count);
  const phrase = txt(data?.catchphrase);
  const phraseCount = num(data?.catchphrase_count);
  const peak = num(data?.peak_hour);
  const longest = num(data?.longest_message_words);
  if (!word && !emoji && !phrase) throw new MissingData();
  const steps = useSteps(pb, [0, 260, 520]);

  return (
    <StagePage className="end sig">
      <div className="sig-head">
        <Trace>{you.name}&apos;s fingerprints</Trace>
      </div>
      <div className="sig-stamps">
        {word && (
          <div className="sig-stamp stamp" style={{ ['--tilt' as string]: '-2deg' }}>
            <b>{word}</b>
            {wordCount !== undefined && <span>{fmt(wordCount)}×</span>}
          </div>
        )}
        {emoji && (
          <div className="sig-stamp emoji stamp" style={{ ...useDelay(pb, 120), ['--tilt' as string]: '1.6deg' }}>
            <b>{emoji}</b>
            {emojiCount !== undefined && <span>{fmt(emojiCount)}×</span>}
          </div>
        )}
      </div>
      {phrase && (
        <div className="sig-phrase stamp" style={useDelay(pb, 240)}>
          <span className="sig-k">Your catchphrase</span>
          <q>{phrase}</q>
          {phraseCount !== undefined && <span className="sig-n">said {fmt(phraseCount)} times</span>}
        </div>
      )}
      <div className="sig-facts">
        {peak !== undefined && stepOk(steps, 1) && <Field label="Peak hour">{fmtHourWord(peak)}</Field>}
        {longest !== undefined && stepOk(steps, 1) && <Field label="Longest text">{fmt(longest)} words</Field>}
      </div>
      {Array.isArray(data?.word_examples) && data.word_examples.length > 0 && (
        <div className="sig-examples">
          <Trace>In your own words (&ldquo;{word}&rdquo;)</Trace>
          <div className="sig-ex-list">
            {data.word_examples.slice(0, 2).map((q: Quote, idx: number) => (
              <Sheet
                key={q.id ?? idx}
                text={q.text}
                who={you.name}
                when={accessibleTimestamp(q.ts)}
                typingDelay={idx * 140}
              />
            ))}
          </div>
        </div>
      )}
      <ChapterCopy copy={copy} size="m" />
      <ChapterFoot copy={copy} trace="your signatures" />
    </StagePage>
  );
}

const stepOk = (n: number, at: number) => n >= at;

/* ----------------------------------------------------------------------- */
/* 36 spotlight — your best / worst moment                                */
/* ----------------------------------------------------------------------- */

export function Spotlight({ chapter, data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const worst = chapter.id === 'your_worst_moment' || /worst|caught/i.test(chapter.title);
  const longestMono = quotesAllowed && data?.longest_monologue ? toQuote(data.longest_monologue) : null;
  const monoWords = num(data?.longest_monologue?.words);
  const quotes = quotesAllowed ? quoteList(data, ['quotes', 'examples', 'items']) : [];
  const mainQuote = quotes[0] ?? null;
  const replies: Quote[] =
    quotesAllowed && Array.isArray(data?.replies)
      ? data.replies.map(toQuote).filter((q: Quote | null): q is Quote => !!q)
      : [];

  return (
    <StagePage className={`end exp-page spotlight ${worst ? 'worst' : 'best'}`}>
      <div className="spot-beam" aria-hidden="true">
        <i style={{ opacity: pb.paused ? 0.5 : 0.4 }} />
      </div>
      <div className="spotlight-head">
        <ChapterCopy copy={copy} size="m" />
      </div>

      <div className="exp-scroll-col" data-scrollable="1">
        {!worst && longestMono && (
          <div className="spotlight-block lay" style={useDelay(pb, 40)}>
            <span className="section-kicker">
              Your longest text{monoWords ? ` · ${fmt(monoWords)} words` : ''}
            </span>
            <Sheet
              text={longestMono.text}
              who={safeName(ctx, longestMono.author) ?? you.name}
              when={accessibleTimestamp(longestMono.ts)}
              typingDelay={0}
            />
          </div>
        )}

        {mainQuote && (!longestMono || mainQuote.id !== longestMono.id || worst) && (
          <div className="spotlight-block lay" style={useDelay(pb, 140)}>
            <span className="section-kicker">
              {worst ? 'Caught in 4K' : 'Peak crowd reaction'}
            </span>
            <Sheet
              text={mainQuote.text}
              who={safeName(ctx, mainQuote.author) ?? you.name}
              when={accessibleTimestamp(mainQuote.ts)}
              typingDelay={worst ? 0 : 180}
            />
            {replies.length > 0 && (
              <div className="wa-thread-replies">
                {replies.slice(0, 3).map((rep, idx) => (
                  <Sheet
                    key={rep.id ?? idx}
                    text={rep.text}
                    who={safeName(ctx, rep.author) ?? 'Chat'}
                    when={accessibleTimestamp(rep.ts)}
                    variant="incoming"
                    typingDelay={240 + idx * 140}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {!longestMono && !mainQuote && (
          <div className="spotlight-empty">
            <p className="body">
              {worst
                ? 'Somehow you kept your record spotless this year.'
                : 'Your best moments were probably all in voice notes.'}
            </p>
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 37 testimony_swipe — what people say about you (payload: word_cloud)    */
/* ----------------------------------------------------------------------- */

export function Testimony({ data, copy, ctx }: SlideProps) {
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const words: { word: string; weight: number }[] = (Array.isArray(data?.words) ? data.words : [])
    .map((w: { word?: string; weight?: number }) => ({ word: txt(w?.word) ?? '', weight: num(w?.weight) ?? 0 }))
    .filter((w: { word: string }) => !!w.word)
    .slice(0, 20);
  const topics: { topic?: string; n?: number }[] = (Array.isArray(data?.topics) ? data.topics : [])
    .map((t: { topic?: string; n?: number }) => ({ topic: txt(t?.topic), n: num(t?.n) }))
    .filter((t: { topic?: string }) => !!t.topic)
    .slice(0, 4);
  const niceList: Quote[] = (Array.isArray(data?.nice) ? data.nice : []).filter((q: Quote) => q && txt(q.text));
  const rudeList: Quote[] = (Array.isArray(data?.rude) ? data.rude : []).filter((q: Quote) => q && txt(q.text));
  if (!words.length && !topics.length && !niceList.length && !rudeList.length) throw new MissingData();

  const top = words.slice(0, 5).map((w) => w.word);

  return (
    <StagePage className="end testimony">
      <ChapterCopy copy={copy} size="m" />

      <div className="exp-scroll-col" data-scrollable="1">
        {niceList.length > 0 && (
          <>
            <span className="section-kicker">What they praised ({niceList.length})</span>
            {niceList.slice(0, 6).map((q, i) => (
              <Sheet
                key={q.id ?? i}
                text={q.text}
                who={safeName(ctx, q.author) ?? 'Someone'}
                when={accessibleTimestamp(q.ts)}
                variant="outgoing"
                typingDelay={i < 2 ? i * 140 : 0}
                noTyping={i >= 2}
              />
            ))}
          </>
        )}

        {rudeList.length > 0 && (
          <>
            <span className="section-kicker">Shots fired ({rudeList.length})</span>
            {rudeList.slice(0, 6).map((q, i) => (
              <Sheet
                key={q.id ?? i}
                text={q.text}
                who={safeName(ctx, q.author) ?? 'Someone'}
                when={accessibleTimestamp(q.ts)}
                variant="incoming"
                noTyping
              />
            ))}
          </>
        )}

        {top.length > 0 && (
          <>
            <span className="section-kicker">Top words in replies to you</span>
            <div className="testimony-words" aria-label={`Most common words in replies: ${top.join(', ')}`}>
              {top.map((w, i) => (
                <span key={w} className={`tw tw${i}`}>
                  {w}
                </span>
              ))}
            </div>
          </>
        )}
        {topics.length > 0 && (
          <div className="testimony-topics">
            {topics.map((t, i) => (
              <span key={t.topic} className={`tag ${i === 0 ? 'lead' : ''}`}>
                {t.topic}
                {t.n !== undefined ? ` · ${fmt(t.n)}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 38 roast_card — your roast (per-member review gate)                    */
/* ----------------------------------------------------------------------- */

export function RoastCard({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  const q = quotesAllowed ? quoteList(data, ['quote', 'quotes', 'roast'])[0] ?? null : null;
  const roastText = q?.text ?? txt(data?.roast);
  const approved = data?.approved === true;
  const steps = useSteps(pb, [0, 300, 640]);

  const rawBody = Array.isArray(copy.body)
    ? copy.body.map(txt).filter((b): b is string => !!b)
    : txt(copy.body)
      ? [txt(copy.body)!]
      : [];
  const extraBody = rawBody.filter((line) => !roastText || line.trim() !== roastText.trim());
  const heading = txt(copy.headline) ?? (roastText ? 'Your personal line.' : 'Untouchable.');

  return (
    <StagePage className="center roast">
      <div className="roast-sheet stamp" style={{ ['--tilt' as string]: '-1deg' }}>
        <div className="roast-head">
          <Trace>{txt(copy.eyebrow) ?? 'Written with love'}</Trace>
          {you && <Person m={you} avatar={26} />}
        </div>
        <h2 className="headline roast-title">{heading}</h2>
        {roastText ? (
          <p className="roast-quote">{roastText}</p>
        ) : (
          <div className="roast-lines" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className={steps >= i + 1 ? 'on' : ''} />
            ))}
          </div>
        )}
        {q?.author && <p className="roast-by">— {safeName(ctx, q.author) ?? 'the group'}</p>}
        {extraBody.length > 0 && (
          <div className="roast-sub">
            {extraBody.map((line, idx) => (
              <p key={idx} className="body">
                {line}
              </p>
            ))}
          </div>
        )}
        {approved && <span className="roast-stamp">Approved</span>}
      </div>
      <ChapterFoot copy={copy} trace={roastText || approved ? 'signed off' : 'awaiting a reviewer'} />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 39 share_card — your card (PNG export)                                 */
/* ----------------------------------------------------------------------- */

const CARD_COLORS = ['Acid Volt', 'Spider Ink', 'Vermillion', 'Hyper Paper'];

export function ShareCard({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(0);
  const [saved, setSaved] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const title = data?.title_approved === true ? txt(data?.title) : undefined;
  const messages = num(data?.messages);
  const rank = num(data?.rank);
  const of = num(data?.of) ?? ctx.roster.length;
  const share = num(data?.share_pct);
  const twinId = txt(data?.twin);
  const twin = twinId ? ctx.byId[twinId] : undefined;
  const sigWord = txt(data?.signature_word);
  const sigEmoji = txt(data?.signature_emoji);
  const cardLines: string[] = Array.isArray(data?.lines) ? lines(data.lines) : [];

  const printed = [messages, rank, share].filter((n): n is number => n !== undefined).map(fmt);
  const keepLine = (l: string) => !printed.some((f) => f.length > 1 && l.includes(f)) && /twin|signature/i.test(l) === false;
  const extraLines = cardLines.filter(keepLine);

  const days = num(ctx.meta?.counts?.days);
  const filler = extraLines.length === 0 && messages !== undefined && days
    ? `That's ${fmt(Math.round(messages / days))} a day for ${fmt(days)} days.`
    : undefined;

  const groupName = ctx.meta?.group_name || 'Group Chat';
  const slug = groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group';
  const save = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    try {
      const ok = await downloadNodeAsPng(cardRef.current, `${slug}-wrapped-${you.id}.png`, {
        pixelRatio: 2,
        backgroundColor: themeBg(theme),
        style: {
          border: 'none',
          borderWidth: '0',
          borderRadius: '0',
          boxShadow: 'none',
        },
      });
      setSaved(ok);
    } catch {
      setSaved(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <StagePage className="end share">
      <div
        className={`share-card trading-card theme-${theme}`}
        ref={cardRef}
        style={{
          ['--tc' as string]: data?.color ?? '#8a8a8a',
        }}
      >
        <div className="tc-halftone" aria-hidden="true" />
        <div className="share-top">
          <span className="share-brand">{groupName.toUpperCase()} WRAPPED</span>
          <span className="share-year">READ ✓✓ · {ctx.meta?.year ?? 2026}</span>
        </div>
        <div className="share-who">
          <Avatar m={you} size={42} ring />
          <div className="share-who-meta">
            <b>{you.name}</b>
            <span className="share-edition">COLLECTIBLE EDITION</span>
          </div>
        </div>
        <h2 className="share-title">{title ?? txt(copy.headline) ?? 'Your year, in one card.'}</h2>
        <div className="share-stats tc-stats">
          {messages !== undefined && (
            <div className="tc-stat">
              <b className="tc-num">{fmt(messages)}</b>
              <span className="tc-lbl">messages</span>
            </div>
          )}
          {rank !== undefined && (
            <div className="tc-stat">
              <b className="tc-num">#{rank}</b>
              <span className="tc-lbl">of {of}</span>
            </div>
          )}
          {share !== undefined && (
            <div className="tc-stat">
              <b className="tc-num">{fmt(share)}%</b>
              <span className="tc-lbl">of chat</span>
            </div>
          )}
        </div>
        {(sigWord || sigEmoji || twin) && (
          <div className="share-sig">
            {sigWord && <span className="tc-pill">&ldquo;{sigWord}&rdquo;</span>}
            {sigEmoji && <span className="tc-pill sig-e">{sigEmoji}</span>}
            {twin && <span className="tc-pill share-twin">Twin · {twin.name}</span>}
          </div>
        )}
        {extraLines.length > 0 && (
          <ul className="share-lines">
            {extraLines.slice(0, 2).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
        {filler && <p className="share-filler">{filler}</p>}
        <div className="share-foot-bar">
          <span>{groupName.toUpperCase()}</span>
          <span>VERIFIED · {ctx.meta?.year ?? 2026}</span>
        </div>
      </div>
      <div className="share-actions" data-interactive="1" onClick={(e) => e.stopPropagation()}>
        <TapCue text="Tap a theme to switch card style" />
        <div className="swatches" role="radiogroup" aria-label="Card colour">
          {CARD_COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={theme === i}
              aria-label={`${c} card`}
              className={`swatch-btn sw-${i} ${theme === i ? 'on' : ''}`}
              onClick={() => setTheme(i)}
            >
              <i aria-hidden="true" />
              <span>{c}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn primary" onClick={save} disabled={busy}>
          {busy ? 'Rendering PNG…' : saved ? 'Saved PNG ✓' : 'Save Card'}
        </button>
      </div>
      <ChapterFoot copy={copy} trace="yours to drop in the chat" />
    </StagePage>
  );
}

function themeBg(theme: number): string {
  return ['#090A14', '#160721', '#1D080A', '#FAF5E4'][theme] ?? '#090A14';
}


