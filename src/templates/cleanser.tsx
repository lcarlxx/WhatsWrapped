import type { SlideProps } from '../types';
import { accessibleTimestamp, fmt, num, quoteGroups, quoteList, safeName, txt } from '../lib';
import { ChapterCopy, ChapterFoot, Person, Sheet } from '../prim';
import { Field, StagePage, Trace, useDelay, usePlayback, useProgress, useSteps } from '../stage';

/**
 * 25 wholesome_reel — one deep breath.
 *
 * This is the only slide in the story that is allowed to be still: paper, one
 * warm sentence at a time, and a single settle of the page.
 */
export function WholesomeReel({ data, copy, ctx, quotesAllowed }: SlideProps) {
  const pb = usePlayback();
  const items = quotesAllowed ? quoteGroups(data, ['items', 'examples', 'quotes']) : [];
  const plain = quotesAllowed ? quoteList(data, ['items', 'examples', 'quotes']) : [];
  const list = items.length ? items.map((i) => i.quote) : plain;
  const wave = num(data?.birthday_wave);
  const candidates = num(data?.candidate_count);
  const progress = useProgress(pb, 900);
  const step = useSteps(pb, [0, 520]);

  return (
    <StagePage className="end wholesome">
      <div className="wholesome-top">
        <Trace>Take a breath</Trace>
      </div>
      {list.length > 0 ? (
        <div className="wholesome-quote">
          {step >= 0 && (
            <Sheet
              text={list[0].text}
              who={safeName(ctx, list[0].author)}
              when={accessibleTimestamp(list[0].ts)}
              large
              className="settle"
              style={{ boxShadow: 'none', background: 'none', border: 'none' }}
            />
          )}
          {list.length > 1 && (
            <ul className="wholesome-more">
              {list.slice(1, 3).map((q, i) => (
                <li key={i} className="settle" style={useDelay(pb, 120 + i * 80)}>
                  “{q.text}” <span>{safeName(ctx, q.author)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="wholesome-quiet" aria-hidden="true">
          <span className="quiet-line" style={{ transform: `scaleX(${Math.max(0.2, progress)})` }} />
          <p className="quiet-note">
            Nothing here needed saying out loud this year. Which, honestly, is a kind of compliment.
          </p>
        </div>
      )}
      {wave !== undefined && wave > 0 && (
        <div className="wholesome-wave">
          <Field label="Birthdays survived">{fmt(wave)}</Field>
        </div>
      )}
      <div className="wholesome-foot">
        <ChapterCopy copy={copy} size="m" />
        <ChapterFoot
          copy={copy}
          trace={candidates !== undefined && list.length === 0 ? `${fmt(candidates)} kind things, none approved` : 'kind, for once'}
        />
      </div>
      {list.length > 0 && (
        <div className="wholesome-people" aria-hidden="true">
          {Array.from(new Set(list.map((q) => q.author)))
            .slice(0, 4)
            .map((id) => (ctx.byId[id] ? <Person key={id} m={ctx.byId[id]} avatar={20} size="small" /> : null))}
        </div>
      )}
      <span className="hairline" aria-hidden="true" />
    </StagePage>
  );
}

export { txt };
