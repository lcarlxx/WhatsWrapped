import type { Envelope, Part, Quote, RosterEntry, Wrapped } from '../types';
import type { ParsedMessage } from './parser';

export interface AnalyzeOptions {
  groupName: string;
  yearFilter: number | 'all';
  youName?: string;
  onProgress?: (pct: number, stage: string) => void;
}

const MEMBER_COLORS = [
  '#E04F5F',
  '#4A8FE7',
  '#22B573',
  '#F5A623',
  '#9B59B6',
  '#00BCD4',
  '#FF6B6B',
  '#8BC34A',
  '#FF9800',
  '#EC407A',
  '#26A69A',
  '#AB47BC',
  '#5C6BC0',
  '#FFA726',
  '#29B6F6',
  '#D4E157',
  '#FF7043',
  '#66BB6A',
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'are', 'was', 'were', 'have', 'has', 'had',
  'not', 'but', 'what', 'all', 'can', 'her', 'his', 'she', 'him', 'they', 'them', 'their', 'our', 'out',
  'who', 'get', 'got', 'just', 'like', 'know', 'about', 'from', 'one', 'will', 'would', 'there', 'when',
  'which', 'more', 'some', 'time', 'only', 'into', 'than', 'then', 'now', 'look', 'come', 'over', 'think',
  'also', 'back', 'after', 'use', 'two', 'how', 'way', 'even', 'new', 'want', 'because', 'any', 'these',
  'give', 'day', 'most', 'really', 'dont', 'cant', 'wont', 'didnt', 'doesnt', 'thats', 'im', 'ive', 'youre',
  'its', 'theyre', 'weve', 'been', 'being', 'doing', 'going', 'make', 'made', 'said', 'say', 'says', 'see',
  'good', 'well', 'much', 'very', 'too', 'still', 'here', 'where', 'why', 'yes', 'yeah', 'yep', 'nah',
  'okay', 'media', 'omitted', 'message', 'deleted', 'edited', 'http', 'https', 'www', 'com', 'man', 'bro',
  'guys', 'thing', 'things', 'people', 'something', 'nothing', 'everything', 'actually', 'literally',
]);

