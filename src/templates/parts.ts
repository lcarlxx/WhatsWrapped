import type { Playback } from '../stage';

/**
 * One authored motion moment per part.
 *
 * Each part owns one idea and every slide in that part draws from it, so the
 * story moves as six acts with a rhythm instead of 49 separate entrances.
 */
export type PartMotion =
  /** opening: a report card — each fact is stamped onto the page */
  | 'stamp'
  /** receipts: evidence laid on a table, sheet over sheet, slightly crooked */
  | 'lay'
  /** cleanser: the paper settles once, then nothing moves */
  | 'settle'
  /** relationships: a thread drawn from one person to another */
  | 'thread'
  /** personal: your page is opened, once */
  | 'page'
  /** afterparty: the lights come up */
  | 'light';

export const PART_MOTION: Record<string, PartMotion> = {
  opening: 'stamp',
  receipts: 'lay',
  cleanser: 'settle',
  relationships: 'thread',
  personal: 'page',
  afterparty: 'light',
};

/** Entrance ceiling: every container entrance is <= 240ms. */
export const ENTRANCE_MS = 240;

/** Stagger step for the few places that stagger. 40ms; 4 items max => 120 + 240. */
export const STAGGER_MS = 40;
