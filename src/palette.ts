import type { Part } from './types';

/**
 * Kinetic Lore × Spider-Verse — Explosive, Crystal-Clear Color Worlds.
 *
 * Every act is a distinct risograph/screenprint press run with a saturated
 * clash pair (`accent` + `second`), crisp opaque card backing (`surface`),
 * and high-contrast ink borders (`--ink`).
 *
 * Verified WCAG legibility invariants:
 *   fg     on bg/surface >= 7.0:1
 *   muted  on bg/surface >= 4.5:1
 *   accent on bg/surface >= 4.5:1
 *   second on bg/surface >= 3.0:1 (display & badges)
 */
export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  fg: string;
  muted: string;
  accent: string;
  onAccent: string;
  hair: string;
  second: string;
  onSecond: string;
  paper: boolean;
  halftone: string;
  wash: string;
}

export const PALETTES: Record<Part, Palette> = {
  /* Act 1 · Opening: Midnight Cobalt Ink + Acid Volt + Spider-Magenta */
  opening: {
    bg: '#080914',
    surface: '#131629',
    surface2: '#1D223D',
    fg: '#F7F5EE',
    muted: '#BCC2D6',
    accent: '#E2FF2B',
    onAccent: '#090A12',
    hair: 'rgba(247,245,238,0.16)',
    second: '#FF2E88',
    onSecond: '#14000A',
    paper: false,
    halftone: 'rgba(226,255,43,0.36)',
    wash: 'rgba(226,255,43,0.14)',
  },
  /* Act 2 · Receipts: Evidence-Room Ultraviolet + Blaze Vermillion + Cyber Cyan */
  receipts: {
    bg: '#130716',
    surface: '#210E26',
    surface2: '#2F1536',
    fg: '#FFF5EB',
    muted: '#CCB5CF',
    accent: '#FF5429',
    onAccent: '#140406',
    hair: 'rgba(255,245,235,0.16)',
    second: '#2AE8FF',
    onSecond: '#00141A',
    paper: false,
    halftone: 'rgba(255,84,41,0.38)',
    wash: 'rgba(255,84,41,0.16)',
  },
  /* Act 3 · Cleanser: Warm Sunlit Zine Newsprint + Crimson Ink + Royal Cobalt */
  cleanser: {
    bg: '#FDF4E1',
    surface: '#FFFBF2',
    surface2: '#F2E4C8',
    fg: '#15110C',
    muted: '#4A4033',
    accent: '#C91242',
    onAccent: '#FFF8F2',
    hair: 'rgba(21,17,12,0.18)',
    second: '#1B42E5',
    onSecond: '#F5F7FF',
    paper: true,
    halftone: 'rgba(201,18,66,0.28)',
    wash: 'rgba(201,18,66,0.10)',
  },
  /* Act 4 · Relationships: Velvet Berry Ink + Electric Rose + Signal Gold */
  relationships: {
    bg: '#160613',
    surface: '#260D21',
    surface2: '#371430',
    fg: '#FFF1F6',
    muted: '#D4B0C5',
    accent: '#FF368A',
    onAccent: '#18000A',
    hair: 'rgba(255,241,246,0.16)',
    second: '#FFD91A',
    onSecond: '#171100',
    paper: false,
    halftone: 'rgba(255,54,138,0.36)',
    wash: 'rgba(255,54,138,0.15)',
  },
  /* Act 5 · Personal: Acid Zine Paper + Electric Violet + Blaze Tangerine */
  personal: {
    bg: '#EEF4DC',
    surface: '#FFFDF6',
    surface2: '#E1E9C8',
    fg: '#0E130E',
    muted: '#40483B',
    accent: '#461BE0',
    onAccent: '#F8F5FF',
    hair: 'rgba(14,19,14,0.18)',
    second: '#E64008',
    onSecond: '#FFF6F0',
    paper: true,
    halftone: 'rgba(70,27,224,0.28)',
    wash: 'rgba(70,27,224,0.10)',
  },
  /* Act 6 · Afterparty: Neon Arcade Indigo + Hyper Lime + Laser Magenta */
  afterparty: {
    bg: '#07071A',
    surface: '#121333',
    surface2: '#1D1F4A',
    fg: '#F4F3FF',
    muted: '#B9B6DC',
    accent: '#B8FF24',
    onAccent: '#091200',
    hair: 'rgba(244,243,255,0.16)',
    second: '#FF2D9B',
    onSecond: '#14000A',
    paper: false,
    halftone: 'rgba(184,255,36,0.36)',
    wash: 'rgba(184,255,36,0.14)',
  },
};

/**
 * Per-slide architectural background glyph & geometric set mood.
 * Strictly rendered in z-index: 0 (`aria-hidden="true"`) behind opaque cards so
 * advancing through the deck feels like flipping an art-directed Spider-Verse zine.
 */
export interface SlideVisualSet {
  glyph: string;
  pattern: 'halftone' | 'hazard' | 'rings' | 'grid' | 'burst' | 'waves' | 'diagonal';
}