const RE_EMOJI =
  /(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;

const RE_LAUGH =
  /\b(lmao+|lmfao+|haha+|hehe+|hoho+|rofl+|dead+|crying+|screaming+|wheezing|xd+|baha+)\b|😂|🤣|💀|😭/i;

const RE_SPICY =
  /\b(shut up|stfu|dumb|stupid|idiot|clown|delusional|embarrassing|cringe|cooked|washed|fraud|mid|trash|horrible|awful|ugly|crazy|unhinged|insane|audacity|shame|embarrassed|roast|ratio|bozo|loser|broke|desperate|shameless)\b/i;

const RE_HOT_TAKE =
  /\b(unpopular opinion|hot take|hear me out|overrated|underrated|normalize|honestly|lowkey|highkey|controversial|worst take|best take|better than|is mid|are mid|not even good|change my mind)\b/i;

const RE_CURSED =
  /\b(fever dream|cursed|jail|arrest|therapy|police|unhinged|what did i just read|delete this|my eyes|hell|demon|nightmare|illegal|weirdest|bizarre|disturbing|psychopath|feral|horrifying)\b/i;

const RE_HYPE =
  /\b(proud of|love you|you ate|slay|goat|legend|iconic|deserve|amazing|incredible|killed it|crushed it|king|queen|genius|fire|so good|big up|congrats|congratulations|happy birthday|hbd|bestie|appreciate you|grateful|blessed)\b|🔥|👏|🙌|❤️|🫶|👑|💯/i;

const RE_WHOLESOME =
  /\b(happy birthday|hbd|congrats|congratulations|proud of you|love you guys|miss you|appreciate you|thank you so much|grateful|hope you feel better|get well|safe travels|rooting for you|you got this|here for you|good luck)\b|❤️|🥹|🫶|🎉|💐/i;

const RE_APOLOGY =
  /\b(i'm sorry|im sorry|my bad|apologize|apologies|forgive me|mb\b|sorry guys|sorry bro|sorry man|i apologize)\b/i;

const DOW_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return s || 'member';
}

function initialsOf(name: string): string {
  const parts = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return name.slice(0, 2).toUpperCase() || '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function balancedShuffle<T>(items: T[], correctItem: T, slotIndex: number): T[] {
  const others = items.filter((x) => x !== correctItem);
  // Deterministic rotate/shuffle of distractors
  const targetSlot = slotIndex % Math.max(1, items.length);
  const out: T[] = [];
  let oi = 0;
  for (let i = 0; i < items.length; i++) {
    if (i === targetSlot) out.push(correctItem);
    else if (oi < others.length) out.push(others[oi++]);
  }
  return out;
}

function toQuote(m: ParsedMessage, idMap: Map<string, string>): Quote {
  return {
    id: m.id,
    author: idMap.get(m.sender) ?? slugify(m.sender),
    ts: m.ts,
    text: m.text,
  };
}

function fmtHourShort(h: number): string {
  const hh = ((h % 24) + 24) % 24;
  if (hh === 0) return '12 a.m.';
  if (hh < 12) return `${hh} a.m.`;
  if (hh === 12) return '12 p.m.';
  return `${hh - 12} p.m.`;
}

function makeEnvelope(
  index: number,
  part: Part,
  id: string,
  template: string,
  title: string,
  data: unknown,
  copy: Envelope['copy']
): Envelope {
  return {
    id,
    index,
    part,
    template,
    title,
    seen: false,
    data,
    copy,
    privacy: { gate: 'none', approved: true, mode: 'full' },
  };
}

export function analyzeChat(allMessages: ParsedMessage[], options: AnalyzeOptions): Wrapped {
  const report = (pct: number, stage: string) => options.onProgress?.(pct, stage);
  report(12, 'Filtering timeline & roster…');

  const youAlias = options.youName?.trim();
  const filtered = allMessages
    .filter((m) => options.yearFilter === 'all' || m.year === options.yearFilter)
    .map((m) =>
      !m.isSystem && m.sender === 'You' && youAlias
        ? { ...m, sender: youAlias }
        : m
    );

  const userMsgs = filtered.filter((m) => !m.isSystem && m.sender);
  const sysMsgs = filtered.filter((m) => m.isSystem);

  if (userMsgs.length < 5) {
    throw new Error(
      `Only ${userMsgs.length} user messages found for ${options.yearFilter === 'all' ? 'this chat' : options.yearFilter}. Try selecting "All Time" or another year.`
    );
  }

  // Build roster (top 24 active senders max so UI stays crisp, all messages counted)
  const senderCounts = new Map<string, number>();
  for (const m of userMsgs) {
    senderCounts.set(m.sender, (senderCounts.get(m.sender) ?? 0) + 1);
  }
  const sortedSenders = Array.from(senderCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24);

  const idMap = new Map<string, string>();
  const usedIds = new Set<string>();
  const roster: RosterEntry[] = [];
  const totalUserMsgs = userMsgs.length;

  for (let i = 0; i < sortedSenders.length; i++) {
    const [rawName, count] = sortedSenders[i];
    let id = slugify(rawName);
    let n = 2;
    while (usedIds.has(id)) id = `${slugify(rawName)}-${n++}`;
    usedIds.add(id);
    idMap.set(rawName, id);
    roster.push({
      id,
      name: rawName.length > 22 ? rawName.slice(0, 20).trim() + '…' : rawName,
      initials: initialsOf(rawName),
      color: MEMBER_COLORS[i % MEMBER_COLORS.length],
      messages: count,
      share_pct: Number(((count / totalUserMsgs) * 100).toFixed(1)),
      rank: i + 1,
    });
  }

  const byId: Record<string, RosterEntry> = {};
  for (const r of roster) byId[r.id] = r;

  const rosterSet = new Set(idMap.keys());
  const msgs = userMsgs.filter((m) => rosterSet.has(m.sender));

  report(26, 'Crunching rhythms, streaks & hourly clock…');

  // Core aggregates
  let totalWords = 0;
  let totalMedia = 0;
  let totalDeleted = 0;
  let totalEdited = 0;
  let totalLinks = 0;

  const monthlyMap = new Map<string, number>();
  const dailyMap = new Map<string, number>();
  const dowCounts = [0, 0, 0, 0, 0, 0, 0];
  const hourlyCounts = new Array<number>(24).fill(0);
  const grid7x24: number[][] = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const minuteBuckets = new Map<string, ParsedMessage[]>();

  // Per-member stats
  const mWords = new Map<string, number>();
  const mDays = new Map<string, Set<string>>();
  const mHours = new Map<string, number[]>();
  const mHalf1 = new Map<string, number>();
  const mHalf2 = new Map<string, number>();
  const mMedia = new Map<string, number>();
  const mDeleted = new Map<string, number>();
  const mQuestions = new Map<string, number>();
  const mCaps = new Map<string, number>();
  const mLinks = new Map<string, number>();
  const mBursts = new Map<string, number>();
  const mMaxBurst = new Map<string, number>();
  const mTurns = new Map<string, number>();
  const mEdited = new Map<string, number>();
  const mLongest = new Map<string, ParsedMessage>();
  const mWordFreq = new Map<string, Map<string, number>>();
  const mEmojiFreq = new Map<string, Map<string, number>>();
  const mNight = new Map<string, number>();
  const mEarly = new Map<string, number>();
  const mClosers = new Map<string, number>();
  const mKillers = new Map<string, number>();
  const mNecros = new Map<string, number>();
  const mHypeGiven = new Map<string, number>();
  const mApologies = new Map<string, number>();

  const globalWordFreq = new Map<string, number>();
  const globalWordTopMember = new Map<string, Map<string, number>>();
  const globalEmojiFreq = new Map<string, number>();
  const globalEmojiMember = new Map<string, Map<string, number>>();

  for (const r of roster) {
    mWords.set(r.id, 0);
    mDays.set(r.id, new Set());
    mHours.set(r.id, new Array<number>(24).fill(0));
    mHalf1.set(r.id, 0);
    mHalf2.set(r.id, 0);
    mMedia.set(r.id, 0);
    mDeleted.set(r.id, 0);
    mQuestions.set(r.id, 0);
    mCaps.set(r.id, 0);
    mLinks.set(r.id, 0);
    mBursts.set(r.id, 0);
    mMaxBurst.set(r.id, 1);
    mTurns.set(r.id, 0);
    mEdited.set(r.id, 0);
    mWordFreq.set(r.id, new Map());
    mEmojiFreq.set(r.id, new Map());
    mNight.set(r.id, 0);
    mEarly.set(r.id, 0);
    mClosers.set(r.id, 0);
    mKillers.set(r.id, 0);
    mNecros.set(r.id, 0);
    mHypeGiven.set(r.id, 0);
    mApologies.set(r.id, 0);
  }

  const firstMs = msgs[0].ms;
  const lastMs = msgs[msgs.length - 1].ms;
  const midMs = (firstMs + lastMs) / 2;

  // Pairwise interactions
  const pairReplies = new Map<string, number>(); // "a->b"
  const pairResponseSecs = new Map<string, number[]>(); // "a->b"
  const pairLaughs = new Map<string, number>(); // "laugher->funny"
  const pairRoasts = new Map<string, number>(); // "roaster->target"
  const pairHype = new Map<string, number>(); // "giver->receiver"
  const pairNight = new Map<string, number>(); // "a|b"
  const memberRespSecs = new Map<string, number[]>();
  for (const r of roster) memberRespSecs.set(r.id, []);

  // Candidate pools for receipts
  let maxGapMs = 0;
  let maxGapIdx = -1;
  let worstKillerMsg: ParsedMessage | null = null;
  let worstKillerHours = 0;
  let bestNecroMsg: ParsedMessage | null = null;
  let bestNecroHours = 0;

  let curBurstSender = '';
  let curBurstLen = 0;
  let lastDayCloser: ParsedMessage | null = null;

  const spicyCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const clapbackCands: Array<{ score: number; insult: ParsedMessage; clapback: ParsedMessage; laughs: number; winMin: number }> = [];
  const ignoredCands: Array<{ waitMin: number; msg: ParsedMessage; responder: string }> = [];
  const dogpileCands: Array<{ score: number; msg: ParsedMessage; laughs: number; replies: Quote[] }> = [];
  const hotTakeCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const cursedCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const nightCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const hypeCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const wholesomeCands: Array<{ score: number; msg: ParsedMessage }> = [];
  const apologyCands: ParsedMessage[] = [];
  const polls: Array<{
    question: string;
    author: string;
    date: string;
    total_votes: number;
    options: Array<{ label: string; votes: number }>;
  }> = [];

  let questionOnlyCount = 0;
  let ratioLmao = 0;
  let ratioLol = 0;
  let ratioHaha = 0;
  let ratioYes = 0;
  let ratioNo = 0;
  let ratioBro = 0;
  let ratioBruh = 0;
  let ratioDude = 0;
  const bigramFreq = new Map<string, number>();
  const bigramMember = new Map<string, Map<string, number>>();

  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    const uid = idMap.get(m.sender)!;

    totalWords += m.wordCount;
    if (m.isMedia) {
      totalMedia++;
      mMedia.set(uid, (mMedia.get(uid) ?? 0) + 1);
    }
    if (m.isDeleted) {
      totalDeleted++;
      mDeleted.set(uid, (mDeleted.get(uid) ?? 0) + 1);
    }
    if (m.isEdited) {
      totalEdited++;
      mEdited.set(uid, (mEdited.get(uid) ?? 0) + 1);
    }
    if (m.hasLink) {
      totalLinks++;
      mLinks.set(uid, (mLinks.get(uid) ?? 0) + 1);
    }

    monthlyMap.set(m.monthKey, (monthlyMap.get(m.monthKey) ?? 0) + 1);
    dailyMap.set(m.dateKey, (dailyMap.get(m.dateKey) ?? 0) + 1);
    dowCounts[m.dow]++;
    hourlyCounts[m.hour]++;
    grid7x24[m.dow][m.hour]++;

    const minKey = m.ts.slice(0, 16);
    const mb = minuteBuckets.get(minKey);
    if (mb) mb.push(m);
    else minuteBuckets.set(minKey, [m]);

    mWords.set(uid, (mWords.get(uid) ?? 0) + m.wordCount);
    mDays.get(uid)!.add(m.dateKey);
    mHours.get(uid)![m.hour]++;
    if (m.ms <= midMs) mHalf1.set(uid, (mHalf1.get(uid) ?? 0) + 1);
    else mHalf2.set(uid, (mHalf2.get(uid) ?? 0) + 1);

    if (m.hour >= 0 && m.hour < 5) mNight.set(uid, (mNight.get(uid) ?? 0) + 1);
    if (m.hour >= 5 && m.hour < 9) mEarly.set(uid, (mEarly.get(uid) ?? 0) + 1);

    // Day closer tracking
    if (lastDayCloser && lastDayCloser.dateKey !== m.dateKey) {
      const cid = idMap.get(lastDayCloser.sender)!;
      mClosers.set(cid, (mClosers.get(cid) ?? 0) + 1);
    }
    lastDayCloser = m;

    // Burst & turn tracking
    if (m.sender === curBurstSender && i > 0 && m.ms - msgs[i - 1].ms <= 120_000) {
      curBurstLen++;
      if (curBurstLen === 4) mBursts.set(uid, (mBursts.get(uid) ?? 0) + 1);
      if (curBurstLen > (mMaxBurst.get(uid) ?? 1)) mMaxBurst.set(uid, curBurstLen);
    } else {
      curBurstSender = m.sender;
      curBurstLen = 1;
      mTurns.set(uid, (mTurns.get(uid) ?? 0) + 1);
    }

    // Text-based signals
    const text = m.text;
    const isText = !m.isMedia && !m.isDeleted && text.length > 0;
    if (isText) {
      const trimmed = text.trim();
      if (/^\?+$/.test(trimmed)) questionOnlyCount++;
      if (text.includes('?')) mQuestions.set(uid, (mQuestions.get(uid) ?? 0) + 1);
      const letters = text.replace(/[^A-Za-z]/g, '');
      if (letters.length >= 8 && letters === letters.toUpperCase()) {
        mCaps.set(uid, (mCaps.get(uid) ?? 0) + 1);
      }

      const lower = text.toLowerCase();
      if (/\blmao+\b|\blmfao+\b/.test(lower)) ratioLmao++;
      if (/\blol+\b/.test(lower)) ratioLol++;
      if (/\b(?:ha){2,}h?\b/.test(lower)) ratioHaha++;
      if (/\b(?:yes|yeah|yep|yup|yea)\b/.test(lower)) ratioYes++;
      if (/\b(?:no|nah|nope)\b/.test(lower)) ratioNo++;
      if (/\bbro\b/.test(lower)) ratioBro++;
      if (/\bbruh\b/.test(lower)) ratioBruh++;
      if (/\bdude\b/.test(lower)) ratioDude++;

      if (m.isPoll) {
        const pLines = text.split('\n').map((s) => s.trim()).filter(Boolean);
        const q = (pLines[0] ?? '').replace(/^POLL:\s*/i, '').trim();
        const opts = pLines
          .slice(1)
          .map((l) => {
            const vm = l.match(/\((\d+)\s*votes?\)\s*$/i);
            const votes = vm ? Number(vm[1]) : 0;
            const label = l.replace(/^OPTION:\s*/i, '').replace(/\(\d+\s*votes?\)\s*$/i, '').trim();
            return { label, votes };
          })
          .filter((o) => o.label.length > 0);
        const totalVotes = opts.reduce((s, o) => s + o.votes, 0);
        if (q) {
          polls.push({
            question: q,
            author: byId[uid].name,
            date: m.dateKey,
            total_votes: totalVotes,
            options: opts.slice(0, 4),
          });
        }
      }

      if (m.wordCount >= 18 && !m.hasLink && !m.isPoll) {
        const prevLong = mLongest.get(uid);
        if (!prevLong || m.wordCount > prevLong.wordCount) mLongest.set(uid, m);
      }

      // Word frequencies (skip links & super short tokens)
      const rawTokens = text
        .toLowerCase()
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[^a-z0-9'\s]/g, ' ')
        .split(/\s+/)
        .map((w) => w.replace(/^'+|'+$/g, ''))
        .filter((w) => w.length > 0 && !/^\d+$/.test(w));
      const uMap = mWordFreq.get(uid)!;
      for (const w of rawTokens) {
        if (w.length < 3 || w.length > 22 || STOPWORDS.has(w)) continue;
        globalWordFreq.set(w, (globalWordFreq.get(w) ?? 0) + 1);
        uMap.set(w, (uMap.get(w) ?? 0) + 1);
        let wm = globalWordTopMember.get(w);
        if (!wm) {
          wm = new Map();
          globalWordTopMember.set(w, wm);
        }
        wm.set(uid, (wm.get(uid) ?? 0) + 1);
      }
      // True adjacent 2-word catchphrases (never stitch non-adjacent words across stripped stopwords)
      if (!m.hasLink && !m.isPoll && rawTokens.length >= 2) {
        const seenBigrams = new Set<string>();
        for (let t = 0; t + 1 < rawTokens.length; t++) {
          const w1 = rawTokens[t];
          const w2 = rawTokens[t + 1];
          if (w1 === w2 || w1.length < 2 || w2.length < 2 || w1.length > 16 || w2.length > 16) continue;
          // At least one word must be a distinctive non-stopword (>=3 chars), and avoid weak dangling openers/closers
          const w1Sig = w1.length >= 3 && !STOPWORDS.has(w1);
          const w2Sig = w2.length >= 3 && !STOPWORDS.has(w2);
          if (!w1Sig && !w2Sig) continue;
          if (!w1Sig && /^(the|and|but|for|with|that|this|from|have|has|was|were|are|you|your|they|them|his|her|its|our|who|what|when|where|how|why|can|will|just|like|really|very)$/.test(w1)) continue;
          if (!w2Sig && /^(the|and|but|for|with|that|this|from|have|has|was|were|are|you|your|they|them|his|her|its|our|who|what|when|where|how|why|can|will|just|like|really|very|to|of|in|on|at|is|it|a|an)$/.test(w2)) continue;
          const bg = `${w1} ${w2}`;
          if (seenBigrams.has(bg)) continue;
          seenBigrams.add(bg);
          bigramFreq.set(bg, (bigramFreq.get(bg) ?? 0) + 1);
          let bm = bigramMember.get(bg);
          if (!bm) {
            bm = new Map();
            bigramMember.set(bg, bm);
          }
          bm.set(uid, (bm.get(uid) ?? 0) + 1);
        }
      }

      // Emojis
      const ems = text.match(RE_EMOJI);
      if (ems) {
        const ue = mEmojiFreq.get(uid)!;
        for (const em of ems) {
          globalEmojiFreq.set(em, (globalEmojiFreq.get(em) ?? 0) + 1);
          ue.set(em, (ue.get(em) ?? 0) + 1);
          let emMap = globalEmojiMember.get(em);
          if (!emMap) {
            emMap = new Map();
            globalEmojiMember.set(em, emMap);
          }
          emMap.set(uid, (emMap.get(uid) ?? 0) + 1);
        }
      }

      // Lexical receipts mining
      if (text.length >= 14 && text.length <= 260 && !m.hasLink && !m.isPoll) {
        if (RE_SPICY.test(text)) {
          const score = (text.match(RE_SPICY)?.length ?? 1) * 3 + Math.min(4, m.wordCount / 8) + (text.includes('!') ? 1.5 : 0);
          spicyCands.push({ score, msg: m });
        }
        if (RE_HOT_TAKE.test(text) && m.wordCount >= 6) {
          hotTakeCands.push({ score: 5 + Math.min(5, m.wordCount / 6), msg: m });
        }
        if (RE_CURSED.test(text) && m.wordCount >= 5) {
          cursedCands.push({ score: 4 + Math.min(4, m.wordCount / 7), msg: m });
        }
        if (m.hour >= 1 && m.hour <= 4 && m.wordCount >= 4) {
          nightCands.push({ score: (m.hour === 3 ? 4 : 2) + Math.min(5, m.wordCount / 6), msg: m });
        }
        if (RE_HYPE.test(text) && m.wordCount >= 4) {
          mHypeGiven.set(uid, (mHypeGiven.get(uid) ?? 0) + 1);
          hypeCands.push({ score: 3 + Math.min(4, m.wordCount / 6), msg: m });
        }
        if (RE_WHOLESOME.test(text) && m.wordCount >= 5) {
          wholesomeCands.push({ score: 4 + Math.min(5, m.wordCount / 6), msg: m });
        }
        if (RE_APOLOGY.test(text)) {
          mApologies.set(uid, (mApologies.get(uid) ?? 0) + 1);
          if (apologyCands.length < 10) apologyCands.push(m);
        }
      }
    }

    // Inter-message dynamics with previous message
    if (i > 0) {
      const prev = msgs[i - 1];
      const prevUid = idMap.get(prev.sender)!;
      const dtMs = m.ms - prev.ms;
      const dtSec = dtMs / 1000;

      if (dtMs > maxGapMs) {
        maxGapMs = dtMs;
        maxGapIdx = i;
      }

      // Silence >= 4 hours => convo killer + necromancer
      if (dtMs >= 4 * 3600_000) {
        const hrs = Math.round(dtMs / 3600_000);
        mKillers.set(prevUid, (mKillers.get(prevUid) ?? 0) + 1);
        mNecros.set(uid, (mNecros.get(uid) ?? 0) + 1);
        if (hrs > worstKillerHours && !prev.isMedia && !prev.isDeleted && prev.text.length >= 6) {
          worstKillerHours = hrs;
          worstKillerMsg = prev;
        }
        if (hrs > bestNecroHours && !m.isMedia && !m.isDeleted && m.text.length >= 6) {
          bestNecroHours = hrs;
          bestNecroMsg = m;
        }
      }

      // Most ignored: non-media question/message followed by >= 45 min wait
      if (dtMs >= 45 * 60_000 && dtMs <= 48 * 3600_000 && !prev.isMedia && !prev.isDeleted && prev.text.length >= 12 && prev.text.length <= 220 && prev.hour >= 8 && prev.hour <= 22) {
        ignoredCands.push({ waitMin: Math.round(dtMs / 60_000), msg: prev, responder: uid });
      }

      // Cross-member reply within 10 minutes
      if (prevUid !== uid && dtSec >= 1 && dtSec <= 600) {
        const key = `${uid}->${prevUid}`;
        pairReplies.set(key, (pairReplies.get(key) ?? 0) + 1);
        const arr = pairResponseSecs.get(key);
        if (arr) arr.push(dtSec);
        else pairResponseSecs.set(key, [dtSec]);
        memberRespSecs.get(uid)!.push(dtSec);

        if (isText && RE_LAUGH.test(text)) {
          pairLaughs.set(key, (pairLaughs.get(key) ?? 0) + 1);
        }
        if (isText && RE_SPICY.test(text)) {
          pairRoasts.set(key, (pairRoasts.get(key) ?? 0) + 1);
        }
        if (isText && RE_HYPE.test(text)) {
          pairHype.set(key, (pairHype.get(key) ?? 0) + 1);
        }
        if (m.hour >= 0 && m.hour <= 4) {
          const nKey = uid < prevUid ? `${uid}|${prevUid}` : `${prevUid}|${uid}`;
          pairNight.set(nKey, (pairNight.get(nKey) ?? 0) + 1);
        }
      }
    }
  }

  report(55, 'Mining clapbacks, dogpiles & inside moments…');

  // Mine dogpiles & clapbacks (look ahead up to 6 messages within 3 min)
  let lastDogpileMs = -1;
  let lastClapMs = -1;
  for (let i = 0; i < msgs.length - 2; i++) {
    const m = msgs[i];
    if (m.isMedia || m.isDeleted || m.text.length < 10 || m.text.length > 220) continue;
    const uid = idMap.get(m.sender)!;

    let laughs = 0;
    const laughers = new Set<string>();
    const replies: Quote[] = [];
    for (let j = i + 1; j < Math.min(msgs.length, i + 8); j++) {
      const nxt = msgs[j];
      if (nxt.ms - m.ms > 180_000) break;
      const nUid = idMap.get(nxt.sender)!;
      if (nUid !== uid && !nxt.isMedia && !nxt.isDeleted) {
        if (RE_LAUGH.test(nxt.text)) {
          laughs++;
          laughers.add(nUid);
        }
        if (replies.length < 3) replies.push(toQuote(nxt, idMap));
      }
    }

    if (laughers.size >= 2 && m.ms - lastDogpileMs > 90 * 60_000) {
      dogpileCands.push({ score: laughers.size * 3 + laughs, msg: m, laughs, replies });
      lastDogpileMs = m.ms;
    }

    // Clapback pair: spicy reply within 3 min followed by laughs
    if (i > 0 && RE_SPICY.test(m.text) && laughs >= 1 && m.ms - lastClapMs > 90 * 60_000) {
      const prev = msgs[i - 1];
      if (prev.sender !== m.sender && !prev.isMedia && !prev.isDeleted && prev.text.length >= 6 && m.ms - prev.ms <= 180_000) {
        clapbackCands.push({
          score: laughs * 3 + 4,
          insult: prev,
          clapback: m,
          laughs,
          winMin: Math.max(1, Math.round((m.ms - prev.ms) / 60_000)),
        });
        lastClapMs = m.ms;
      }
    }
  }

  // Enrich roster entries with words, active_days, peak_hour, signature word/emoji
  for (const r of roster) {
    r.words = mWords.get(r.id) ?? 0;
    r.active_days = mDays.get(r.id)?.size ?? 0;
    const hrs = mHours.get(r.id)!;
    let bestH = 20;
    for (let h = 0; h < 24; h++) if (hrs[h] > hrs[bestH]) bestH = h;
    r.peak_hour = bestH;

    // Distinctive signature word (TF-IDF-ish ratio vs group)
    const wf = mWordFreq.get(r.id)!;
    let bestW = '';
    let bestWScore = 0;
    for (const [w, c] of wf.entries()) {
      if (c < 3) continue;
      const g = globalWordFreq.get(w) ?? c;
      const score = (c / Math.max(1, g)) * Math.log(c + 1);
      if (score > bestWScore) {
        bestWScore = score;
        bestW = w;
      }
    }
    r.signature_word = bestW || null;

    const ef = mEmojiFreq.get(r.id)!;
    let bestE = '';
    let bestEC = 0;
    for (const [em, c] of ef.entries()) {
      if (c > bestEC) {
        bestEC = c;
        bestE = em;
      }
    }
    r.signature_emoji = bestE || null;
  }

  report(72, 'Assembling chapters & personal cards…');

  // Helper values
  const sortedMonths = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, n]) => ({ month, n }));
  const peakMonth = sortedMonths.reduce((a, b) => (b.n > a.n ? b : a), sortedMonths[0]);
  const troughMonth = sortedMonths.reduce((a, b) => (b.n < a.n ? b : a), sortedMonths[0]);

  const activeDaysSorted = Array.from(dailyMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const totalActiveDays = activeDaysSorted.length;
  const spanDays = Math.max(1, Math.round((lastMs - firstMs) / 86_400_000) + 1);
  const peakDayEntry = activeDaysSorted.reduce((a, b) => (b[1] > a[1] ? b : a), activeDaysSorted[0]);

  // Peak minute
  let peakMinKey = '';
  let peakMinMsgs: ParsedMessage[] = [];
  for (const [k, arr] of minuteBuckets.entries()) {
    if (arr.length > peakMinMsgs.length) {
      peakMinKey = k;
      peakMinMsgs = arr;
    }
  }

  // Longest active day streak
  let bestStreak = 1;
  let bestStreakStart = activeDaysSorted[0]?.[0] ?? '';
  let bestStreakEnd = bestStreakStart;
  let curStreak = 1;
  let curStart = bestStreakStart;
  for (let i = 1; i < activeDaysSorted.length; i++) {
    const prevD = Date.parse(activeDaysSorted[i - 1][0]);
    const curD = Date.parse(activeDaysSorted[i][0]);
    if (Math.round((curD - prevD) / 86_400_000) === 1) {
      curStreak++;
      if (curStreak > bestStreak) {
        bestStreak = curStreak;
        bestStreakStart = curStart;
        bestStreakEnd = activeDaysSorted[i][0];
      }
    } else {
      curStreak = 1;
      curStart = activeDaysSorted[i][0];
    }
  }

  // Weekly rhythm + ghost days + longest nonstop typing marathon (<=10 min gap)
  const dowData = DOW_LABELS.map((short, idx) => ({
    day: DOW_FULL[idx],
    short,
    count: dowCounts[idx],
    n: dowCounts[idx],
    pct: Number(((dowCounts[idx] / totalUserMsgs) * 100).toFixed(1)),
  }));
  const loudestDow = dowData.reduce((a, b) => (b.count > a.count ? b : a), dowData[0]);
  const quietestDow = dowData.reduce((a, b) => (b.count < a.count ? b : a), dowData[0]);
  const weekendPct = Number((((dowCounts[5] + dowCounts[6]) / totalUserMsgs) * 100).toFixed(1));

  // Ghost days (0 messages between first and last date)
  const ghostDays: string[] = [];
  if (activeDaysSorted.length >= 2) {
    const startUtc = Date.parse(`${activeDaysSorted[0][0]}T00:00:00Z`);
    const endUtc = Date.parse(`${activeDaysSorted[activeDaysSorted.length - 1][0]}T00:00:00Z`);
    const totalSpanDays = Math.min(400, Math.round((endUtc - startUtc) / 86_400_000));
    for (let dOff = 0; dOff <= totalSpanDays; dOff++) {
      const key = new Date(startUtc + dOff * 86_400_000).toISOString().slice(0, 10);
      if (!dailyMap.has(key)) ghostDays.push(key);
    }
  }

  // Longest nonstop typing marathon (consecutive messages <= 10 min apart)
  let bestMarStart = 0;
  let bestMarEnd = 0;
  let bestMarDur = 0;
  let curMarStart = 0;
  for (let i = 1; i < msgs.length; i++) {
    if (msgs[i].ms - msgs[i - 1].ms <= 10 * 60_000) {
      const dur = msgs[i].ms - msgs[curMarStart].ms;
      if (dur > bestMarDur) {
        bestMarDur = dur;
        bestMarStart = curMarStart;
        bestMarEnd = i;
      }
    } else {
      curMarStart = i;
    }
  }
  const marathonData =
    bestMarDur >= 15 * 60_000
      ? {
          duration_min: Math.round(bestMarDur / 60_000),
          messages: bestMarEnd - bestMarStart + 1,
          people: new Set(msgs.slice(bestMarStart, bestMarEnd + 1).map((m) => m.sender)).size,
          date: msgs[bestMarStart].dateKey,
          start_time: msgs[bestMarStart].ts.slice(11, 16),
          end_time: msgs[bestMarEnd].ts.slice(11, 16),
        }
      : null;

  // Clock
  let peakHour = 0;
  let quietHour = 0;
  for (let h = 1; h < 24; h++) {
    if (hourlyCounts[h] > hourlyCounts[peakHour]) peakHour = h;
    if (hourlyCounts[h] < hourlyCounts[quietHour]) quietHour = h;
  }
  const lateTotal = hourlyCounts[0] + hourlyCounts[1] + hourlyCounts[2] + hourlyCounts[3] + hourlyCounts[4];
  const lateSharePct = Number(((lateTotal / totalUserMsgs) * 100).toFixed(1));

  // Top reply pairs (undirected)
  const undirectedPairs = new Map<string, { a: string; b: string; count: number; aToB: number; bToA: number }>();
  for (const [k, cnt] of pairReplies.entries()) {
    const [from, to] = k.split('->');
    const [a, b] = from < to ? [from, to] : [to, from];
    const pk = `${a}|${b}`;
    let entry = undirectedPairs.get(pk);
    if (!entry) {
      entry = { a, b, count: 0, aToB: 0, bToA: 0 };
      undirectedPairs.set(pk, entry);
    }
    entry.count += cnt;
    if (from === a) entry.aToB += cnt;
    else entry.bToA += cnt;
  }
  const topPairs = Array.from(undirectedPairs.values())
    .sort((x, y) => y.count - x.count)
    .slice(0, 10);

  // Per-member twin helper
  const twinOf = new Map<string, { twin: string; score: number; runners: Array<{ id: string; pct: number }> }>();
  for (const r of roster) {
    const scores = roster
      .filter((o) => o.id !== r.id)
      .map((o) => {
        const ab = pairReplies.get(`${r.id}->${o.id}`) ?? 0;
        const ba = pairReplies.get(`${o.id}->${r.id}`) ?? 0;
        return { id: o.id, total: ab + ba };
      })
      .sort((a, b) => b.total - a.total);
    const maxTot = Math.max(1, scores[0]?.total ?? 1);
    const twinId = scores[0]?.id ?? roster.find((o) => o.id !== r.id)?.id ?? r.id;
    const simPct = Math.min(98, Math.max(52, Math.round(58 + (Math.min(maxTot, 120) / 120) * 38)));
    twinOf.set(r.id, {
      twin: twinId,
      score: simPct,
      runners: scores.slice(1, 3).map((s) => ({
        id: s.id,
        pct: Math.max(30, Math.round((s.total / maxTot) * simPct)),
      })),
    });
  }

  // Group Lore timeline from system messages
  const loreTimeline = sysMsgs
    .filter((s) =>
      /changed this group|changed the subject|changed the group|added|removed|created group|admin/i.test(s.text)
    )
    .slice(0, 16)
    .map((s) => ({
      date: s.dateKey,
      actor: s.text.split(/\s+/)[0] ?? 'Admin',
      text: s.text,
      kind: /icon/i.test(s.text)
        ? 'icon'
        : /subject|name/i.test(s.text)
          ? 'name'
          : /removed/i.test(s.text)
            ? 'remove'
            : /added/i.test(s.text)
              ? 'add'
              : 'admin',
    }));

  // Build dynamic chapters list
  const chapters: Envelope[] = [];
  let idx = 1;
  const push = (part: Part, id: string, template: string, title: string, data: unknown, copy: Envelope['copy']) => {
    chapters.push(makeEnvelope(idx++, part, id, template, title, data, copy));
  };

  const displayYear =
    options.yearFilter === 'all' ? msgs[msgs.length - 1].year : options.yearFilter;
  const groupName = options.groupName.trim() || 'Group Chat';

  /* ==================== ACT 1: OPENING ==================== */
  const firstTextMsg = msgs.find((m) => !m.isMedia && !m.isDeleted && m.text.length > 0) ?? msgs[0];
  push(
    'opening',
    'first_message',
    'first_bubble',
    'The first message',
    {
      ts: firstTextMsg.ts,
      date: firstTextMsg.dateKey,
      time: firstTextMsg.ts.slice(11, 16),
      author: idMap.get(firstTextMsg.sender),
      window_days: spanDays,
      quote: toQuote(firstTextMsg, idMap),
    },
    {
      eyebrow: `${groupName} · ${options.yearFilter === 'all' ? 'All Time' : displayYear}`,
      headline: 'How it all started.',
      body: [`${byId[idMap.get(firstTextMsg.sender)!].name} broke the silence first.`],
    }
  );

  const msgsPerDay = Math.round(totalUserMsgs / Math.max(1, totalActiveDays));
  push(
    'opening',
    'scale',
    'count_up',
    'The scale of the year',
    {
      counts: {
        messages: totalUserMsgs,
        words: totalWords,
        days: totalActiveDays,
        members: roster.length,
        media: totalMedia,
        links: totalLinks,
      },
      rates: { messages_per_day: msgsPerDay },
      equivalences: [
        `About ${Math.max(1, Math.round(totalWords / 50000))} full-length novels worth of words.`,
        `${msgsPerDay} messages on every active day.`,
      ],
      stack: [
        { label: 'Messages', value: totalUserMsgs },
        { label: 'Words', value: totalWords },
        { label: 'Media sent', value: totalMedia },
        { label: 'Active days', value: totalActiveDays },
      ],
    },
    {
      eyebrow: 'The big numbers',
      headline: `${totalUserMsgs.toLocaleString()} messages.`,
      body: [`${roster.length} people across ${totalActiveDays} active days.`],
    }
  );

  if (sortedMonths.length >= 2) {
    push(
      'opening',
      'monthly_volume',
      'monthly_bars',
      'Month by month',
      {
        months: sortedMonths,
        peak: peakMonth,
        trough: troughMonth,
        avg: Math.round(totalUserMsgs / sortedMonths.length),
        caption: `${peakMonth.month} led the chat with ${peakMonth.n.toLocaleString()} messages.`,
      },
      {
        eyebrow: 'The rhythm',
        headline: `${peakMonth.month} went crazy.`,
        body: [`Peak month hit ${peakMonth.n.toLocaleString()} messages — quietest was ${troughMonth.month} (${troughMonth.n.toLocaleString()}).`],
      }
    );
  }

  const leaders = roster.slice(0, 8).map((r, rankIdx) => {
    const h1 = mHalf1.get(r.id) ?? 0;
    const h2 = mHalf2.get(r.id) ?? 0;
    const delta = h1 > 0 ? Math.round(((h2 - h1) / h1) * 100) : 0;
    return {
      id: r.id,
      name: r.name,
      messages: r.messages ?? 0,
      share_pct: r.share_pct ?? 0,
      top_pct: Math.max(1, Math.round(((rankIdx + 1) / Math.max(1, roster.length)) * 100)),
      first_half: h1,
      second_half: h2,
      delta_pct: delta,
    };
  });
  const mostConsistentMember = roster.reduce(
    (a, b) => ((b.active_days ?? 0) > (a.active_days ?? 0) ? b : a),
    roster[0]
  );
  const top3Share = Number(
    roster
      .slice(0, 3)
      .reduce((s, r) => s + (r.share_pct ?? 0), 0)
      .toFixed(1)
  );
  push(
    'opening',
    'top_talkers',
    'talker_arcs',
    'Who carried the chat',
    {
      leaders,
      top3_share_pct: top3Share,
      most_consistent: {
        id: mostConsistentMember.id,
        name: mostConsistentMember.name,
        active_days: mostConsistentMember.active_days ?? 0,
        of_days: totalActiveDays,
      },
      glow_up: [...leaders].sort((a, b) => b.delta_pct - a.delta_pct).slice(0, 2),
      downfall: [...leaders].sort((a, b) => a.delta_pct - b.delta_pct).slice(0, 2),
      caption: `Top 3 talkers sent ${top3Share}% of every message.`,
    },
    {
      eyebrow: 'Leaderboard',
      headline: `${roster[0].name} carried.`,
      body: [`${roster[0].messages?.toLocaleString()} messages (${roster[0].share_pct}% of the entire chat).`],
    }
  );

  push(
    'opening',
    'room',
    'avatar_picker',
    "Who's in the room",
    { members: roster.map((r) => r.id), count: roster.length },
    {
      headline: `${roster.length} people, one thread.`,
      body: ['Pick your name to unlock your personal slides.', 'Personal mode unlocked.'],
    }
  );

  push(
    'opening',
    'heatmap',
    'heatmap',
    'When the chat is alive',
    {
      grid: grid7x24,
      days: activeDaysSorted.map(([date, n]) => ({ date, n })),
      max: peakDayEntry[1],
      n_days: totalActiveDays,
      top_days: [...activeDaysSorted].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([date, n]) => ({ date, n })),
      caption: `Brightest square: ${loudestDow.day} around ${fmtHourShort(peakHour)}.`,
    },
    {
      eyebrow: 'Activity heatmap',
      headline: `${loudestDow.day} nights hit different.`,
      body: [`Every cell tracks when ${groupName} is most active.`],
    }
  );

  push(
    'opening',
    'weekly_rhythm',
    'weekly_rhythm',
    'The weekly pulse',
    {
      days: dowData,
      loudest: loudestDow,
      quietest: quietestDow,
      weekend_pct: weekendPct,
      ghost_days: ghostDays,
      ghost_count: ghostDays.length,
      marathon: marathonData,
      caption: `${loudestDow.day} is the loudest day (${loudestDow.pct}%), ${quietestDow.day} is the quietest.`,
    },
    {
      eyebrow: 'Day of week',
      headline: `${loudestDow.day} wins the week.`,
      body: [`Weekends account for ${weekendPct}% of the group chat.`],
    }
  );

  if (peakMinMsgs.length >= 2) {
    push(
      'opening',
      'peak_day_minute',
      'peak_scroll',
      'The loudest day & minute',
      {
        day: { date: peakDayEntry[0], n: peakDayEntry[1] },
        minute: { ts: `${peakMinKey}:00`, n: peakMinMsgs.length },
        minute_counts: peakMinMsgs.map((_, k) => k + 1),
        messages: peakMinMsgs
          .filter((m) => !m.isMedia && !m.isDeleted && m.text.length > 0)
          .slice(0, 8)
          .map((m) => toQuote(m, idMap)),
      },
      {
        eyebrow: 'Peak chaos',
        headline: `${peakDayEntry[1].toLocaleString()} messages in one day.`,
        body: [`${peakDayEntry[0]} broke the record, peaking at ${peakMinMsgs.length} texts in a single minute.`],
      }
    );
  }

  push(
    'opening',
    'clock_24h',
    'clock',
    'Around the 24-hour clock',
    {
      hourly: hourlyCounts,
      bars: hourlyCounts.map((n, hour) => ({ hour, n })),
      peak_hour: peakHour,
      quiet_hour: quietHour,
      late_share_pct: lateSharePct,
      caption: `Peak hour is ${fmtHourShort(peakHour)}; ${lateSharePct}% of texts land after midnight.`,
    },
    {
      eyebrow: 'Sleep schedule check',
      headline: `Peak hour: ${fmtHourShort(peakHour)}.`,
      body: [`Quietest at ${fmtHourShort(quietHour)} — ${lateSharePct}% of messages happened between midnight and 5 a.m.`],
    }
  );

  // Sleep duel
  const nightOwls = roster
    .filter((r) => (r.messages ?? 0) >= 10)
    .map((r) => ({
      id: r.id,
      name: r.name,
      pct: Number((((mNight.get(r.id) ?? 0) / Math.max(1, r.messages ?? 1)) * 100).toFixed(1)),
      sleep_start: 4,
      sleep_end: 10,
    }))
    .sort((a, b) => b.pct - a.pct);
  const earlyBirds = roster
    .filter((r) => (r.messages ?? 0) >= 10)
    .map((r) => ({
      id: r.id,
      name: r.name,
      pct: Number((((mEarly.get(r.id) ?? 0) / Math.max(1, r.messages ?? 1)) * 100).toFixed(1)),
      sleep_start: 23,
      sleep_end: 6,
    }))
    .sort((a, b) => b.pct - a.pct);
  const closersList = roster
    .map((r) => ({ name: r.name, nights: mClosers.get(r.id) ?? 0 }))
    .filter((c) => c.nights > 0)
    .sort((a, b) => b.nights - a.nights);

  if (nightOwls.length >= 2) {
    const owlMsg = msgs.find((m) => m.hour >= 1 && m.hour <= 4 && !m.isMedia && !m.isDeleted && m.text.length >= 12);
    const birdMsg = msgs.find((m) => m.hour >= 5 && m.hour <= 8 && !m.isMedia && !m.isDeleted && m.text.length >= 12);
    push(
      'opening',
      'sleep_duel',
      'sleep_duel',
      'Night owls vs. early birds',
      {
        night_owls: nightOwls.slice(0, 3),
        early_birds: earlyBirds.slice(0, 3),
        closers: closersList.slice(0, 3),
        owl_quote: owlMsg ? toQuote(owlMsg, idMap) : null,
        bird_quote: birdMsg ? toQuote(birdMsg, idMap) : null,
      },
      {
        eyebrow: 'Two different timezones',
        headline: 'Night shift vs. morning crew.',
        body: [`${nightOwls[0].name} leads the after-midnight shift (${nightOwls[0].pct}%).`],
      }
    );
  }

  if (topPairs.length >= 1) {
    push(
      'opening',
      'reply_web',
      'reply_web',
      'Who talks to who',
      {
        nodes: roster.slice(0, 12).map((r) => ({ id: r.id, name: r.name, messages: r.messages ?? 0 })),
        edges: topPairs.map((p) => ({ a: p.a, b: p.b, weight: p.count })),
        top_pairs: topPairs.map((p) => ({ a: p.a, b: p.b, count: p.count, a_to_b: p.aToB, b_to_a: p.bToA })),
        ranked_pairs: topPairs.map((p) => ({ a: p.a, b: p.b, count: p.count, a_to_b: p.aToB, b_to_a: p.bToA })),
      },
      {
        eyebrow: 'Reply network',
        headline: `${byId[topPairs[0].a].name} & ${byId[topPairs[0].b].name}.`,
        body: [`Your most active back-and-forth pair with ${topPairs[0].count.toLocaleString()} quick replies.`],
      }
    );
  }

  const gapMsg = maxGapIdx > 0 ? msgs[maxGapIdx] : null;
  const gapHours = Number((maxGapMs / 3600_000).toFixed(1));
  push(
    'opening',
    'streaks_silences',
    'streak',
    'Streaks & silences',
    {
      streak: { days: bestStreak, start: bestStreakStart, end: bestStreakEnd },
      gap: {
        hours: gapHours,
        start_ts: maxGapIdx > 0 ? msgs[maxGapIdx - 1].ts : msgs[0].ts,
        end_ts: gapMsg ? gapMsg.ts : msgs[0].ts,
        breaker: gapMsg ? idMap.get(gapMsg.sender) : roster[0].id,
      },
      revival: gapMsg && !gapMsg.isMedia && !gapMsg.isDeleted ? toQuote(gapMsg, idMap) : null,
    },
    {
      eyebrow: 'Endurance',
      headline: `${bestStreak}-day streak.`,
      body: [`Longest silence lasted ${gapHours} hours.`],
    }
  );

  // Convo killers & necromancers
  const killers = roster
    .map((r) => ({ id: r.id, name: r.name, count: mKillers.get(r.id) ?? 0 }))
    .filter((k) => k.count > 0)
    .sort((a, b) => b.count - a.count);
  const necros = roster
    .map((r) => ({ id: r.id, name: r.name, count: mNecros.get(r.id) ?? 0 }))
    .filter((k) => k.count > 0)
    .sort((a, b) => b.count - a.count);
  if (killers.length > 0 && necros.length > 0) {
    push(
      'opening',
      'convo_killers',
      'convo_killers',
      'Chat killers & necromancers',
      {
        killers: killers.slice(0, 3),
        necromancers: necros.slice(0, 3),
        killer_quote: worstKillerMsg ? toQuote(worstKillerMsg, idMap) : null,
        killer_silence_hours: worstKillerHours || 4,
        necro_quote: bestNecroMsg ? toQuote(bestNecroMsg, idMap) : null,
        necro_silence_hours: bestNecroHours || 4,
      },
      {
        eyebrow: 'Conversation physics',
        headline: `${killers[0].name} ends threads.`,
        body: [`${necros[0].name} brings the group back from the dead (${necros[0].count} revivals).`],
      }
    );
  }

  // Words of the year
  const topWords = Array.from(globalWordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => {
      const mMap = globalWordTopMember.get(word);
      let topId = roster[0].id;
      let topC = 0;
      if (mMap) {
        for (const [uid, c] of mMap.entries()) {
          if (c > topC) {
            topC = c;
            topId = uid;
          }
        }
      }
      return { word, count, top_user: byId[topId]?.name ?? topId, member: topId };
    });

  const topEmojis = Array.from(globalEmojiFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([emoji, count]) => ({ emoji, count }));
  const totalEmojiCount = Array.from(globalEmojiFreq.values()).reduce((a, b) => a + b, 0);

  if (topWords.length >= 4) {
    push(
      'opening',
      'words_of_year',
      'word_tetris',
      'Words of the year',
      {
        words: topWords,
        word_of_year: topWords[0],
        emoji_of_year: topEmojis[0] ?? null,
      },
      {
        eyebrow: 'Vocabulary',
        headline: `"${topWords[0].word}" ruled the chat.`,
        body: [`Used ${topWords[0].count.toLocaleString()} times — led by ${topWords[0].top_user}.`],
      }
    );
  }

  if (loreTimeline.length > 0 || polls.length > 0) {
    push(
      'opening',
      'group_lore',
      'lore_timeline',
      'Group lore & polls',
      {
        timeline: loreTimeline,
        polls: polls.slice(0, 6),
        counts: { events: loreTimeline.length, polls: polls.length },
      },
      {
        eyebrow: 'History book',
        headline: 'Admin moves & polls.',
        body: [`${loreTimeline.length} group changes and ${polls.length} polls logged.`],
      }
    );
  }

  if (topEmojis.length >= 3) {
    const owned = topEmojis.slice(0, 6).map(({ emoji, count }) => {
      const mMap = globalEmojiMember.get(emoji)!;
      let owner = roster[0].id;
      let best = 0;
      for (const [uid, c] of mMap.entries()) {
        if (c > best) {
          best = c;
          owner = uid;
        }
      }
      return {
        emoji,
        member: owner,
        count: best,
        share_pct: Number(((best / Math.max(1, count)) * 100).toFixed(0)),
      };
    });
    push(
      'opening',
      'emoji_census',
      'emoji_census',
      'The emoji census',
      {
        group_top: topEmojis.map((e) => ({
          ...e,
          pct: Number(((e.count / Math.max(1, totalEmojiCount)) * 100).toFixed(1)),
        })),
        total: totalEmojiCount,
        distinct: globalEmojiFreq.size,
        per_message: Number((totalEmojiCount / totalUserMsgs).toFixed(2)),
        owned,
      },
      {
        eyebrow: 'Reactions',
        headline: `${topEmojis[0].emoji} was the mood.`,
        body: [`${totalEmojiCount.toLocaleString()} total emojis sent across ${globalEmojiFreq.size} unique icons.`],
      }
    );
  }

  // Chat quirks
  const burstRanked = roster
    .map((r) => {
      const turns = Math.max(1, mTurns.get(r.id) ?? 1);
      const avgPerTurn = Number(((r.messages ?? 0) / turns).toFixed(2));
      return {
        id: r.id,
        name: r.name,
        max_burst: mMaxBurst.get(r.id) ?? 1,
        bursts: mBursts.get(r.id) ?? 0,
        avg_per_turn: avgPerTurn,
      };
    })
    .sort((a, b) => b.bursts - a.bursts || b.max_burst - a.max_burst);
  const topBurster = burstRanked[0];
  const longestStreaker = [...burstRanked].sort((a, b) => b.max_burst - a.max_burst)[0];
  const topAvgTexter = [...burstRanked]
    .filter((b) => (byId[b.id]?.messages ?? 0) >= 10)
    .sort((a, b) => b.avg_per_turn - a.avg_per_turn)[0] ?? topBurster;

  let bestMono: ParsedMessage | null = null;
  for (const m of mLongest.values()) {
    if (!bestMono || m.wordCount > bestMono.wordCount) bestMono = m;
  }
  const topQuestioner = roster.reduce((a, b) => ((mQuestions.get(b.id) ?? 0) > (mQuestions.get(a.id) ?? 0) ? b : a), roster[0]);
  const topMediaKing = roster.reduce((a, b) => ((mMedia.get(b.id) ?? 0) > (mMedia.get(a.id) ?? 0) ? b : a), roster[0]);
  const topCaps = roster.reduce((a, b) => ((mCaps.get(b.id) ?? 0) > (mCaps.get(a.id) ?? 0) ? b : a), roster[0]);
  const topEditor = roster
    .map((r) => ({ id: r.id, name: r.name, count: mEdited.get(r.id) ?? 0 }))
    .sort((a, b) => b.count - a.count)[0];

  // Build catchphrases: prefer real repeated adjacent 2-word phrases (>=3 uses) with no overlapping words, fill with top words
  const phraseEntries: Array<{ label: string; phrase: string; count: number; leader: string }> = [];
  const usedWords = new Set<string>();
  const sortedBigrams = Array.from(bigramFreq.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1]);
  for (const [phrase, count] of sortedBigrams) {
    if (phraseEntries.length >= 5) break;
    const parts = phrase.split(' ');
    if (parts.some((p) => p.length >= 3 && !STOPWORDS.has(p) && usedWords.has(p))) continue;
    for (const p of parts) {
      if (p.length >= 3 && !STOPWORDS.has(p)) usedWords.add(p);
    }
    const bm = bigramMember.get(phrase);
    let topId = roster[0].id;
    let topC = 0;
    if (bm) {
      for (const [uid, c] of bm.entries()) {
        if (c > topC) {
          topC = c;
          topId = uid;
        }
      }
    }
    phraseEntries.push({ label: `"${phrase}"`, phrase, count, leader: byId[topId]?.name ?? topId });
  }

  const catchphrasesList = [...phraseEntries];
  const usedLabels = new Set(catchphrasesList.map((c) => c.phrase.toLowerCase()));
  for (const w of topWords) {
    if (catchphrasesList.length >= 5) break;
    if (usedLabels.has(w.word.toLowerCase()) || usedWords.has(w.word.toLowerCase())) continue;
    usedLabels.add(w.word.toLowerCase());
    usedWords.add(w.word.toLowerCase());
    catchphrasesList.push({
      label: `"${w.word}"`,
      phrase: w.word,
      count: w.count,
      leader: w.top_user,
    });
  }

  // Build real ratio battles (only include non-zero segments with crisp labels)
  const ratioBattles: Array<{
    label: string;
    a_label: string;
    a: number;
    b_label: string;
    b: number;
    c_label?: string;
    c?: number;
  }> = [];
  const laughSegs = [
    { lbl: 'lmao', n: ratioLmao },
    { lbl: 'lol', n: ratioLol },
    { lbl: 'haha', n: ratioHaha },
  ]
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n);
  if (laughSegs.length >= 2 && laughSegs.reduce((s, x) => s + x.n, 0) >= 4) {
    ratioBattles.push({
      label: 'How the chat laughs',
      a_label: laughSegs[0].lbl,
      a: laughSegs[0].n,
      b_label: laughSegs[1].lbl,
      b: laughSegs[1].n,
      ...(laughSegs[2] ? { c_label: laughSegs[2].lbl, c: laughSegs[2].n } : {}),
    });
  }
  if (ratioYes > 0 && ratioNo > 0 && ratioYes + ratioNo >= 4) {
    ratioBattles.push({
      label: 'Agree vs. Pushback',
      a_label: 'yes',
      a: ratioYes,
      b_label: 'no',
      b: ratioNo,
    });
  }
  const broSegs = [
    { lbl: 'bro', n: ratioBro },
    { lbl: 'bruh', n: ratioBruh },
    { lbl: 'dude', n: ratioDude },
  ]
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n);
  if (broSegs.length >= 2 && broSegs.reduce((s, x) => s + x.n, 0) >= 4) {
    ratioBattles.push({
      label: 'Address of choice',
      a_label: broSegs[0].lbl,
      a: broSegs[0].n,
      b_label: broSegs[1].lbl,
      b: broSegs[1].n,
      ...(broSegs[2] ? { c_label: broSegs[2].lbl, c: broSegs[2].n } : {}),
    });
  }

  push(
    'opening',
    'chat_quirks',
    'chat_quirks',
    'How the group actually types',
    {
      double_texter: {
        ...topAvgTexter,
        longest_streak: longestStreaker.max_burst,
        longest_streak_name: longestStreaker.name,
      },
      monologue: bestMono
        ? {
            id: idMap.get(bestMono.sender)!,
            name: byId[idMap.get(bestMono.sender)!].name,
            words: bestMono.wordCount,
            quote: toQuote(bestMono, idMap),
          }
        : null,
      micro_stats: {
        question_only: questionOnlyCount,
        edited_total: totalEdited,
        top_editor: topEditor && topEditor.count > 0 ? topEditor.name : undefined,
        top_editor_count: topEditor && topEditor.count > 0 ? topEditor.count : 0,
        questions: { id: topQuestioner.id, name: topQuestioner.name, count: mQuestions.get(topQuestioner.id) ?? 0 },
        media: { id: topMediaKing.id, name: topMediaKing.name, count: mMedia.get(topMediaKing.id) ?? 0 },
        caps: { id: topCaps.id, name: topCaps.name, count: mCaps.get(topCaps.id) ?? 0 },
      },
      ratios: ratioBattles,
      catchphrases: catchphrasesList,
    },
    {
      eyebrow: 'Texting habits',
      headline: 'How everyone actually types.',
      body: [`${longestStreaker.name} hit a ${longestStreaker.max_burst}-message streak without waiting for a reply.`],
    }
  );

  /* ==================== ACT 2: RECEIPTS ==================== */
  const dedupeQuotes = (arr: Array<{ score: number; msg: ParsedMessage }>, limit = 8): Quote[] => {
    const sorted = [...arr].sort((a, b) => b.score - a.score);
    const out: Quote[] = [];
    const seen = new Set<number>();
    for (const item of sorted) {
      if (seen.has(item.msg.id)) continue;
      seen.add(item.msg.id);
      out.push(toQuote(item.msg, idMap));
      if (out.length >= limit) break;
    }
    return out;
  };

  const spicyReceipts = dedupeQuotes(spicyCands, 8);
  if (spicyReceipts.length > 0) {
    push(
      'receipts',
      'meanest_message',
      'receipt_gallery',
      'The spiciest receipts',
      { receipts: spicyReceipts, total: spicyCands.length },
      {
        eyebrow: 'Hall of receipts',
        headline: 'Zero chill detected.',
        body: [`The sharpest moments pulled straight from ${groupName}.`],
      }
    );
  }

  const topClaps = [...clapbackCands].sort((a, b) => b.score - a.score).slice(0, 6);
  if (topClaps.length > 0) {
    push(
      'receipts',
      'roast_of_year',
      'clapback_pairs',
      'Clapback of the year',
      {
        pairs: topClaps.map((c) => ({
          insult: toQuote(c.insult, idMap),
          clapback: toQuote(c.clapback, idMap),
          target: idMap.get(c.insult.sender),
          laugh_count: c.laughs,
          window_min: c.winMin,
        })),
      },
      {
        eyebrow: 'Instant karma',
        headline: `${byId[idMap.get(topClaps[0].insult.sender)!].name} got cooked.`,
        body: ['The clapback landed immediately.'],
      }
    );
  }

  const topIgnored = [...ignoredCands]
    .sort((a, b) => b.waitMin - a.waitMin)
    .filter((x, idx2, arr) => arr.findIndex((y) => Math.abs(y.msg.ms - x.msg.ms) < 3600_000) === idx2)
    .slice(0, 6);
  if (topIgnored.length > 0) {
    push(
      'receipts',
      'most_ignored',
      'waiting_timer',
      'Left on read',
      {
        items: topIgnored.map((x) => ({
          quote: toQuote(x.msg, idMap),
          wait_minutes: x.waitMin,
          responder: x.responder,
        })),
        total: ignoredCands.length,
      },
      {
        eyebrow: 'Crickets',
        headline: 'Left on read.',
        body: [`Longest silence after a text: ${Math.round(topIgnored[0].waitMin / 60)} hours.`],
      }
    );
  }

  const topDogpiles = [...dogpileCands].sort((a, b) => b.score - a.score).slice(0, 6);
  if (topDogpiles.length > 0) {
    push(
      'receipts',
      'biggest_l',
      'dogpile',
      'Funniest pile-ons',
      {
        items: topDogpiles.map((d) => ({
          quote: toQuote(d.msg, idMap),
          laughs: d.laughs,
          replies: d.replies,
          window_min: 3,
        })),
        total: dogpileCands.length,
      },
      {
        eyebrow: 'Group reaction',
        headline: 'The whole chat lost it.',
        body: ['Messages that triggered instant multi-person laugh bursts.'],
      }
    );
  }

  const topTakes = dedupeQuotes(hotTakeCands, 6);
  if (topTakes.length > 0) {
    push(
      'receipts',
      'hottest_take',
      'hot_takes',
      'Hottest takes',
      { takes: topTakes, hottest: topTakes[0] },
      {
        eyebrow: 'Bold opinions',
        headline: 'Hottest takes of the year.',
        body: ['Unfiltered opinions nobody asked for.'],
      }
    );
  }

  const topCursed = dedupeQuotes(cursedCands, 6);
  if (topCursed.length > 0) {
    push(
      'receipts',
      'cursed_message',
      'receipt_gallery',
      'Out of context',
      { receipts: topCursed, total: cursedCands.length },
      {
        eyebrow: 'No context',
        headline: 'Unhinged & out of context.',
        body: ['Read these without explanation.'],
      }
    );
  }

  if (totalDeleted > 0) {
    const delByMember = roster
      .map((r) => ({ member: r.id, count: mDeleted.get(r.id) ?? 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);
    push(
      'receipts',
      'deleted_autopsy',
      'deleted_scene',
      'Deleted messages',
      {
        total: totalDeleted,
        share_pct: Number(((totalDeleted / totalUserMsgs) * 100).toFixed(2)),
        by_member: delByMember,
        top_deleter: delByMember[0]?.member ?? roster[0].id,
        edited_total: totalEdited,
        regrets: [],
      },
      {
        eyebrow: 'Evidence erased',
        headline: `${totalDeleted.toLocaleString()} deleted texts.`,
        body: [
          delByMember[0]
            ? `${byId[delByMember[0].member].name} led the cover-up with ${delByMember[0].count} deletions.`
            : 'Some messages never survived.',
        ],
      }
    );
  }

  const top3am = dedupeQuotes(nightCands, 8);
  if (top3am.length > 0) {
    push(
      'receipts',
      'things_at_3am',
      'night_list',
      'Things said at 3 a.m.',
      {
        clock: '03:00',
        items: top3am.map((q) => ({ quote: q, hour: Number(q.ts.slice(11, 13)) || 3 })),
      },
      {
        eyebrow: 'After hours',
        headline: 'Nothing good happens at 3 a.m.',
        body: ['Real messages sent while everyone else was asleep.'],
      }
    );
  }

  const hypePairs = Array.from(pairHype.entries())
    .map(([k, count]) => {
      const [from, to] = k.split('->');
      return { from, to, count };
    })
    .sort((a, b) => b.count - a.count);
  const topHypeQuotes = dedupeQuotes(hypeCands, 6);
  if (hypePairs.length > 0 || topHypeQuotes.length > 0) {
    push(
      'receipts',
      'simp_report',
      'simp_report',
      'The hype squad',
      {
        top_giver: hypePairs[0] ? { from: hypePairs[0].from, to: hypePairs[0].to, hype: hypePairs[0].count } : null,
        pairs: hypePairs.slice(0, 5),
        examples: topHypeQuotes,
      },
      {
        eyebrow: 'Biggest cheerleaders',
        headline: 'Who hyped everyone up.',
        body: ['Every group chat needs a dedicated hype squad.'],
      }
    );
  }

  /* ==================== ACT 3: CLEANSER ==================== */
  const topWholesome = dedupeQuotes(wholesomeCands, 8);
  if (topWholesome.length > 0) {
    push(
      'cleanser',
      'wholesome_reel',
      'wholesome_reel',
      'Palate cleanser',
      { items: topWholesome },
      {
        eyebrow: 'Take a breath',
        headline: 'The sweetest moments.',
        body: ['Proof you actually like each other.'],
      }
    );
  }

  /* ==================== ACT 4: RELATIONSHIPS ==================== */
  if (roster.length >= 2) {
    const twinByMember: Record<string, any> = {};
    const frenemyByMember: Record<string, any> = {};
    const ghostByMember: Record<string, any> = {};
    const laughByMember: Record<string, any> = {};
    const nightByMember: Record<string, any> = {};

    for (const r of roster) {
      const tw = twinOf.get(r.id)!;
      twinByMember[r.id] = {
        twin: tw.twin,
        similarity_pct: tw.score,
        runner_ups: tw.runners,
        evidence: {},
        copy: {
          headline: `${byId[tw.twin].name} is your chat twin.`,
          body: [`${tw.score}% reply affinity inside ${groupName}.`],
        },
        fallback: false,
      };

      // Frenemy
      const replyTargets = roster
        .filter((o) => o.id !== r.id)
        .map((o) => ({ id: o.id, count: pairReplies.get(`${r.id}->${o.id}`) ?? 0 }))
        .sort((a, b) => b.count - a.count);
      const roastTargets = roster
        .filter((o) => o.id !== r.id)
        .map((o) => ({ id: o.id, threads: (pairRoasts.get(`${r.id}->${o.id}`) ?? 0) + (pairRoasts.get(`${o.id}->${r.id}`) ?? 0) }))
        .sort((a, b) => b.threads - a.threads);
      const repTop = replyTargets[0] ?? { id: tw.twin, count: 1 };
      const argTop = roastTargets[0]?.threads ? roastTargets[0] : { id: repTop.id, threads: 0 };
      frenemyByMember[r.id] = {
        you_reply_most: repTop,
        you_argue_most: argTop,
        same: repTop.id === argTop.id,
        copy: {
          headline: repTop.id === argTop.id ? `Always ${byId[repTop.id].name}.` : `${byId[repTop.id].name} vs. ${byId[argTop.id].name}.`,
          body: ['Who you reply to the most vs. who you clash with.'],
        },
        fallback: false,
      };

      // Ghost timer (median response times)
      const youTakePairs = roster
        .filter((o) => o.id !== r.id && (pairResponseSecs.get(`${r.id}->${o.id}`)?.length ?? 0) >= 2)
        .map((o) => {
          const arr = pairResponseSecs.get(`${r.id}->${o.id}`)!;
          return { id: o.id, median_min: Number((median(arr) / 60).toFixed(1)), n: arr.length };
        })
        .sort((a, b) => b.median_min - a.median_min);
      const theyTakePairs = roster
        .filter((o) => o.id !== r.id && (pairResponseSecs.get(`${o.id}->${r.id}`)?.length ?? 0) >= 2)
        .map((o) => {
          const arr = pairResponseSecs.get(`${o.id}->${r.id}`)!;
          return { id: o.id, median_min: Number((median(arr) / 60).toFixed(1)), n: arr.length };
        })
        .sort((a, b) => b.median_min - a.median_min);

      ghostByMember[r.id] = {
        you_take: youTakePairs[0] ?? { id: tw.twin, median_min: 1.5, n: 1 },
        they_take: theyTakePairs[0] ?? { id: tw.twin, median_min: 1.5, n: 1 },
        copy: { headline: 'Reply speed receipts.', body: ['Median wait times between you and the chat.'] },
        fallback: false,
      };

      // Laugh meter
      const laughAt = roster
        .filter((o) => o.id !== r.id)
        .map((o) => ({ id: o.id, count: pairLaughs.get(`${r.id}->${o.id}`) ?? 0 }))
        .sort((a, b) => b.count - a.count);
      const laughsAtYou = roster
        .filter((o) => o.id !== r.id)
        .map((o) => ({ id: o.id, count: pairLaughs.get(`${o.id}->${r.id}`) ?? 0 }))
        .sort((a, b) => b.count - a.count);
      laughByMember[r.id] = {
        you_laugh_at: laughAt[0] ?? { id: tw.twin, count: 0 },
        laughs_at_you: laughsAtYou[0] ?? { id: tw.twin, count: 0 },
        meter: laughAt.filter((x) => x.count > 0).slice(0, 4),
        copy: {
          headline: laughAt[0]?.count ? `${byId[laughAt[0].id].name} gets you every time.` : 'Certified comedy.',
          body: ['Who makes you laugh most in the thread.'],
        },
        fallback: false,
      };

      // 3 AM partner
      const nightPeers = roster
        .filter((o) => o.id !== r.id)
        .map((o) => {
          const nk = r.id < o.id ? `${r.id}|${o.id}` : `${o.id}|${r.id}`;
          return { id: o.id, count: pairNight.get(nk) ?? 0 };
        })
        .sort((a, b) => b.count - a.count);
      nightByMember[r.id] = {
        partner: nightPeers[0]?.count ? nightPeers[0].id : tw.twin,
        count: nightPeers[0]?.count ?? 0,
        sample_time: '02:47',
        top: nightPeers.filter((x) => x.count > 0).slice(0, 4),
        copy: { headline: 'Your late-night partner.', body: ['Who is still awake with you past midnight.'] },
        fallback: false,
      };
    }

    push('relationships', 'chat_twin', 'twin_merge', 'Your chat twin', { by_member: twinByMember }, {
      eyebrow: 'Mirror match',
      headline: 'Your chat twin.',
    });
    push('relationships', 'frenemy', 'tale_of_tape', 'Reply mate vs. rival', { by_member: frenemyByMember }, {
      eyebrow: 'Tale of the tape',
      headline: 'Favorite reply vs. sparring partner.',
    });
    push('relationships', 'ghosted', 'ghost_timer', 'The reply timer', { by_member: ghostByMember }, {
      eyebrow: 'Response speed',
      headline: 'Who keeps who waiting.',
    });
    push('relationships', 'makes_you_laugh', 'laugh_meter', 'Who makes you laugh', { by_member: laughByMember }, {
      eyebrow: 'Comedy receipts',
      headline: 'Who breaks you every time.',
    });
    push('relationships', 'three_am_partner', 'night_chat', 'Your 3 a.m. partner', { by_member: nightByMember }, {
      eyebrow: 'After midnight',
      headline: 'Your late-night co-pilot.',
    });

    // Ship of the year & Speed demons
    const speedRank = roster
      .map((r) => {
        const secs = memberRespSecs.get(r.id) ?? [];
        const med = Math.round(median(secs));
        const fastCount = secs.filter((s) => s <= 60).length;
        const instantPct = secs.length ? Math.round((fastCount / secs.length) * 100) : 0;
        return {
          id: r.id,
          name: r.name,
          median_sec: med,
          instant_pct: instantPct,
          samples: secs.length,
        };
      })
      .filter((x) => x.samples > 0)
      .sort((a, b) => b.instant_pct - a.instant_pct || a.median_sec - b.median_sec);
    if (topPairs.length > 0 && speedRank.length >= 2) {
      push(
        'relationships',
        'ship_of_year',
        'ship_speed',
        'Top duos & speed demons',
        {
          ships: topPairs.slice(0, 4).map((p) => ({
            a: p.a,
            b: p.b,
            a_name: byId[p.a]?.name ?? p.a,
            b_name: byId[p.b]?.name ?? p.b,
            count: p.count,
            mutual_pct: Math.round((Math.min(p.aToB, p.bToA) / Math.max(1, Math.max(p.aToB, p.bToA))) * 100),
          })),
          speed_demons: speedRank.slice(0, 4),
          slowest: [...speedRank].reverse().slice(0, 3),
        },
        {
          eyebrow: 'Chemistry & reflexes',
          headline: 'Fastest thumbs in the chat.',
          body: [`${speedRank[0].name} replies under 60s ${speedRank[0].instant_pct}% of the time (median ${speedRank[0].median_sec}s).`],
        }
      );
    }
  }

  /* ==================== ACT 5: PERSONAL ==================== */
  push('personal', 'transition', 'transition', 'Your turn', {}, {
    eyebrow: 'Act 05 · Personal',
    headline: 'Now it’s about you.',
    body: ['Everything that follows is built from your own messages.'],
  });

  const statsByM: Record<string, any> = {};
  const archByM: Record<string, any> = {};
  const sigByM: Record<string, any> = {};
  const bestByM: Record<string, any> = {};
  const roastByM: Record<string, any> = {};
  const cardByM: Record<string, any> = {};

  const maxMsgs = Math.max(1, roster[0].messages ?? 1);
  const maxAvgWords = Math.max(1, ...roster.map((r) => (r.words ?? 0) / Math.max(1, r.messages ?? 1)));

  for (const r of roster) {
    const cnt = r.messages ?? 0;
    const words = r.words ?? 0;
    const avgW = words / Math.max(1, cnt);
    const nightPct = ((mNight.get(r.id) ?? 0) / Math.max(1, cnt)) * 100;
    const hypeCount = mHypeGiven.get(r.id) ?? 0;
    const medSec = median(memberRespSecs.get(r.id) ?? []);
    const burstCnt = mBursts.get(r.id) ?? 0;

    // 6-axis radar (0..100)
    const volScore = Math.min(100, Math.max(18, Math.round((cnt / maxMsgs) * 100)));
    const nightScore = Math.min(100, Math.max(15, Math.round(nightPct * 3.5)));
    const depthScore = Math.min(100, Math.max(20, Math.round((avgW / maxAvgWords) * 100)));
    const speedScore = medSec > 0 ? Math.min(100, Math.max(20, Math.round(100 - Math.min(80, medSec / 4)))) : 55;
    const hypeScore = Math.min(100, Math.max(22, Math.round(25 + Math.min(75, hypeCount * 4))));
    const chaosScore = Math.min(100, Math.max(20, Math.round(25 + Math.min(75, burstCnt * 3 + (mCaps.get(r.id) ?? 0) * 2))));

    // Assign personality archetype
    let title = 'The Main Character';
    let traits = ['Always in the mix', 'Reads every receipt'];
    if (r.rank === 1) {
      title = 'The Group Backbone';
      traits = ['Carries the conversation', 'Never misses a plot'];
    } else if (nightPct >= 18) {
      title = 'The 3 A.M. Philosopher';
      traits = ['Nocturnal energy', 'Allergic to sleeping early'];
    } else if (avgW >= 10) {
      title = 'The Essayist';
      traits = ['Writes full paragraphs', 'Brings detailed lore'];
    } else if ((mMedia.get(r.id) ?? 0) / Math.max(1, cnt) >= 0.3) {
      title = 'The Meme Dealer';
      traits = ['Speaks fluent reactions', 'Screenshots always loaded'];
    } else if (burstCnt >= 10) {
      title = 'The Rapid-Fire Texter';
      traits = ['Never sends one message', 'Turns 1 thought into 6 bubbles'];
    } else if (hypeScore >= 70) {
      title = 'The Hype Captain';
      traits = ['Always cheering', 'Keeps the vibes alive'];
    } else if ((r.share_pct ?? 0) < 3) {
      title = 'The Silent Observer';
      traits = ['Reads everything', 'Drops rare bangers'];
    }

    const bestRoast =
      nightPct >= 18
        ? `${nightPct.toFixed(1)}% of your messages landed after midnight — your sleep schedule is purely theoretical.`
        : (mMaxBurst.get(r.id) ?? 1) >= 6
          ? `You once sent ${mMaxBurst.get(r.id)} messages back-to-back without letting anyone breathe. Ever heard of a paragraph?`
          : (mDeleted.get(r.id) ?? 0) >= 8
            ? `${mDeleted.get(r.id)} deleted messages — we all saw the notification before you hit delete.`
            : avgW >= 11
              ? `Averaging ${avgW.toFixed(1)} words per message — every time you type, the chat gets a podcast script.`
              : `Peak activity at ${fmtHourShort(r.peak_hour ?? 20)} — you treat ${groupName} like a scheduled shift.`;

    statsByM[r.id] = {
      messages: cnt,
      words,
      share_pct: r.share_pct,
      rank: r.rank,
      of: roster.length,
      active_days: r.active_days,
      peak_hour: r.peak_hour,
      favorite_emoji: r.signature_emoji,
      fun_fact: `Averaged ${avgW.toFixed(1)} words per text across ${r.active_days} active days.`,
    };

    archByM[r.id] = {
      radar: {
        Volume: volScore,
        Night: nightScore,
        Speed: speedScore,
        Depth: depthScore,
        Chaos: chaosScore,
        Vibes: hypeScore,
      },
      traits,
      title,
      title_approved: true,
      copy: { headline: title, body: traits },
      fallback: false,
    };

    const sw = r.signature_word ?? topWords[0]?.word ?? 'chat';
    const se = r.signature_emoji ?? topEmojis[0]?.emoji ?? '😂';
    sigByM[r.id] = {
      word: sw,
      word_count: mWordFreq.get(r.id)?.get(sw) ?? 0,
      emoji: se,
      emoji_count: mEmojiFreq.get(r.id)?.get(se) ?? 0,
      peak_hour: r.peak_hour,
      longest_message_words: mLongest.get(r.id)?.wordCount ?? Math.round(avgW * 2),
    };

    const myLong = mLongest.get(r.id) ?? msgs.find((m) => idMap.get(m.sender) === r.id && !m.isMedia && !m.isDeleted);
    bestByM[r.id] = {
      quote: myLong ? toQuote(myLong, idMap) : null,
      longest_monologue: myLong ? { ...toQuote(myLong, idMap), words: myLong.wordCount } : null,
      replies: [],
      reply_count: 0,
      copy: {
        eyebrow: 'Your spotlight',
        headline: myLong ? `${myLong.wordCount} words in one breath.` : 'Your highlight.',
        body: ['Your biggest monologue of the chat.'],
      },
      fallback: false,
    };

    roastByM[r.id] = {
      roast: bestRoast,
      copy: {
        eyebrow: 'Written with love',
        headline: 'Your personal line.',
        body: [bestRoast, 'Written with love. Mostly.'],
      },
      fallback: false,
    };

    cardByM[r.id] = {
      title,
      title_approved: true,
      messages: cnt,
      rank: r.rank,
      of: roster.length,
      share_pct: r.share_pct,
      twin: twinOf.get(r.id)?.twin ?? null,
      signature_word: r.signature_word,
      signature_emoji: r.signature_emoji,
      color: r.color,
    };
  }

  push('personal', 'your_numbers', 'stats_stack', 'Your numbers', { by_member: statsByM }, {
    eyebrow: 'Your stats',
    headline: 'Your year in numbers.',
  });
  push('personal', 'your_archetype', 'radar', 'Your chat archetype', { by_member: archByM }, {
    eyebrow: 'Personality radar',
    headline: 'Your archetype.',
  });
  push('personal', 'your_signatures', 'signature_card', 'Your signatures', { by_member: sigByM }, {
    eyebrow: 'Fingerprints',
    headline: 'Your signatures.',
  });
  push('personal', 'your_best_moment', 'spotlight', 'Your longest message', { by_member: bestByM }, {
    eyebrow: 'Monologue',
    headline: 'Your longest text.',
  });
  push('personal', 'your_roast', 'roast_card', 'Your roast', { by_member: roastByM }, {
    eyebrow: 'Written with love',
    headline: 'Your personal line.',
  });
  push('personal', 'your_card', 'share_card', 'Your card', { by_member: cardByM }, {
    eyebrow: 'Collectible',
    headline: 'Your Wrapped card.',
  });

  /* ==================== ACT 6: AFTERPARTY ==================== */
  report(88, 'Generating quizzes, polls & group poster…');

  // 1. Who Said It? (balanced shuffled choices across slots 0–3, varied authors!)
  if (roster.length >= 2) {
    const quizPool = msgs.filter(
      (m) =>
        !m.isMedia &&
        !m.isDeleted &&
        !m.hasLink &&
        !m.isPoll &&
        m.wordCount >= 6 &&
        m.wordCount <= 28 &&
        m.text.length >= 28 &&
        m.text.length <= 150
    );
    const pickedQuiz: ParsedMessage[] = [];
    const authorUse = new Map<string, number>();
    const stride = Math.max(1, Math.floor(quizPool.length / 40));
    for (let i = 0; i < quizPool.length && pickedQuiz.length < 8; i += stride) {
      const m = quizPool[i];
      const uid = idMap.get(m.sender)!;
      if ((authorUse.get(uid) ?? 0) >= 2 && roster.length >= 4) continue;
      authorUse.set(uid, (authorUse.get(uid) ?? 0) + 1);
      pickedQuiz.push(m);
    }

    if (pickedQuiz.length >= 3) {
      const rounds = pickedQuiz.map((m, rIdx) => {
        const ans = idMap.get(m.sender)!;
        const distractors = roster
          .filter((r) => r.id !== ans)
          .sort((a, b) => (hashStr(a.id + rIdx) % 97) - (hashStr(b.id + rIdx) % 97))
          .slice(0, Math.min(3, roster.length - 1))
          .map((r) => r.id);
        const choices = balancedShuffle([ans, ...distractors], ans, rIdx);
        return { id: m.id, quote: toQuote(m, idMap), choices, answer: ans };
      });
      push('afterparty', 'who_said_it', 'quiz', 'Who said it?', { rounds, min_rounds: 3 }, {
        eyebrow: 'Memory test',
        headline: 'Who said it?',
      });
    }
  }

  // 2. Predict the Stats (shuffled options!)
  if (roster.length >= 3) {
    const makeOpts = (ansId: string, salt: number) => {
      const d = roster
        .filter((r) => r.id !== ansId)
        .sort((a, b) => (hashStr(a.id + salt) % 89) - (hashStr(b.id + salt) % 89))
        .slice(0, Math.min(3, roster.length - 1))
        .map((r) => r.id);
      return balancedShuffle([ansId, ...d], ansId, salt);
    };

    const topEssay = roster.reduce(
      (a, b) => ((b.words ?? 0) / Math.max(1, b.messages ?? 1) > (a.words ?? 0) / Math.max(1, a.messages ?? 1) ? b : a),
      roster[0]
    );
    const predQs = [
      {
        prompt: `Who sent the most messages in ${groupName}?`,
        options: makeOpts(roster[0].id, 1),
        answer: roster[0].id,
        stat_label: `${roster[0].messages?.toLocaleString()} messages (${roster[0].share_pct}%)`,
        blind_spot: 'Every group has a main engine.',
      },
      {
        prompt: 'Who sends the highest share of messages after midnight?',
        options: makeOpts(nightOwls[0]?.id ?? roster[0].id, 2),
        answer: nightOwls[0]?.id ?? roster[0].id,
        stat_label: `${nightOwls[0]?.pct ?? 0}% between 12 AM – 5 AM`,
        blind_spot: 'Sleep is optional.',
      },
      {
        prompt: 'Who writes the longest messages on average?',
        options: makeOpts(topEssay.id, 3),
        answer: topEssay.id,
        stat_label: `${((topEssay.words ?? 0) / Math.max(1, topEssay.messages ?? 1)).toFixed(1)} words per text`,
        blind_spot: 'Full paragraphs only.',
      },
      {
        prompt: 'Who sent the most photos, videos & stickers?',
        options: makeOpts(topMediaKing.id, 0),
        answer: topMediaKing.id,
        stat_label: `${(mMedia.get(topMediaKing.id) ?? 0).toLocaleString()} media drops`,
        blind_spot: 'Gallery always ready.',
      },
      {
        prompt: 'Who asked the most questions?',
        options: makeOpts(topQuestioner.id, 1),
        answer: topQuestioner.id,
        stat_label: `${(mQuestions.get(topQuestioner.id) ?? 0).toLocaleString()} question marks`,
        blind_spot: 'Resident interviewer.',
      },
    ];
    push('afterparty', 'predict_stats', 'predict_stats', 'Predict the stats', { questions: predQs }, {
      eyebrow: 'Blind spot check',
      headline: 'How well do you know the chat?',
    });
  }

  // 3. Hot Takes Poll (data-backed reveal)
  if (roster.length >= 2) {
    const pollQs = [
      {
        id: 'peak-hour',
        question: `What is ${groupName}'s absolute peak hour of the day?`,
        kind: 'hour',
        options: balancedShuffle(
          [peakHour, (peakHour + 3) % 24, (peakHour + 9) % 24, (peakHour + 15) % 24],
          peakHour,
          1
        ),
        answer: peakHour,
        reveal: {
          value: hourlyCounts[peakHour],
          unit: `messages at ${fmtHourShort(peakHour)}`,
          ranking: hourlyCounts
            .map((value, h) => ({ id: String(h), value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 4),
        },
      },
      {
        id: 'loudest-day',
        question: 'Which day of the week is the loudest?',
        kind: 'text',
        options: balancedShuffle(
          [loudestDow.day, ...dowData.filter((d) => d.day !== loudestDow.day).slice(0, 3).map((d) => d.day)],
          loudestDow.day,
          2
        ),
        answer: loudestDow.day,
        reveal: {
          value: loudestDow.n,
          unit: `messages on ${loudestDow.day}`,
          ranking: [...dowData].sort((a, b) => b.n - a.n).slice(0, 4).map((d) => ({ id: d.day, value: d.n })),
        },
      },
      {
        id: 'burst-king',
        question: 'Who double-texts (4+ messages in a row) the most?',
        kind: 'member',
        options: balancedShuffle(
          [topBurster.id, ...roster.filter((r) => r.id !== topBurster.id).slice(0, Math.min(3, roster.length - 1)).map((r) => r.id)],
          topBurster.id,
          0
        ),
        answer: topBurster.id,
        reveal: {
          value: topBurster.bursts,
          unit: 'rapid-fire streaks',
          ranking: roster
            .map((r) => ({ id: r.id, value: mBursts.get(r.id) ?? 0 }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 4),
        },
      },
    ];
    push('afterparty', 'hot_takes_poll', 'poll', 'Group receipts poll', { questions: pollQs, mode: 'solo' }, {
      eyebrow: 'Guess then reveal',
      headline: 'Test your instincts.',
    });
  }

  // 4. Time Capsule / Next Year Resolutions
  push(
    'afterparty',
    'time_capsule',
    'time_capsule',
    `${displayYear + 1} New Year's Resolutions`,
    { target_year: displayYear + 1 },
    {
      eyebrow: 'Time capsule',
      headline: `Lock in your ${displayYear + 1} resolution.`,
      body: ['Saved locally in your browser — zero server tracking.'],
    }
  );

  // 5. Group Personality Poster
  const groupTitle =
    lateSharePct >= 16
      ? 'The Insomniac Syndicate'
      : msgsPerDay >= 200
        ? 'The Unstoppable Broadcast'
        : totalMedia / totalUserMsgs >= 0.25
          ? 'The Meme Museum'
          : 'The Tight-Knit Inner Circle';
  push(
    'afterparty',
    'group_personality',
    'group_card',
    'Group personality',
    {
      title: groupTitle,
      axes: {
        Volume: Math.min(100, Math.round(35 + Math.min(65, msgsPerDay / 4))),
        Nocturnal: Math.min(100, Math.round(20 + lateSharePct * 3)),
        Chaos: Math.min(100, Math.round(30 + Math.min(70, (spicyCands.length / Math.max(1, totalUserMsgs)) * 1200))),
        Warmth: Math.min(100, Math.round(35 + Math.min(65, (wholesomeCands.length / Math.max(1, totalUserMsgs)) * 1500))),
        Loyalty: Math.min(100, Math.round(45 + Math.min(55, (totalActiveDays / Math.max(1, spanDays)) * 60))),
      },
      horoscope: `${groupName} ran on ${msgsPerDay} messages a day, peaked at ${fmtHourShort(peakHour)}, and kept the thread alive for ${bestStreak} days straight.`,
      lucky_emoji: topEmojis[0]?.emoji ?? '🔥',
    },
    {
      eyebrow: 'Collective diagnosis',
      headline: groupTitle,
    }
  );

  // 6. Cast Credits
  push(
    'afterparty',
    'credits',
    'credits',
    'The cast',
    {
      cast: roster.map((r) => ({
        id: r.id,
        title: archByM[r.id]?.title ?? 'Chat Member',
        silly_line: `${archByM[r.id]?.title ?? 'Member'} · ${r.messages?.toLocaleString()} msgs`,
      })),
      thanks: [`${groupName}`, `${totalUserMsgs.toLocaleString()} messages`, '100% analyzed locally'],
    },
    {
      eyebrow: 'End credits',
      headline: `Starring ${groupName}.`,
    }
  );

  // 7. Closing Toast Card
  push(
    'afterparty',
    'post_credits',
    'post_credits',
    "That's a wrap",
    { year: displayYear, next_year: displayYear + 1 },
    {
      eyebrow: 'Finale',
      headline: "That's a wrap.",
    }
  );

  report(100, 'Ready to unwrap!');

  return {
    meta: {
      group_name: groupName,
      year: displayYear,
      year_label: options.yearFilter === 'all' ? 'All Time' : String(displayYear),
      window_start: msgs[0].dateKey,
      window_end: msgs[msgs.length - 1].dateKey,
      audience: 'group',
      generated_at: new Date().toISOString(),
      counts: {
        messages: totalUserMsgs,
        words: totalWords,
        days: totalActiveDays,
        members: roster.length,
        media: totalMedia,
      },
    },
    roster,
    chapters,
  };
}
