import { createElement, type ComponentType } from 'react';
import type { SlideProps } from '../types';
import { FallbackSlide } from '../stage';
import {
  FirstBubble,
  CountUp,
  MonthBars,
  AvatarPicker,
  WarningCard,
  Calendar,
  PeakScroll,
  Clock,
  Streak,
  ReplyWeb,
  WordTetris,
  Lifecycle,
  EmojiCensus,
} from './opening';
import {
  ReceiptGallery,
  ClapbackPairs,
  WaitingTimer,
  Dogpile,
  HotTakes,
  BreakingNews,
  ApologyLedger,
  DeletedScene,
  NightList,
  SimpReport,
  ExitTimer,
} from './receipts';
import { WholesomeReel } from './cleanser';
import { TwinMerge, TaleOfTape, GhostTimer, RoastBoard, LaughMeter, NightChat } from './relationships';
import { Transition, StatsStack, Radar, SignatureCard, Spotlight, Testimony, RoastCard, ShareCard } from './personal';
import { Quiz, Poll, TimeCapsule, GroupCard, Credits, PostCredits } from './afterparty';
import {
  MilestoneReel,
  TalkerArcs,
  WeeklyRhythm,
  SleepDuel,
  ConvoKillers,
  CodeSwitch,
  LoreTimeline,
  ChatQuirks,
  TopicGridSlide,
  AsymmetricDuos,
  ShipSpeed,
  PredictStats,
} from './expanded';

function FallbackTemplate({ chapter, copy, ctx }: SlideProps) {
  return createElement(FallbackSlide, {
    headline: copy.headline ?? chapter.title,
    body: copy.body ?? chapter.fallback?.body ?? undefined,
    trace: ctx.preview ? undefined : chapter.title,
  });
}

/**
 * Every template key the payload can send. Keys that the chapter builder has
 * since renamed (receipt_reveal, versus, argument_scroll, apology_counter,
 * cursed_bubble, cringe_bubble, typo, deleted_autopsy, signature_list,
 * word_cloud) map onto their new canonical templates so no chapter ever
 * renders as a blank.
 */
export const TEMPLATES: Record<string, ComponentType<SlideProps>> = {
  /* opening — the data story */
  first_bubble: FirstBubble,
  count_up: CountUp,
  scale: CountUp,
  monthly_bars: MonthBars,
  avatar_picker: AvatarPicker,
  room: AvatarPicker,
  warning_card: WarningCard,
  warning: WarningCard,
  calendar: Calendar,
  heatmap: Calendar,
  peak_scroll: PeakScroll,
  clock: Clock,
  streak: Streak,
  network: ReplyWeb,
  reply_web: ReplyWeb,
  word_tetris: WordTetris,
  lifecycle: Lifecycle,
  emoji_census: EmojiCensus,

  /* receipts — the hall */
  receipt_gallery: ReceiptGallery,
  clapback_pairs: ClapbackPairs,
  argument_scroll: ClapbackPairs,
  waiting_timer: WaitingTimer,
  dogpile: Dogpile,
  hot_takes: HotTakes,
  hottest_take: HotTakes,
  breaking_news: BreakingNews,
  apology_ledger: ApologyLedger,
  apology_counter: ApologyLedger,
  deleted_scene: DeletedScene,
  deleted_autopsy: DeletedScene,
  night_list: NightList,
  simp_report: SimpReport,
  exit_timer: ExitTimer,

  /* cleanser */
  wholesome_reel: WholesomeReel,

  /* relationships */
  twin_merge: TwinMerge,
  tale_of_tape: TaleOfTape,
  ghost_timer: GhostTimer,
  roast_board: RoastBoard,
  laugh_meter: LaughMeter,
  night_chat: NightChat,

  /* personal */
  transition: Transition,
  stats_stack: StatsStack,
  radar: Radar,
  signature_card: SignatureCard,
  spotlight: Spotlight,
  testimony_swipe: Testimony,
  word_cloud: Testimony,
  roast_card: RoastCard,
  share_card: ShareCard,

  /* afterparty */
  quiz: Quiz,
  poll: Poll,
  time_capsule: TimeCapsule,
  group_card: GroupCard,
  credits: Credits,
  post_credits: PostCredits,

  /* expanded master-pool templates */
  milestone_reel: MilestoneReel,
  talker_arcs: TalkerArcs,
  weekly_rhythm: WeeklyRhythm,
  sleep_duel: SleepDuel,
  convo_killers: ConvoKillers,
  code_switch: CodeSwitch,
  lore_timeline: LoreTimeline,
  chat_quirks: ChatQuirks,
  everyday_life: TopicGridSlide,
  campus_culture: TopicGridSlide,
  asymmetric_duos: AsymmetricDuos,
  ship_speed: ShipSpeed,
  predict_stats: PredictStats,

  /* fallback */
  fallback: FallbackTemplate,
};
