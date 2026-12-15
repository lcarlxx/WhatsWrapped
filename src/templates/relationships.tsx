import type { RosterEntry, SlideProps } from '../types';
import { MissingData, fmt, fmtHour, fmtMinutes, nameOf, num, safeName, txt } from '../lib';
import { Avatar, ChapterCopy, ChapterFoot, Figure, Meter, Person, Row, ScreenReader, Sheet } from '../prim';
import { Field, Slot, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';

/* ----------------------------------------------------------------------- */
/* 26 twin_merge — your chat twin                                         */
/* ----------------------------------------------------------------------- */

export function TwinMerge({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  const twinId = txt(data?.twin);
  const twin = twinId ? ctx.byId[twinId] : undefined;
  const sim = num(data?.similarity_pct);
  if (!you || !twin) throw new MissingData();
  const runners = (Array.isArray(data?.runner_ups) ? data.runner_ups : [])
    .map((r: { id?: string; similarity_pct?: number }) => ({ m: ctx.byId[txt(r?.id) ?? ''], pct: num(r?.similarity_pct) }))
    .filter((r: { m?: unknown }) => !!r.m)
    .slice(0, 3);
  const ev = data?.evidence ?? {};
  const peakYou = num(ev?.peak_hour?.you);
  const peakThem = num(ev?.peak_hour?.them);
  const shared = (Array.isArray(ev?.shared_hours) ? ev.shared_hours : []).slice(0, 4);
  const step = useSteps(pb, [120, 420, 700]);

  return (
    <StagePage className="end twin">
      <ChapterCopy copy={copy} size="m" />
      <div className="twin-merge" role="img" aria-label={`${you.name} and ${twin.name}, ${sim !== undefined ? `${fmt(sim)}% similar` : 'style twins'}.`}>
        <div className="twin-face">
          <Avatar m={you} size={64} />
          <span className="twin-you">You</span>
        </div>
        <div className="twin-thread" aria-hidden="true">
          <svg viewBox="0 0 60 60">
            <path d="M2 30h56" className={`thread-path ${step >= 1 ? 'drawn' : ''}`} />
            <path d="M2 30h56" className={`thread-path alt ${step >= 2 ? 'drawn' : ''}`} />
          </svg>
          {sim !== undefined && <b className="twin-pct">{fmt(sim)}%</b>}
        </div>
        <div className="twin-face">
          <Avatar m={twin} size={64} />
          <span className="twin-them">{twin.name}</span>
        </div>
      </div>
      {(peakYou !== undefined || shared.length > 0) && (
        <div className="twin-facts">
          {peakYou !== undefined && (
            <Field label="Your hour">{fmtHour(peakYou)}</Field>
          )}
          {peakThem !== undefined && <Field label="Their hour">{fmtHour(peakThem)}</Field>}
          {shared.length > 0 && <Field label="Hours you both own">{shared.map((h: number | string) => fmtHour(Number(h))).join(' · ')}</Field>}
        </div>
      )}
      {runners.length > 0 && (
        <div className="twin-runners">
          <Trace>Next closest</Trace>
          {runners.map((r: { m?: RosterEntry; pct?: number }, i: number) => (
            <Row
              key={r.m!.id}
              rank={i + 2}
              label={r.m!.name}
              ratio={(r.pct ?? 0) / 100}
              value={r.pct !== undefined ? `${fmt(r.pct)}%` : ''}
            />
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace="style, not friendship" />
      <ScreenReader>{`Your closest writing-style match is ${twin.name}${sim !== undefined ? ` at ${fmt(sim)}%` : ''}.`}</ScreenReader>
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 27 tale_of_tape — your frenemy                                         */
/* ----------------------------------------------------------------------- */

export function TaleOfTape({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const replyTo = txt(data?.you_reply_most?.id);
  const clashWith = txt(data?.you_argue_most?.id);
  const tape: { label?: string; you?: number; them?: number }[] = (Array.isArray(data?.tape) ? data.tape : []).filter(
    (t: { label?: string }) => txt(t?.label)
  );
  const other = clashWith ?? replyTo;
  const otherM = other ? ctx.byId[other] : undefined;
  if (!tape.length && !otherM) throw new MissingData();
  const progress = useProgress(pb, 800);

  const max = Math.max(1, ...tape.flatMap((t) => [t.you ?? 0, t.them ?? 0]));

  return (
    <StagePage className="end tape">
      <ChapterCopy copy={copy} size="m" />
      {otherM && (
        <div className="tape-head">
          <div className="tape-side">
            <Avatar m={you} size={48} />
            <b>{you.name}</b>
          </div>
          <span className="tape-vs">vs</span>
          <div className="tape-side">
            <Avatar m={otherM} size={48} />
            <b>{otherM.name}</b>
          </div>
        </div>
      )}
      <div className="tape-rows">
        {tape.slice(0, 4).map((t, i) => {
          const a = (t.you ?? 0) / max;
          const b = (t.them ?? 0) / max;
          return (
            <div key={i} className="tape-row lay" style={useDelay(pb, i * 60)}>
              <span className="tape-label">{t.label}</span>
              <div className="tape-pair">
                <span className="tape-bar you" aria-hidden="true">
                  <i style={{ transform: `scaleX(${progress * a})` }} />
                </span>
                <span className="tape-bar them" aria-hidden="true">
                  <i style={{ transform: `scaleX(${progress * b})` }} />
                </span>
              </div>
              <span className="tape-values">
                {t.you !== undefined ? fmt(t.you) : '—'} / {t.them !== undefined ? fmt(t.them) : '—'}
              </span>
            </div>
          );
        })}
      </div>
      {(replyTo || clashWith) && (
        <div className="tape-tags">
          {replyTo && (
            <span className="tag">
              Replies most · <b>{ctx.byId[replyTo]?.name ?? replyTo}</b>
              {num(data?.you_reply_most?.count) !== undefined ? ` (${fmt(data.you_reply_most.count)})` : ''}
            </span>
          )}
          {clashWith && (
            <span className="tag">
              Clashes most · <b>{ctx.byId[clashWith]?.name ?? clashWith}</b>
              {num(data?.you_argue_most?.threads) !== undefined ? ` (${fmt(data.you_argue_most.threads)} threads)` : ''}
            </span>
          )}
        </div>
      )}
      <ChapterFoot copy={copy} trace="tale of the tape" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 28 ghost_timer — who you keep waiting                                 */
/* ----------------------------------------------------------------------- */

export function GhostTimer({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const youTake = data?.you_take as { id?: string; median_min?: number; n?: number } | undefined;
  const theyTake = data?.they_take as { id?: string; median_min?: number; n?: number } | undefined;
  const a = txt(youTake?.id);
  const b = txt(theyTake?.id);
  const mine = num(youTake?.median_min);
  const theirs = num(theyTake?.median_min);
  if (mine === undefined && theirs === undefined) throw new MissingData();
  const who = a ? ctx.byId[a] : b ? ctx.byId[b] : undefined;
  const progress = useProgress(pb, 800);
  const top = Math.max(1, mine ?? 0, theirs ?? 0);

  return (
    <StagePage className="end ghost">
      <ChapterCopy copy={copy} size="m" />
      {who && (
        <div className="ghost-who">
          <Avatar m={who} size={44} ring />
          <span>{who.name}</span>
        </div>
      )}
      <div className="ghost-duel">
        <div className="ghost-side">
          <Trace>You reply</Trace>
          <Figure value={mine !== undefined ? fmtMinutes(mine) : '—'} size="m" />
          <Meter ratio={progress * ((mine ?? 0) / top)} accent height={6} />
          {num(youTake?.n) !== undefined && <span className="ghost-n">across {fmt(youTake!.n!)} replies</span>}
        </div>
        <div className="ghost-side">
          <Trace>They reply</Trace>
          <Figure value={theirs !== undefined ? fmtMinutes(theirs) : '—'} size="m" />
          <Meter ratio={progress * ((theirs ?? 0) / top)} height={6} />
          {num(theyTake?.n) !== undefined && <span className="ghost-n">across {fmt(theyTake!.n!)} replies</span>}
        </div>
      </div>
      {(mine ?? 0) < (theirs ?? 0) && mine !== undefined && theirs !== undefined ? (
        <p className="ghost-note">You are the fast one. Somebody notice.</p>
      ) : mine !== undefined && theirs !== undefined ? (
        <p className="ghost-note">They wait for you. You wait for them too, apparently.</p>
      ) : null}
      <ChapterFoot copy={copy} trace="same-session replies only" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 29 roast_board — who you roast the most (per-member fallback gate)      */
/* ----------------------------------------------------------------------- */

export function RoastBoard({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  // The payload is per-member with the viewer's own board already selected
  // (you_roast / roasts_you / balance); older builds used a flat target.
  const youRoast = data?.you_roast as { id?: string; count?: number } | undefined;
  const roastsYou = data?.roasts_you as { id?: string; count?: number } | undefined;
  const targetId = txt(data?.target) ?? txt(data?.roast_target) ?? txt(data?.you_roast_most?.id) ?? txt(youRoast?.id);
  const target = targetId ? ctx.byId[targetId] : undefined;
  const n = num(data?.count) ?? num(data?.you_roast_most?.count) ?? num(data?.roasts) ?? num(youRoast?.count);
  const backId = txt(roastsYou?.id);
  const back = backId ? ctx.byId[backId] : undefined;
  const backN = num(roastsYou?.count);

  // Build crisp non-duplicate breakdown rows (distinct labels when same person fires back!)
  const rows: { key: string; label: string; n: number; accent: boolean }[] = [];
  if (Array.isArray(data?.by_member) && data.by_member.length) {
    const seen = new Set<string>();
    for (const rawItem of data.by_member as { member?: string; count?: number }[]) {
      const id = txt(rawItem?.member);
      const cnt = num(rawItem?.count);
      if (!id || cnt === undefined || !ctx.byId[id] || seen.has(id)) continue;
      seen.add(id);
      rows.push({ key: id, label: ctx.byId[id].name, n: cnt, accent: id === targetId });
      if (rows.length >= 4) break;
    }
  } else {
    if (target && n !== undefined) {
      rows.push({ key: 'out', label: `You roasted ${target.name}`, n, accent: true });
    }
    if (back && backN !== undefined) {
      rows.push({ key: 'in', label: `${back.name} roasted you back`, n: backN, accent: false });
    }
  }
  if (!target && !rows.length) throw new MissingData();
  void you;
  const balance = num(data?.balance);
  const max = Math.max(1, ...rows.map((x) => x.n), n ?? 0);
  const progress = useProgress(pb, 700);

  return (
    <StagePage className="end board">
      <ChapterCopy copy={copy} size="m" />
      {target && (
        <div className="board-target">
          <div className="board-avatar-wrap">
            <div className="board-rings" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <Avatar m={target} size={54} ring />
          </div>
          <div className="board-info">
            <div className="board-name">
              <b>{target.name}</b>
              {n !== undefined && <span>{fmt(n)} roasts sent</span>}
            </div>
            {back && backN !== undefined && (
              <div className="board-back">
                <span>
                  {back.id === target.id ? `Fires back ${fmt(backN)}×` : `${back.name} fires back ${fmt(backN)}×`}
                </span>
                {balance !== undefined && (
                  <span className={balance >= 1 ? 'hi' : 'lo'}>{balance.toFixed(2)}× ratio</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <div className="board-rows">
          {rows.map((x, i) => (
            <Row
              key={x.key}
              rank={i + 1}
              label={x.label}
              ratio={progress * (x.n / max)}
              accent={x.accent}
              value={fmt(x.n)}
            />
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace="affection, allegedly" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 30 laugh_meter — who makes you laugh                                   */
/* ----------------------------------------------------------------------- */

export function LaughMeter({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const atId = txt(data?.you_laugh_at?.id);
  const atCount = num(data?.you_laugh_at?.count);
  const fromId = txt(data?.laughs_at_you?.id);
  const fromCount = num(data?.laughs_at_you?.count);
  const selfPct = num(data?.self_laugh_pct);
  const meter: { id: string; count: number }[] = (Array.isArray(data?.meter) ? data.meter : [])
    .map((m: { id?: string; count?: number }) => ({ id: txt(m?.id) ?? '', count: num(m?.count) ?? 0 }))
    .filter((m: { id: string }) => !!ctx.byId[m.id])
    .slice(0, 5);
  if (!meter.length && atId === undefined) throw new MissingData();
  const max = Math.max(1, ...meter.map((m) => m.count), atCount ?? 0);
  const progress = useProgress(pb, 700);
  const at = atId ? ctx.byId[atId] : undefined;

  return (
    <StagePage className="end laugh">
      <ChapterCopy copy={copy} size="m" />
      {at && (
        <div className="laugh-hero">
          <Avatar m={at} size={56} />
          <div>
            <b>{at.name}</b>
            {atCount !== undefined && <span>{fmt(atCount)} laughs</span>}
          </div>
        </div>
      )}
      <div className="laugh-rows">
        {meter.map((m, i) => (
          <div key={m.id} className="laugh-row lay" style={useDelay(pb, i * 40)}>
            <Person m={ctx.byId[m.id]} avatar={20} size="small" />
            <Meter ratio={progress * (m.count / max)} accent={i === 0} height={5} />
            <span className="laugh-n">{fmt(m.count)}</span>
          </div>
        ))}
      </div>
      <div className="laugh-foot">
        {fromId && ctx.byId[fromId] && (
          <Field label="Laughs at you">{`${ctx.byId[fromId].name}${fromCount !== undefined ? ` · ${fmt(fromCount)}` : ''}`}</Field>
        )}
        {selfPct !== undefined && selfPct > 0 && <Field label="You laugh at yourself">{fmt(selfPct)}% of the time</Field>}
      </div>
      <ChapterFoot copy={copy} trace="measured 5 minutes either side" />
    </StagePage>
  );
}

/* ----------------------------------------------------------------------- */
/* 31 night_chat — your 3 a.m. person                                     */
/* ----------------------------------------------------------------------- */

export function NightChat({ data, copy, ctx }: SlideProps) {
  const pb = usePlayback();
  const you = ctx.viewer;
  if (!you) throw new MissingData();
  const partnerId = txt(data?.partner);
  const partner = partnerId ? ctx.byId[partnerId] : undefined;
  const count = num(data?.count);
  const sample = txt(data?.sample_time);
  const top: { id?: string; count?: number }[] = (Array.isArray(data?.top) ? data.top : [])
    .map((t: { id?: string; count?: number }) => ({ id: txt(t?.id), count: num(t?.count) }))
    .filter((t: { id?: string }) => !!t.id && !!ctx.byId[t.id!])
    .slice(0, 3);
  if (!partner && !top.length) throw new MissingData();
  const max = Math.max(1, ...top.map((t) => t.count ?? 1), count ?? 0);
  const progress = useProgress(pb, 700);

  return (
    <StagePage className="end nightchat">
      <div className="nightchat-head">
        <Trace>Midnight to 5 a.m.</Trace>
        <ChapterCopy copy={copy} size="m" />
      </div>
      {partner && (
        <div className="nightchat-hero">
          <Avatar m={partner} size={56} ring />
          <div className="nightchat-name">
            <b>{partner.name}</b>
            {count !== undefined && <span>{fmt(count)} exchanges</span>}
            {sample && <span className="nightchat-sample">last one at {sample}</span>}
          </div>
        </div>
      )}
      {top.length > 0 && (
        <div className="nightchat-rows">
          {top.map((t, i) => (
            <Row
              key={t.id}
              rank={i + 1}
              label={ctx.byId[t.id!].name}
              ratio={progress * ((t.count ?? 0) / max)}
              accent={t.id === partnerId}
              value={t.count !== undefined ? fmt(t.count) : ''}
            />
          ))}
        </div>
      )}
      <ChapterFoot copy={copy} trace="back and forth within 15 minutes" />
    </StagePage>
  );
}


