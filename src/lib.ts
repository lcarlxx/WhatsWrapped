import { PARTS, type Chapter, type Copy, type Ctx, type Gate, type Part, type Quote, type RosterEntry } from './types';

/** Thrown by templates when required data is missing -> renderer shows the chapter fallback. */
export class MissingData extends Error {
  constructor() {
    super('missing');
    this.name = 'MissingData';
  }
}

const BAD = /^(undefined|null|nan|none|\[object object\])$/i;
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Safe display string: undefined for null/empty/NaN-like values. */
export function txt(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number') return Number.isFinite(v) ? fmt(v) : undefined;
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  if (!s || BAD.test(s)) return undefined;
  return s;
}

/** Required string — throws MissingData if absent. */
export function need(v: unknown): string {
  const s = txt(v);
  if (s === undefined) throw new MissingData();
  return s;
}

export function needArr<T>(v: unknown, min = 1): T[] {
  if (!Array.isArray(v) || v.length < min) throw new MissingData();
  return v as T[];
}

export function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function needNum(v: unknown): number {
  const n = num(v);
  if (n === undefined) throw new MissingData();
  return n;
}

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return Number.isInteger(n) ? Math.round(n).toLocaleString('en-US') : n.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export function pct(n: number): string {
  return `${(Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
}

export function fmtMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '—';
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 1440) {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const days = minutes / 1440;
  return days >= 2 ? `${fmt(Math.round(days * 10) / 10)} days` : 'a day';
}

/** 0 -> "12 a.m.", 21 -> "9 p.m." */
export function fmtHour(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h === 0) return '12 a.m.';
  if (h === 12) return '12 p.m.';
  return h < 12 ? `${h} a.m.` : `${h - 12} p.m.`;
}

/** 0 -> "midnight", 21 -> "9 p.m." (used when "midnight" reads better in a sentence) */
export function fmtHourWord(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  return h < 12 ? `${h} a.m.` : `${h - 12} p.m.`;
}

export function monthLabel(ym: unknown, full = false): string | undefined {
  const s = txt(ym);
  if (!s) return undefined;
  const m = s.match(/^\d{4}-(\d{2})/);
  if (!m) return s;
  const idx = Number(m[1]) - 1;
  return (full ? MONTHS_FULL[idx] : MONTHS_SHORT[idx]) ?? s;
}

export function shortMonth(ym: unknown): string | undefined {
  const s = monthLabel(ym);
  return s ? s.slice(0, 1) : undefined;
}

export function lines(v: unknown): string[] {
  return Array.isArray(v) ? v.map(txt).filter((s): s is string => !!s) : [];
}

/**
 * Strip copy that only restates a figure the slide already prints at display
 * size.
 *
 * The chapters were written to be readable as text — "13,190 messages. 58,914
 * words." — and then the templates learned to show those same numbers as
 * enormous type. Saying it twice in two voices is the single most common
 * hierarchy failure in the deck, so every figure-driven slide runs its copy
 * through this before painting it.
 *
 * A line is dropped when it contains one of `figures` (as formatted text) or is
 * just a verbatim echo of one of `labels`.
 */
export function pruneRepeatCopy(
  copy: { headline?: string | null; body?: unknown } | undefined,
  figures: (string | number | undefined | null)[],
  labels: (string | undefined | null)[] = [],
): { headline?: string; body: string[] } {
  const bare = (s: string) => s.toLowerCase().replace(/[\s.!?:]+$/g, '').trim();
  const figs = figures
    .map((f) => (typeof f === 'number' ? fmt(f) : txt(f)))
    .filter((f): f is string => !!f && f.length > 1);
  const labs = labels.map((l) => txt(l)).filter((l): l is string => !!l).map(bare);
  const repeats = (line: string) => {
    const b = bare(line);
    if (figs.some((f) => line.includes(f))) return true;
    return labs.some((l) => b === l);
  };
  const head = txt(copy?.headline);
  return {
    headline: head && !repeats(head) ? head : undefined,
    body: lines(copy?.body).filter((l) => !repeats(l)),
  };
}

export function nameOf(ctx: Ctx, id: unknown): string {
  const k = txt(id);
  if (!k) throw new MissingData();
  return ctx.byId[k]?.name ?? k;
}

/** Name without losing unknown ids (never throws). */
export function safeName(ctx: Ctx, id: unknown): string | undefined {
  const k = txt(id);
  if (!k) return undefined;
  return ctx.byId[k]?.name ?? k;
}

export function member(ctx: Ctx, id: unknown): RosterEntry {
  const k = txt(id);
  if (!k) throw new MissingData();
  const m = ctx.byId[k];
  if (!m) throw new MissingData();
  return m;
}

/** Pick a readable text colour for a background hex (WCAG luminance). */
export function contrastOn(hex: string | undefined): '#141416' | '#FFFFFF' {
  const h = (hex ?? '#888888').replace('#', '');
  if (h.length < 6) return '#FFFFFF';
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#FFFFFF';
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.36 ? '#141416' : '#FFFFFF';
}

export function initialsOf(m: RosterEntry): string {
  return txt(m.initials) ?? m.name.slice(0, 1).toUpperCase();
}

export function hhmm(iso: unknown): string | undefined {
  const s = txt(iso);
  if (!s) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(s)) return s;
  const m = s.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : s;
}

export function shortDate(iso: unknown): string | undefined {
  const s = txt(iso);
  if (!s) return undefined;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  const mon = MONTHS_SHORT[Number(m[2]) - 1];
  return mon ? `${mon} ${Number(m[3])}` : s;
}

/** "January 8" */
export function longDate(iso: unknown): string | undefined {
  const s = txt(iso);
  if (!s) return undefined;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  const mon = MONTHS_FULL[Number(m[2]) - 1];
  return mon ? `${mon} ${Number(m[3])}` : s;
}

/** "Thursday" from a 0=Sunday day-of-week index. */
export const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function accessibleTimestamp(iso: unknown): string | undefined {
  const s = txt(iso);
  if (!s) return undefined;
  const d = shortDate(s);
  const t = hhmm(s);
  if (d && t && d !== t) return `${d} at ${t}`;
  return t ?? d ?? s;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/* ----------------------------------------------------------------------- */
/* Quote lists                                                             */
/* ----------------------------------------------------------------------- */

export function toQuote(v: unknown): Quote | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const nested = o.quote && typeof o.quote === 'object' ? (o.quote as Record<string, unknown>) : o;
  const text = txt(nested.text);
  if (!text) return null;
  const id = (nested.id ?? o.id) as number | string | undefined;
  return {
    id: id ?? text.slice(0, 12),
    author: txt(nested.author ?? o.author) ?? '',
    ts: txt(nested.ts ?? o.ts) ?? '',
    text,
  };
}

/**
 * Reads a list of quote-like slots (`examples`, `receipts`, `items`, `pairs`,
 * `testimony`) from chapter data. Always returns an array — possibly empty —
 * so templates can collapse the slot instead of leaving a hole.
 */
export function quoteList(data: unknown, keys: string[]): Quote[] {
  if (!data || typeof data !== 'object') return [];
  const o = data as Record<string, unknown>;
  for (const k of keys) {
    const v = o[k];
    if (Array.isArray(v)) {
      return v.map(toQuote).filter((q): q is Quote => q !== null);
    }
  }
  if (o.quote) {
    const q = toQuote(o.quote);
    return q ? [q] : [];
  }
  return [];
}

/** Entries of a `pairs`/`receipts` list that also carry a label, a kind, or a pair. */
export interface QuoteGroup {
  quote: Quote;
  kind?: string;
  pair?: { a?: string; b?: string };
  hour?: number;
}

export function quoteGroups(data: unknown, keys: string[]): QuoteGroup[] {
  if (!data || typeof data !== 'object') return [];
  const o = data as Record<string, unknown>;
  for (const k of keys) {
    const v = o[k];
    if (Array.isArray(v)) {
      return v
        .map((raw): QuoteGroup | null => {
          const q = toQuote(raw);
          if (!q) return null;
          const r = raw as Record<string, unknown>;
          return {
            quote: q,
            kind: txt(r.kind),
            pair: r.pair && typeof r.pair === 'object' ? (r.pair as { a?: string; b?: string }) : undefined,
            hour: num(r.hour),
          };
        })
        .filter((g): g is QuoteGroup => g !== null);
    }
  }
  return [];
}

/* ----------------------------------------------------------------------- */
/* Resolution                                                              */
/* ----------------------------------------------------------------------- */

const GATED_TYPES: Set<Gate> = new Set(['quote', 'spicy', 'review']);

/**
 * Personal templates that stay on their own renderer in fallback mode: they
 * render the viewer's aggregate visual and keep verbatim quotes withheld.
 * (Non-personal aggregate fallbacks already render their template.)
 */
const PERSONAL_AGGREGATE_FALLBACK = new Set(['radar', 'stats_stack', 'share_card', 'signature_card']);

export interface ResolvedChapter {
  template: string;
  /** eslint-disable-next-line @typescript-eslint/no-explicit-any */
  data: any;
  copy: Copy;
  quotesAllowed: boolean;
  isFallback: boolean;
  isGuestPersonal: boolean;
}

function mergeCopy(base: Copy | undefined, entry: Copy | undefined): Copy {
  return {
    kicker: base?.kicker ?? null,
    eyebrow: txt(entry?.eyebrow) ?? txt(base?.eyebrow) ?? null,
    headline: txt(entry?.headline) ?? txt(base?.headline) ?? null,
    body: lines(entry?.body).length ? lines(entry?.body) : lines(base?.body),
    footnote: txt(entry?.footnote) ?? txt(base?.footnote) ?? null,
  };
}

/**
 * Resolves personal `data.by_member[viewerId]`, privacy mode/approval gates and
 * `fallback.template` into what the renderer should display.
 */
/**
 * Earlier builds grouped chapters into seven acts (year / voice) while the
 * data contract already ships the six-part order. The act is read off the
 * chapter index so every part stays populated without touching the payload.
 */
const PARTSET: Set<string> = new Set(PARTS);
const SPANS: Array<[number, number, Part]> = [
  [1, 23, 'opening'],
  [24, 36, 'receipts'],
  [37, 37, 'cleanser'],
  [38, 45, 'relationships'],
  [46, 54, 'personal'],
  [55, 61, 'afterparty'],
];

export function partOf(chapter: Chapter): Part {
  if (PARTSET.has(chapter.part)) return chapter.part as Part;
  const idx = Number(chapter.index);
  for (const [a, b, part] of SPANS) if (idx >= a && idx <= b) return part;
  return 'opening';
}

/** Chapters with their part normalised to the six-part order. */
export function normaliseParts(chapters: Chapter[]): Chapter[] {
  return chapters.map((c) => (PARTSET.has(c.part) ? c : { ...c, part: partOf(c) }));
}

export function resolveChapter(chapter: Chapter, viewerId: string | null): ResolvedChapter {
  const gate = chapter.privacy?.gate ?? 'none';
  const isGated = GATED_TYPES.has(gate);
  const approved = chapter.privacy?.approved === true;
  const explicitFallback = chapter.privacy?.mode === 'fallback';
  const data = chapter.data ?? {};

  const byMember = data && typeof data === 'object' ? (data as Record<string, unknown>).by_member : undefined;
  const hasByMember = !!byMember && typeof byMember === 'object' && !Array.isArray(byMember);

  const fallbackCopy = (): Copy => ({
    kicker: chapter.kicker ?? null,
    headline: txt(chapter.copy?.headline) ?? txt(chapter.fallback?.headline) ?? chapter.title,
    body: lines(chapter.copy?.body).length ? lines(chapter.copy?.body) : lines(chapter.fallback?.body),
    footnote: txt(chapter.copy?.footnote) ?? null,
  });

  if (hasByMember) {
    const slice = viewerId ? (byMember as Record<string, Record<string, unknown>>)[viewerId] : undefined;
    if (!slice) {
      // Guest mode or missing member slice -> top-level copy renders the "pick yourself" slide.
      return {
        template: 'fallback',
        data,
        copy: { ...(chapter.copy ?? {}), body: lines(chapter.copy?.body) },
        quotesAllowed: false,
        isFallback: true,
        isGuestPersonal: true,
      };
    }

    const entryCopy = (slice.copy ?? {}) as Copy;
    const mergedCopy = mergeCopy(chapter.copy, entryCopy);
    const mergedData = { ...data, ...slice };
    const entryFallback = slice.fallback === true;
    const perViewerGate = isGated && !approved && !PERSONAL_AGGREGATE_FALLBACK.has(chapter.template);

    if (entryFallback || perViewerGate) {
      return {
        template: 'fallback',
        data: mergedData,
        copy: mergedCopy,
        quotesAllowed: false,
        isFallback: true,
        isGuestPersonal: false,
      };
    }

    return {
      template: chapter.template,
      data: mergedData,
      copy: mergedCopy,
      quotesAllowed: !isGated || approved,
      isFallback: false,
      isGuestPersonal: false,
    };
  }

  const gatedFailed = isGated && !approved;
  if (explicitFallback || gatedFailed) {
    const fbTpl = txt(chapter.fallback?.template);
    if (fbTpl) {
      return {
        template: fbTpl,
        data,
        copy: fallbackCopy(),
        quotesAllowed: false,
        isFallback: true,
        isGuestPersonal: false,
      };
    }
    return {
      template: 'fallback',
      data,
      copy: fallbackCopy(),
      quotesAllowed: false,
      isFallback: true,
      isGuestPersonal: false,
    };
  }

  return {
    template: chapter.template,
    data,
    copy: { ...(chapter.copy ?? {}) },
    quotesAllowed: !explicitFallback,
    isFallback: false,
    isGuestPersonal: false,
  };
}
