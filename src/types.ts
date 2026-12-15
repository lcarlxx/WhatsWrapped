/** The six parts of the 2026 story, in playback order. */
export type Part = 'opening' | 'receipts' | 'cleanser' | 'relationships' | 'personal' | 'afterparty';

export const PARTS: Part[] = ['opening', 'receipts', 'cleanser', 'relationships', 'personal', 'afterparty'];

export type Gate = 'none' | 'aggregate' | 'quote' | 'spicy' | 'review' | 'roster' | 'config';

/** A verbatim message. Only present when `privacy.mode === 'full'` and the gate is approved. */
export interface Quote {
  id: number | string;
  author: string;
  ts: string;
  text: string;
}

/** Quote with display text attached (some builders wrap it as `{ quote, kind, hour }`). */
export interface QuoteWithMeta extends Partial<Quote> {
  quote?: Quote | null;
  kind?: string;
  hour?: number;
}

export interface RosterEntry {
  id: string;
  name: string;
  initials?: string;
  color?: string;
  messages?: number;
  share_pct?: number;
  rank?: number;
  words?: number;
  active_days?: number;
  peak_hour?: number;
  signature_emoji?: string | null;
  signature_word?: string | null;
}

export interface Copy {
  kicker?: string | null;
  eyebrow?: string | null;
  headline?: string | null;
  body?: string[] | null;
  footnote?: string | null;
}

export interface Privacy {
  gate: Gate;
  approved: boolean;
  mode?: 'full' | 'fallback';
  quote_ids?: Array<number | string>;
  redactions?: string[];
  candidate_count?: number;
  needs_review?: boolean;
}

export interface Motion {
  enter?: string;
  emphasis?: string;
  duration_ms?: number;
  reduced_motion?: string;
}

export interface Fallback {
  headline?: string;
  body?: string[];
  template?: string;
}

/** One story envelope: what to render, the data it needs, and the words to say. */
export interface Envelope {
  id: string;
  index: number;
  part: Part;
  template: string;
  title: string;
  kicker?: string;
  /** Progress marker. The builder writes `false`; the app replaces it with the local seen state. */
  seen?: boolean;
  /** eslint-disable-next-line @typescript-eslint/no-explicit-any */
  data: any;
  copy: Copy;
  motion?: Motion;
  privacy: Privacy;
  fallback?: Fallback;
}

export type Chapter = Envelope;

export interface Meta {
  group_name?: string;
  year?: number;
  year_label?: string;
  window_start?: string;
  window_end?: string;
  december_counted_as_full_month?: boolean;
  audience?: 'group' | 'public' | string;
  generated_at?: string;
  data_version?: string;
  counts?: Record<string, number>;
  spicy?: { total?: number; approved?: number; fallback?: number };
  review?: { total?: number; approved?: number; fallback?: number; needs_review?: string[] };
}

export interface Wrapped {
  meta: Meta;
  roster: RosterEntry[];
  chapters: Envelope[];
}

/** What every template receives. `data` and `copy` are already resolved for the active viewer. */
export interface SlideProps {
  chapter: Envelope;
  /** eslint-disable-next-line @typescript-eslint/no-explicit-any */
  data: any;
  copy: Copy;
  ctx: Ctx;
  /** True only when privacy gates allow showing verbatim quotes on this chapter. */
  quotesAllowed: boolean;
}

export interface Ctx {
  roster: RosterEntry[];
  byId: Record<string, RosterEntry>;
  viewer: RosterEntry | null;
  guest: boolean;
  reduced: boolean;
  /** Paused via hold (or gallery preview). Every JS timer must stop while true. */
  paused: boolean;
  audience: string;
  meta: Meta;
  setViewer: (id: string | null) => void;
  /** Advance to next slide (interactive templates). */
  next: () => void;
  /** Open the viewer picker / switch viewer modal. */
  openPicker?: () => void;
  /** Return to the cover landing screen. */
  goCover?: () => void;
  /** Return to the upload studio to drop another chat export. */
  goUpload?: () => void;
  /** Gallery/preview mode: do not touch storage. */
  preview: boolean;
}

/** One cell of a quote list as the payload writes it. */
export type QuoteSlot = Quote | QuoteWithMeta;

/** Every chart chapter carries these three fields (see docs/TEMPLATE_DATA.md). */
export interface ChartMeta {
  /** One line that explains the visual. */
  caption?: string;
  /** Axis or colour key, as the builder writes it. */
  legend?: Record<string, unknown> | string;
  /** The one sentence the viewer should remember. */
  takeaway?: string;
}

/** A two-message exchange (`pairs[]`), e.g. a clapback and the message it answered. */
export interface QuotePair {
  insult?: Quote;
  clapback?: Quote;
  target?: string | null;
  laugh_count?: number;
  window_min?: number;
}

/** `what_people_say`: what other members said to or about the viewer. */
export interface Testimony {
  nice?: Quote[];
  rude?: Quote[];
}
