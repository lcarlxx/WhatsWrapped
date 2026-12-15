import type { Quote, SlideProps } from '../types';
import {
  MissingData,
  accessibleTimestamp,
  fmt,
  fmtMinutes,
  hhmm,
  longDate,
  num,
  quoteGroups,
  quoteList,
  safeName,
  shortDate,
  toQuote,
  txt,
} from '../lib';
import { Avatar, ChapterCopy, Figure, Meter, Person, Row, ScreenReader, Sheet } from '../prim';
import { Field, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';

const CANDIDATE_NOTE = (n?: number) =>
  n !== undefined ? `${fmt(n)} candidates went to review. ${fmt(n)} stayed in the vault.` : 'Nothing from this chapter cleared review.';

/* ----------------------------------------------------------------------- */
/* 14 receipt_gallery — meanest / cursed / autocorrect victims             */
/* ----------------------------------------------------------------------- */

export function ReceiptGallery({ chapter, data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const raw: unknown[] = quotesAllowed && Array.isArray(data?.receipts) ? data.receipts : [];
  const list = raw
    .map((r) => {
      const rec = r as { quote?: unknown; context?: unknown; kind?: string; correction?: string };
      const q = toQuote(rec.quote);
      if (!q) return null;
      return {
        q,
        context: toQuote(rec.context),
        kind: txt(rec.kind),
        correction: txt(rec.correction),
      };
    })
    .filter((r): r is { q: Quote; context: Quote | null; kind: string | undefined; correction: string | undefined } => r !== null);
  const candidates = num(data?.candidate_count);

  if (!list.length) {
    return (
      <StagePage className="end sealed">
        <ChapterCopy copy={copy} size="l" />
        <ExhibitStack count={Math.min(3, candidates ?? 3)} progress={useProgress(pb, 700)} />
        <div className="sealed-note">
          <p className="body">{data?.candidate_count !== undefined ? CANDIDATE_NOTE(candidates) : 'The messages for this chapter stayed with the people who wrote them.'}</p>
        </div>
      </StagePage>
    );
  }

  return (
    <StagePage className="end exp-page receipts">
      <ChapterCopy copy={copy} size="m" />
      <ol className="receipt-list wa-feed" data-scrollable="1">
        {list.map((r, i) => (
          <li key={r.q.id} className="wa-feed-item lay" style={useDelay(pb, Math.min(i, 4) * 55)}>
            <Sheet
              text={r.q.text}
              who={safeName(ctx, r.q.author) ?? 'Anonymous'}
              when={accessibleTimestamp(r.q.ts) ?? shortDate(r.q.ts)}
              kind={chapter.id === 'embarrassing_typo' ? `#${i + 1} typo` : `#${i + 1}`}
              typingDelay={i < 3 ? i * 140 : 0}
              noTyping={i >= 3}
            />
            {r.correction && (!r.context || r.context.text !== r.correction) && (
              <div className="wa-reply-indent">
                <Sheet
                  text={r.correction}
                  who={safeName(ctx, r.q.author) ?? 'Correction'}
                  kind="Correction"
                  variant="incoming"
                  noTyping
                />
              </div>
            )}
            {r.context && txt(r.context.text) && (
              <div className="wa-reply-indent">
                <Sheet
                  text={r.context.text}
                  who={safeName(ctx, r.context.author) ?? 'Chat'}
                  when={hhmm(r.context.ts)}
                  variant="incoming"
                  noTyping
                />
              </div>
            )}
          </li>
        ))}
      </ol>
      <ScreenReader>{list.map((r) => `${r.q.author}: ${r.q.text}`).join(' / ')}</ScreenReader>
    </StagePage>
  );
}

/** The visual of a sealed exhibit: three sheets, blank. */
function ExhibitStack({ count, progress }: { count: number; progress: number }) {
  return (
    <div className="exhibit-stack exhibit-blank" aria-hidden="true">
      {Array.from({ length: Math.max(1, count) }).map((_, i) => (
        <div key={i} className="exhibit" style={{ ['--tilt' as string]: `${[-1.2, 0.8, -0.5][i % 3]}deg`, zIndex: 3 - i }}>
          <div className="sheet-quote blank">
            <span className="blank-rule" style={{ transform: `scaleX(${Math.max(0.08, progress * [0.86, 0.62, 0.74][i % 3])})` }} />
            <span className="blank-rule" style={{ transform: `scaleX(${Math.max(0.06, progress * [0.54, 0.8, 0.4][i % 3])})` }} />
            <span className="blank-rule" style={{ transform: `scaleX(${Math.max(0.04, progress * [0.3, 0.44, 0.58][i % 3])})` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------- */
/* 15 clapback_pairs — all clapbacks stacked cleanly in a scrollable feed  */
/* ----------------------------------------------------------------------- */

export function ClapbackPairs({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const rawPairs = quotesAllowed && Array.isArray(data?.pairs) ? data.pairs : [];
  const structuredPairs = rawPairs
    .map((p: any) => ({
      insult: toQuote(p?.insult),
      clapback: toQuote(p?.clapback),
      laughs: num(p?.laugh_count) ?? num(data?.laugh_count),
      winMin: num(p?.window_min) ?? num(data?.window_min) ?? 2,
    }))
    .filter((p: any) => p.insult && p.clapback);

  const flatInsult = quotesAllowed ? toQuote(data?.insult) : null;
  const flatClap = quotesAllowed ? toQuote(data?.clapback) : null;
  const allPairs = structuredPairs.length
    ? structuredPairs
    : flatInsult && flatClap
      ? [{ insult: flatInsult, clapback: flatClap, laughs: num(data?.laugh_count), winMin: num(data?.window_min) ?? 2 }]
      : [];

  const candidates = num(data?.candidate_count);
  const body = {
    ...copy,
    body: (copy.body ?? []).filter((l) => !/laughs in/i.test(String(l))),
  };

  return (
    <StagePage className="end exp-page clap">
      <ChapterCopy copy={body} size="m" />
      {allPairs.length > 0 ? (
        <div className="exp-scroll-col" data-scrollable="1">
          {allPairs.map((pair: any, idx: number) => (
            <div key={idx} className="clap-card lay" style={useDelay(pb, Math.min(idx, 3) * 65)}>
              <div className="clap-card-head">
                <span className="vs-badge">CLAPBACK #{idx + 1}</span>
                {pair.laughs !== undefined && pair.laughs > 0 && (
                  <span className="clap-laugh-pill">
                    {fmt(pair.laughs)} {pair.laughs === 1 ? 'laugh' : 'laughs'} in {pair.winMin}m
                  </span>
                )}
              </div>
              <Sheet
                text={pair.insult.text}
                who={safeName(ctx, pair.insult.author) ?? 'Setup'}
                when={shortDate(pair.insult.ts)}
                variant="incoming"
                typingDelay={idx === 0 ? 0 : 0}
                noTyping={idx > 0}
              />
              <div className="wa-reply-indent">
                <Sheet
                  text={pair.clapback.text}
                  who={safeName(ctx, pair.clapback.author) ?? 'Clapback'}
                  when={shortDate(pair.clapback.ts)}
                  variant="outgoing"
                  typingDelay={idx === 0 ? 180 : 0}
                  noTyping={idx > 0}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <ExhibitStack count={2} progress={useProgress(pb, 700)} />
          <p className="body">{candidates !== undefined ? CANDIDATE_NOTE(candidates) : 'Both sides have to say yes for a clapback to be quoted here.'}</p>
        </>
      )}
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 16 waiting_timer — left on read                                        */
/* ----------------------------------------------------------------------- */

export function WaitingTimer({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const raw: unknown[] = quotesAllowed && Array.isArray(data?.items) ? data.items : [];
  const rows = raw
    .map((r) => {
      const rec = r as { quote?: unknown; delay_text?: string; delay_min?: number; capped?: boolean; target?: string };
      const q = toQuote(rec.quote);
      if (!q) return null;
      return { q, delay: txt(rec.delay_text), capped: !!rec.capped, target: txt(rec.target) };
    })
    .filter((r): r is { q: Quote; delay: string | undefined; capped: boolean; target: string | undefined } => r !== null);
  if (!rows.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page wait">
      <ChapterCopy copy={copy} size="m" />
      <ol className="wait-list wa-feed" data-scrollable="1">
        {rows.map((r, i) => (
          <li key={r.q.id} className="wa-feed-item lay" style={useDelay(pb, Math.min(i, 4) * 55)}>
            <Sheet
              text={r.q.text}
              who={safeName(ctx, r.q.author) ?? 'Someone'}
              when={accessibleTimestamp(r.q.ts) ?? shortDate(r.q.ts)}
              kind={r.capped ? 'Left on read' : r.delay ? `Waited ${r.delay}` : 'No reply'}
              typingDelay={i < 3 ? i * 140 : 0}
              noTyping={i >= 3}
            />
          </li>
        ))}
      </ol>
      <ScreenReader>{rows.map((r) => `${r.q.author}: ${r.q.text} (${r.delay ?? 'no reply'})`).join(' / ')}</ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 17 dogpile — the biggest L (fully scrollable!)                         */
/* ----------------------------------------------------------------------- */

export function Dogpile({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const raw: unknown[] = quotesAllowed && Array.isArray(data?.items) ? data.items : [];
  const rows = raw
    .map((r) => {
      const rec = r as { quote?: unknown; replies?: unknown[]; authors?: number };
      const q = toQuote(rec.quote);
      if (!q) return null;
      const replies = Array.isArray(rec.replies) ? rec.replies.map(toQuote).filter((x): x is Quote => !!x) : [];
      return { q, replies, authors: num(rec.authors) ?? replies.length };
    })
    .filter((r): r is { q: Quote; replies: Quote[]; authors: number } => r !== null);
  if (!rows.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page pile">
      <ChapterCopy copy={copy} size="m" />
      <ol className="pile-list wa-feed" data-scrollable="1">
        {rows.map((r, i) => (
          <li key={r.q.id} className="pile-card lay" style={useDelay(pb, Math.min(i, 4) * 60)}>
            <Sheet
              text={r.q.text}
              who={safeName(ctx, r.q.author) ?? 'Someone'}
              when={accessibleTimestamp(r.q.ts) ?? shortDate(r.q.ts)}
              kind={`Big L #${i + 1}`}
              typingDelay={i < 2 ? i * 160 : 0}
              noTyping={i >= 2}
            />
            {r.replies.length > 0 && (
              <div className="wa-reply-indent">
                {r.replies.slice(0, 3).map((rep) => (
                  <Sheet
                    key={rep.id}
                    text={rep.text}
                    who={safeName(ctx, rep.author) ?? 'Chat'}
                    when={hhmm(rep.ts)}
                    variant="incoming"
                    noTyping
                  />
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
      <ScreenReader>{rows.map((r) => `${r.q.author}: ${r.q.text}. Replies: ${r.replies.map((x) => x.text).join(' / ')}`).join(' | ')}</ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 18 hot_takes — real controversial opinions                             */
/* ----------------------------------------------------------------------- */

export function HotTakes({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const rawTakes = quotesAllowed && Array.isArray(data?.takes) ? data.takes : [];
  const takes: { q: Quote; replies10m: number | undefined }[] = rawTakes
    .map((t: any) => {
      const q = toQuote(t);
      if (!q) return null;
      return { q, replies10m: num(t?.replies_10m) };
    })
    .filter((x: { q: Quote; replies10m: number | undefined } | null): x is { q: Quote; replies10m: number | undefined } => !!x);

  if (!takes.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page takes">
      <ChapterCopy copy={copy} size="m" />
      <div className="takes-scroll wa-feed" data-scrollable="1">
        {takes.map((item, i) => (
          <div key={item.q.id} className={`wa-feed-item ${i === 0 ? 'hot-lead' : ''} lay`} style={useDelay(pb, Math.min(i, 4) * 55)}>
            <Sheet
              text={item.q.text}
              who={safeName(ctx, item.q.author) ?? 'Someone'}
              when={shortDate(item.q.ts)}
              kind={
                i === 0
                  ? item.replies10m ? `🔥 Hottest · ${fmt(item.replies10m)} replies` : '🔥 Hottest take'
                  : item.replies10m ? `${fmt(item.replies10m)} replies in 10m` : `Take #${i + 1}`
              }
              variant={i === 0 ? 'outgoing' : 'incoming'}
              typingDelay={i < 2 ? i * 150 : 0}
              noTyping={i >= 2}
            />
          </div>
        ))}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 19 breaking_news — the fight                                           */
/* ----------------------------------------------------------------------- */

export function BreakingNews({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const fight = data?.fight ?? data?.event ?? {};
  const when = txt(fight?.start) ?? txt(data?.start) ?? txt(data?.date);
  const span = num(fight?.minutes) ?? num(data?.minutes) ?? num(data?.duration_min);
  const people = (Array.isArray(fight?.sides) ? fight.sides : Array.isArray(data?.sides) ? data.sides : []) as string[][];
  const replies = num(fight?.replies) ?? num(data?.replies) ?? num(data?.n);
  const steps = useSteps(pb, [120, 420]);

  const sides = people.filter((s) => Array.isArray(s) && s.length).slice(0, 2);
  if (sides.length < 2 && span === undefined) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end news">
      <div className="news-head stamp" style={useDelay(pb, 0)}>
        <Trace>The fight</Trace>
        <h2 className="headline l">{txt(copy.headline) ?? 'It kicked off.'}</h2>
      </div>
      <div className="news-rule" aria-hidden="true">
        <span className="news-tag">Dispatches</span>
      </div>
      <div className="news-body">
        {when && <Field label="When">{accessibleTimestamp(when) ?? longDate(when)}</Field>}
        {span !== undefined && <Field label="Duration">{fmtMinutes(span)}</Field>}
        {replies !== undefined && <Field label="Messages traded">{fmt(replies)}</Field>}
        {sides.length > 0 && (
          <div className="news-sides">
            {sides.map((side, i) => (
              <div key={i} className="side lay" style={useDelay(pb, i * 80)}>
                <span className="side-k">{side.length > 1 ? `${side.length} people` : 'One side'}</span>
                <div className="side-people">
                  {side.slice(0, 4).map((id) => (ctx.byId[id] ? <Avatar key={id} m={ctx.byId[id]} size={28} /> : null))}
                  {side.length > 4 && <span className="side-more">+{side.length - 4}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
        {steps >= 2 && <p className="news-kicker">Nobody won. Everyone replied.</p>}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 20 apology_ledger — the apology ledger                                */
/* ----------------------------------------------------------------------- */

export function ApologyLedger({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const ap = num(data?.apologies) ?? num(data?.n) ?? num(data?.total);
  const unsaid = num(data?.unsaid) ?? num(data?.unsaid_total);
  const top: { member?: string; count?: number }[] = (Array.isArray(data?.by_member) ? data.by_member : [])
    .map((m: { member?: string; count?: number }) => ({ member: txt(m?.member), count: num(m?.count) }))
    .filter((m: { member?: string }) => !!m.member && !!ctx.byId[m.member!]);
  const raw: unknown[] = quotesAllowed && Array.isArray(data?.items) ? data.items : [];
  const items = raw
    .map((r) => {
      const rec = r as { quote?: unknown; kind?: string };
      const q = toQuote(rec.quote);
      return q ? { q, kind: txt(rec.kind) } : null;
    })
    .filter((r): r is { q: Quote; kind: string | undefined } => !!r);
  const max = Math.max(1, ...top.map((t) => t.count ?? 1));
  if (ap === undefined && !top.length && !items.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page ledger">
      <ChapterCopy copy={copy} size="m" />
      <div className="exp-scroll-col" data-scrollable="1">
        <div className="ledger-figures">
          {ap !== undefined && <Figure value={ap} label="apologies typed" size="l" />}
          {unsaid !== undefined && <Figure value={unsaid} label="threads without one" size="l" />}
        </div>
        {top.length > 0 && (
          <div className="ledger-rows">
            {top.slice(0, 4).map((t, i) => (
              <Row
                key={t.member}
                rank={i + 1}
                label={ctx.byId[t.member!].name}
                ratio={(t.count ?? 0) / max}
                accent={i === 0}
                value={t.count !== undefined ? fmt(t.count) : ''}
              />
            ))}
          </div>
        )}
        {items.length > 0 && (
          <div className="wa-feed">
            {items.map((it, i) => (
              <div key={it.q.id} className="lay" style={useDelay(pb, i * 60)}>
                <Sheet
                  text={it.q.text}
                  who={safeName(ctx, it.q.author) ?? 'Someone'}
                  when={shortDate(it.q.ts)}
                  kind={it.kind}
                  noTyping={i >= 2}
                  typingDelay={i * 120}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 21 deleted_scene — the reconstruction                                 */
/* ----------------------------------------------------------------------- */

export function DeletedScene({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const total = num(data?.total);
  if (total === undefined) throw new MissingData();
  const share = num(data?.share_pct);
  const edited = num(data?.edited_total);
  const by: { member?: string; count?: number }[] = (Array.isArray(data?.by_member) ? data.by_member : [])
    .map((m: { member?: string; count?: number }) => ({ member: txt(m?.member), count: num(m?.count) }))
    .filter((m: { member?: string }) => !!m.member && !!ctx.byId[m.member!])
    .sort((a: { count?: number }, b: { count?: number }) => (b.count ?? 0) - (a.count ?? 0));
  const cluster = data?.cluster as { start?: string; count?: number; minutes?: number } | undefined;
  const top = txt(data?.top_deleter);
  const max = Math.max(1, ...by.map((b) => b.count ?? 1));
  const progress = useProgress(pb, 800);
  const raw: unknown[] = quotesAllowed && Array.isArray(data?.regrets) ? data.regrets : [];
  const regrets = raw
    .map((r) => {
      const rec = r as { quote?: unknown };
      return toQuote(rec.quote);
    })
    .filter((q): q is Quote => !!q);

  return (
    <StagePage className="end exp-page deleted">
      <ChapterCopy copy={copy} size="m" />
      <div className="exp-scroll-col" data-scrollable="1">
        <div className="deleted-hero">
          <Figure value={total} label="messages deleted for everyone" size="l" />
          {share !== undefined && <span className="deleted-share">{fmt(share)}% of everything sent</span>}
        </div>
        {by.length > 0 && (
          <div className="deleted-rows">
            {by.slice(0, 4).map((b, i) => (
              <Row
                key={b.member}
                rank={i + 1}
                label={ctx.byId[b.member!].name}
                ratio={progress * ((b.count ?? 0) / max)}
                accent={i === 0 || b.member === top}
                value={b.count !== undefined ? fmt(b.count) : ''}
              />
            ))}
          </div>
        )}
        {regrets.length > 0 && (
          <div className="wa-feed">
            <span className="section-kicker">Surviving replies right after a deletion</span>
            {regrets.map((q, i) => (
              <Sheet
                key={q.id}
                text={q.text}
                who={safeName(ctx, q.author) ?? 'Witness'}
                when={shortDate(q.ts)}
                variant="incoming"
                noTyping={i >= 2}
                typingDelay={i * 130}
              />
            ))}
          </div>
        )}
        {cluster && num(cluster.count) !== undefined && (
          <div className="deleted-cluster lay" style={useDelay(pb, 180)}>
            <Field label="Biggest burst">
              {fmt(cluster.count!)}
              {cluster.minutes !== undefined ? ` in ${fmtMinutes(cluster.minutes)}` : ''}
              {cluster.start ? ` · ${shortDate(cluster.start)}` : ''}
            </Field>
          </div>
        )}
        {edited !== undefined && (
          <div className="deleted-foot">
            <Field label="Edited afterwards">{fmt(edited)} messages</Field>
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 22 night_list — things we said at 3 a.m.                              */
/* ----------------------------------------------------------------------- */

export function NightList({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const items = quotesAllowed ? quoteGroups(data, ['items', 'messages', 'examples']) : [];
  const clock = txt(data?.clock) ?? '03:00';
  const candidates = num(data?.candidate_count);
  if (!items.length) {
    return (
      <StagePage className="end night">
        <div className="night-head">
          <span className="night-clock stamp" aria-hidden="true">
            {clock}
          </span>
          <ChapterCopy copy={copy} size="l" />
        </div>
        <SealedBody candidates={candidates} context="after midnight" />
      </StagePage>
    );
  }
  return (
    <StagePage className="end exp-page night">
      <div className="night-head">
        <span className="night-clock stamp" style={useDelay(pb, 0)} aria-hidden="true">
          {clock}
        </span>
        <ChapterCopy copy={copy} size="m" />
      </div>
      <ul className="night-list wa-feed" data-scrollable="1">
        {items.map((g, i) => (
          <li key={i} className="lay" style={useDelay(pb, Math.min(i, 4) * 55)}>
            <Sheet
              text={g.quote.text}
              who={safeName(ctx, g.quote.author)}
              when={`${shortDate(g.quote.ts) ?? ''} · ${hhmm(g.quote.ts) ?? ''}`.replace(/^\s*·\s*/, '')}
              kind={g.kind}
              variant={i % 2 === 1 ? 'incoming' : 'outgoing'}
              typingDelay={i < 3 ? i * 140 : 0}
              noTyping={i >= 3}
            />
          </li>
        ))}
      </ul>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 23 simp_report — the hype squad (diverse giver -> receiver pairs)       */
/* ----------------------------------------------------------------------- */

export function SimpReport({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const rawPairs = Array.isArray(data?.pairs) ? data.pairs : [];
  const pairs = rawPairs
    .map((p: any) => ({
      from: txt(p?.from),
      to: txt(p?.to),
      hype: num(p?.hype) ?? 0,
      compliment: num(p?.compliment) ?? 0,
      defense: num(p?.defense) ?? 0,
      total: num(p?.total) ?? ((num(p?.hype) ?? 0) + (num(p?.compliment) ?? 0) + (num(p?.defense) ?? 0)),
      quote: quotesAllowed ? toQuote(p?.quote) : null,
    }))
    .filter((p: any) => p.from && p.to && ctx.byId[p.from] && ctx.byId[p.to]);

  const ex = quotesAllowed ? quoteList(data, ['examples', 'messages']) : [];
  const topGiver = data?.top_giver as { from?: string; to?: string; hype?: number; compliment?: number; defense?: number } | undefined;

  if (!pairs.length && !topGiver && !ex.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page simp">
      <ChapterCopy copy={copy} size="m" />
      <div className="simp-pairs-list exp-scroll-col" data-scrollable="1">
        {pairs.length > 0 ? (
          pairs.map((p: any, i: number) => {
            const mFrom = ctx.byId[p.from];
            const mTo = ctx.byId[p.to];
            return (
              <div key={`${p.from}-${p.to}`} className={`hype-pair-card ${i === 0 ? 'lead' : ''} lay`} style={useDelay(pb, Math.min(i, 4) * 55)}>
                <div className="hype-pair-head">
                  <div className="hype-pair-who">
                    <Avatar m={mFrom} size={28} ring={i === 0} />
                    <b>{mFrom.name}</b>
                    <svg className="hype-arrow-ico" viewBox="0 0 16 12" aria-hidden="true">
                      <path d="M1 6h13M10 2l4 4-4 4" />
                    </svg>
                    <Avatar m={mTo} size={28} />
                    <b>{mTo.name}</b>
                  </div>
                  <span className="hype-stat-pill">
                    {fmt(p.hype + p.compliment)} hype{p.defense > 0 ? ` · ${p.defense} def` : ''}
                  </span>
                </div>
                {p.quote && (
                  <Sheet
                    text={p.quote.text}
                    who={mFrom.name}
                    when={shortDate(p.quote.ts)}
                    variant={i % 2 === 1 ? 'incoming' : 'outgoing'}
                    typingDelay={i < 2 ? i * 150 : 0}
                    noTyping={i >= 2}
                  />
                )}
              </div>
            );
          })
        ) : (
          ex.length > 0 && (
            <Sheet text={ex[0].text} who={safeName(ctx, ex[0].author)} when={accessibleTimestamp(ex[0].ts)} />
          )
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 24 exit_timer — the leavers (real removals + WhatsApp buildup!)         */
/* ----------------------------------------------------------------------- */

export function ExitTimer({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const rawExits = Array.isArray(data?.exits) ? data.exits : [];
  const exits = rawExits.map((e: any) => ({
    actor: txt(e?.actor),
    victim: txt(e?.victim),
    action: txt(e?.action) ?? 'removed',
    headline: txt(e?.headline) ?? '',
    date: txt(e?.date),
    clock: txt(e?.clock),
    durationText: txt(e?.duration_text),
    durationMin: num(e?.duration_min),
    buildup:
      quotesAllowed && Array.isArray(e?.buildup)
        ? e.buildup
            .map((b: any) => {
              const q = toQuote(b);
              return q ? { q, after: !!b?.after_event } : null;
            })
            .filter((x: any): x is { q: Quote; after: boolean } => !!x)
        : [],
  }));
  const formerCount = num(data?.former_departed_count) ?? 0;

  if (!exits.length) return <SealedReceipt data={data} copy={copy} />;

  return (
    <StagePage className="end exp-page exits">
      <ChapterCopy copy={copy} size="m" />
      <div className="exit-list exp-scroll-col" data-scrollable="1">
        {exits.map((ex: any, i: number) => {
          const actorM = ex.actor ? ctx.byId[ex.actor] : undefined;
          const victimM = ex.victim ? ctx.byId[ex.victim] : undefined;
          const beforeMsgs = ex.buildup.filter((b: any) => !b.after);
          const afterMsgs = ex.buildup.filter((b: any) => b.after);

          return (
            <div key={i} className={`exit-event-card ${i === 0 ? 'lead' : ''} lay`} style={useDelay(pb, i * 80)}>
              <div className="exit-event-head">
                <div className="exit-avatars">
                  {actorM && <Avatar m={actorM} size={30} ring={i === 0} />}
                  {victimM && victimM.id !== actorM?.id && (
                    <>
                      <span className="exit-kick-tag">booted</span>
                      <Avatar m={victimM} size={30} />
                    </>
                  )}
                </div>
                <div className="exit-event-meta">
                  <b>{ex.headline}</b>
                  <span>
                    {ex.date}{ex.clock ? ` · ${ex.clock}` : ''}
                    {ex.durationText ? ` · Back ${ex.durationText} later` : ''}
                  </span>
                </div>
              </div>

              {beforeMsgs.length > 0 && (
                <div className="wa-feed compact">
                  {beforeMsgs.map((b: any, k: number) => (
                    <Sheet
                      key={b.q.id ?? k}
                      text={b.q.text}
                      who={safeName(ctx, b.q.author) ?? 'Chat'}
                      when={hhmm(b.q.ts)}
                      variant={b.q.author === ex.actor ? 'outgoing' : 'incoming'}
                      typingDelay={i === 0 && k < 2 ? k * 140 : 0}
                      noTyping={i > 0 || k >= 2}
                    />
                  ))}
                </div>
              )}

              <div className="wa-system-notice" role="status">
                <span>{ex.headline}</span>
              </div>

              {afterMsgs.length > 0 && (
                <div className="wa-feed compact">
                  {afterMsgs.map((b: any, k: number) => (
                    <Sheet
                      key={b.q.id ?? k}
                      text={b.q.text}
                      who={safeName(ctx, b.q.author) ?? 'Chat'}
                      when={hhmm(b.q.ts)}
                      variant={b.q.author === ex.actor ? 'outgoing' : 'incoming'}
                      noTyping
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {formerCount > 0 && (
          <div className="callout-strip">
            <span className="callout-k">Permanent exits</span>
            <span className="callout-v">
              {fmt(formerCount)} former {formerCount === 1 ? 'member was' : 'members were'} also removed and stayed out.
            </span>
          </div>
        )}
      </div>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* Shared sealed state                                                     */
/* ----------------------------------------------------------------------- */

function SealedBody({ candidates, context }: { candidates?: number; context: string }) {
  return (
    <div className="sealed-body">
      <div className="sealed-marks" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <p className="body">
        {candidates !== undefined
          ? `${fmt(candidates)} candidate${candidates === 1 ? '' : 's'} from ${context}, none cleared review. They stay with the people who wrote them.`
          : `Nothing from ${context} cleared review. It stays with the people who wrote it.`}
      </p>
    </div>
  );
}

/** A gated receipt chapter whose data never made it out of review. */
function SealedReceipt({ data, copy }: { data: any; copy: SlideProps['copy'] }) {
  const candidates = num(data?.candidate_count);
  return (
    <StagePage className="end sealed">
      <ChapterCopy copy={copy} size="l" />
      <SealedBody candidates={candidates} context="this chapter" />
    </StagePage>
  );
}