export const SLIDE_SETS: Record<string, SlideVisualSet> = {
  first_message: { glyph: '00:02', pattern: 'burst' },
  scale: { glyph: '2026', pattern: 'diagonal' },
  milestones: { glyph: '#50K', pattern: 'grid' },
  monthly_volume: { glyph: '12M', pattern: 'grid' },
  top_talkers: { glyph: 'TOP', pattern: 'diagonal' },
  room: { glyph: '18', pattern: 'rings' },
  warning: { glyph: '!!!', pattern: 'hazard' },
  heatmap: { glyph: 'LIVE', pattern: 'grid' },
  weekly_rhythm: { glyph: '7D', pattern: 'waves' },
  peak_day_minute: { glyph: '1307', pattern: 'burst' },
  clock_24h: { glyph: '24H', pattern: 'rings' },
  sleep_duel: { glyph: '3AM', pattern: 'diagonal' },
  reply_web: { glyph: 'WEB', pattern: 'rings' },
  streaks_silences: { glyph: '48H', pattern: 'waves' },
  convo_killers: { glyph: 'RIP', pattern: 'hazard' },
  words_of_year: { glyph: 'ABC', pattern: 'halftone' },
  slang_code_switch: { glyph: 'UG', pattern: 'burst' },
  joke_lifecycle: { glyph: 'ARC', pattern: 'waves' },
  group_lore: { glyph: 'LORE', pattern: 'grid' },
  emoji_census: { glyph: '37K', pattern: 'halftone' },
  chat_quirks: { glyph: 'BRO', pattern: 'diagonal' },
  local_life: { glyph: 'LIFE', pattern: 'waves' },
  campus_culture: { glyph: 'VIBE', pattern: 'halftone' },
  meanest_message: { glyph: 'RAW', pattern: 'hazard' },
  roast_of_year: { glyph: 'VS', pattern: 'burst' },
  most_ignored: { glyph: 'SEEN', pattern: 'grid' },
  biggest_l: { glyph: 'L', pattern: 'burst' },
  hottest_take: { glyph: 'HOT', pattern: 'diagonal' },
  the_fight: { glyph: 'LIVE', pattern: 'hazard' },
  unsaid_apology: { glyph: '0', pattern: 'grid' },
  cursed_message: { glyph: '???', pattern: 'halftone' },
  embarrassing_typo: { glyph: '*FIX', pattern: 'grid' },
  deleted_autopsy: { glyph: '437', pattern: 'hazard' },
  things_at_3am: { glyph: '03:00', pattern: 'rings' },
  simp_report: { glyph: 'HYPE', pattern: 'burst' },
  dramatic_exit: { glyph: 'EXIT', pattern: 'hazard' },
  wholesome_reel: { glyph: 'WARM', pattern: 'waves' },
  chat_twin: { glyph: 'TWIN', pattern: 'rings' },
  frenemy: { glyph: 'VS', pattern: 'diagonal' },
  ghosted: { glyph: 'WAIT', pattern: 'grid' },
  roast_target: { glyph: 'AIM', pattern: 'rings' },
  makes_you_laugh: { glyph: 'LOL', pattern: 'burst' },
  three_am_partner: { glyph: '3AM', pattern: 'rings' },
  asymmetric_duos: { glyph: '2→190', pattern: 'diagonal' },
  ship_of_year: { glyph: 'SHIP', pattern: 'burst' },
  transition: { glyph: 'YOU', pattern: 'burst' },
  your_numbers: { glyph: 'STATS', pattern: 'grid' },
  your_archetype: { glyph: 'DNA', pattern: 'rings' },
  your_signatures: { glyph: 'SIGN', pattern: 'halftone' },
  your_best_moment: { glyph: 'PEAK', pattern: 'burst' },
  your_worst_moment: { glyph: 'OOF', pattern: 'hazard' },
  what_people_say: { glyph: 'SAID', pattern: 'diagonal' },
  your_roast: { glyph: 'COOK', pattern: 'burst' },
  your_card: { glyph: '2026', pattern: 'halftone' },
  who_said_it: { glyph: 'WHO?', pattern: 'burst' },
  predict_stats: { glyph: 'BET', pattern: 'diagonal' },
  hot_takes_poll: { glyph: 'VOTE', pattern: 'grid' },
  time_capsule: { glyph: '2027', pattern: 'waves' },
  group_personality: { glyph: 'GC', pattern: 'rings' },
  credits: { glyph: 'CAST', pattern: 'diagonal' },
  post_credits: { glyph: 'END', pattern: 'burst' },
};

export function slideSetFor(chapterId?: string): SlideVisualSet {
  return (chapterId && SLIDE_SETS[chapterId]) || { glyph: '2026', pattern: 'halftone' };
}

export function paletteFor(part: Part): Palette {
  return PALETTES[part] ?? PALETTES.opening;
}

const INK_DARK = '#08080A';
const INK_LIGHT = '#FFFFFF';

function srgbLum(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const to = (i: number) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * to(0) + 0.7152 * to(2) + 0.0722 * to(4);
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [srgbLum(a), srgbLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Best available ink for text placed on `bg`. */
export function inkOn(bg: string): string {
  const dark = contrastRatio(INK_DARK, bg);
  const light = contrastRatio(INK_LIGHT, bg);
  return dark >= light ? INK_DARK : INK_LIGHT;
}

export const PART_LABELS: Record<Part, string> = {
  opening: 'Opening',
  receipts: 'Receipts',
  cleanser: 'Cleanser',
  relationships: 'Relationships',
  personal: 'Personal',
  afterparty: 'Afterparty',
};

export const PART_TRACE: Record<Part, string> = {
  opening: 'the year, in numbers',
  receipts: 'the hall of receipts',
  cleanser: 'one deep breath',
  relationships: 'who talks to who',
  personal: 'your page',
  afterparty: 'afterparty',
};
