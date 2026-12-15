import { unzipSync, strFromU8 } from 'fflate';

export interface ParsedMessage {
  id: number;
  ts: string; // ISO-like "YYYY-MM-DD HH:MM:SS"
  ms: number; // epoch ms
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dow: number; // 0=Mon..6=Sun
  hour: number; // 0..23
  minute: number; // 0..59
  dateKey: string; // "YYYY-MM-DD"
  monthKey: string; // "YYYY-MM"
  sender: string;
  text: string;
  isSystem: boolean;
  isMedia: boolean;
  isDeleted: boolean;
  isEdited: boolean;
  isPoll: boolean;
  hasLink: boolean;
  wordCount: number;
}

export interface ParseResult {
  groupName: string;
  messages: ParsedMessage[];
  years: number[];
  hasYouSender: boolean;
  dateOrder: 'mdy' | 'dmy';
  totalRawLines: number;
}

// Android: "11/24/25, 22:39 - Name: text" or "24/11/2025, 10:39 pm - Name: text"
const RE_ANDROID =
  /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap]\.?m\.?))?\s+[-–—]\s+(.*)$/i;

// iOS / Desktop: "[12/15/26, 2:12:54 PM] Name: text" or "[15/12/2026, 14:12:54] Name: text"
const RE_IOS =
  /^\[(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap]\.?m\.?))?\]\s+(.*)$/i;

const RE_MEDIA =
  /^(?:<media omitted>|media omitted|image omitted|video omitted|audio omitted|sticker omitted|gif omitted|document omitted|contact card omitted|<(?:image|video|audio|sticker|gif|document|contact card) omitted>|.+?\.(?:jpg|jpeg|png|webp|mp4|opus|pdf|gif)\s*\(file attached\))$/i;

const RE_DELETED =
  /^(?:this message was deleted\.?|you deleted this message\.?|this message was deleted by an admin\.?)$/i;

const RE_EDITED_TAG = /\s*<this message was edited>\s*$/i;
const RE_LINK = /https?:\/\/\S+/i;
const RE_ENCRYPTION = /messages and calls are end-to-end encrypted/i;

const SYSTEM_PATTERNS = [
  /changed this group['’]s icon/i,
  /changed the subject/i,
  /changed the group name/i,
  /changed the group description/i,
  /added\s+/i,
  /removed\s+/i,
  /left$/i,
  /joined using/i,
  /created group/i,
  /now an admin/i,
  /no longer an admin/i,
  /pinned a message/i,
  /turned on disappearing messages/i,
  /turned off disappearing messages/i,
  /security code changed/i,
  /\[call\]|\[system notification\]/i,
];

interface RawEntry {
  a: number;
  b: number;
  y: number;
  hh: number;
  mm: number;
  ss: number;
  ampm: string;
  rest: string;
}

function cleanLine(s: string): string {
  // Strip invisible bidi/BOM marks WhatsApp inserts on iOS/Android
  return s.replace(/^[\uFEFF\u200E\u200F\u202A-\u202E]+/, '').replace(/[\u202F\u00A0]/g, ' ');
}

function inferGroupName(filename: string): string {
  const base = filename
    .replace(/\.(txt|zip)$/i, '')
    .replace(/^WhatsApp Chat with\s+/i, '')
    .replace(/^WhatsApp Chat\s*[-–—]\s*/i, '')
    .replace(/\s*\(\d+\)$/, '')
    .trim();
  if (!base || /^_?chat$/i.test(base)) return 'Group Chat';
  return base.slice(0, 40);
}

function detectDateOrder(entries: RawEntry[]): 'mdy' | 'dmy' {
  let aOver12 = 0;
  let bOver12 = 0;
  for (let i = 0; i < entries.length; i++) {
    const { a, b } = entries[i];
    if (a > 12) aOver12++;
    if (b > 12) bOver12++;
  }
  if (aOver12 > bOver12) return 'dmy';
  if (bOver12 > aOver12) return 'mdy';

  // Tie-breaker: check chronological inversions
  let invMdy = 0;
  let invDmy = 0;
  let prevMdy = -1;
  let prevDmy = -1;
  const step = Math.max(1, Math.floor(entries.length / 400));
  for (let i = 0; i < entries.length; i += step) {
    const e = entries[i];
    const yr = e.y < 100 ? 2000 + e.y : e.y;
    const tMdy = Date.UTC(yr, e.a - 1, e.b);
    const tDmy = Date.UTC(yr, e.b - 1, e.a);
    if (prevMdy > 0 && tMdy < prevMdy - 86400000) invMdy++;
    if (prevDmy > 0 && tDmy < prevDmy - 86400000) invDmy++;
    prevMdy = tMdy;
    prevDmy = tDmy;
  }
  return invDmy < invMdy ? 'dmy' : 'mdy';
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export async function extractTextFromFile(file: File): Promise<{ text: string; groupName: string }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.zip')) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const files = unzipSync(buf);
    const txtNames = Object.keys(files).filter((k) => k.toLowerCase().endsWith('.txt') && !k.startsWith('__MACOSX'));
    if (!txtNames.length) {
      throw new Error('No .txt chat export found inside this .zip archive.');
    }
    txtNames.sort((a, b) => {
      const aChat = /chat/i.test(a) ? 0 : 1;
      const bChat = /chat/i.test(b) ? 0 : 1;
      return aChat - bChat || a.length - b.length;
    });
    const picked = txtNames[0];
    const text = strFromU8(files[picked]);
    const guessedFromZip = inferGroupName(file.name);
    const guessedFromTxt = inferGroupName(picked.split('/').pop() ?? picked);
    const groupName = guessedFromZip !== 'Group Chat' ? guessedFromZip : guessedFromTxt;
    return { text, groupName };
  }
  const text = await file.text();
  return { text, groupName: inferGroupName(file.name) };
}

export function parseWhatsAppText(rawText: string, filename = 'Group Chat.txt'): ParseResult {
  const lines = rawText.split(/\r?\n/);
  const rawEntries: RawEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = cleanLine(lines[i]);
    if (!line) continue;

    const m = RE_ANDROID.exec(line) || RE_IOS.exec(line);
    if (m) {
      rawEntries.push({
        a: Number(m[1]),
        b: Number(m[2]),
        y: Number(m[3]),
        hh: Number(m[4]),
        mm: Number(m[5]),
        ss: m[6] ? Number(m[6]) : 0,
        ampm: (m[7] ?? '').replace(/\./g, '').toUpperCase(),
        rest: m[8] ?? '',
      });
    } else if (rawEntries.length > 0) {
      rawEntries[rawEntries.length - 1].rest += `\n${line}`;
    }
  }

  if (rawEntries.length === 0) {
    throw new Error(
      'Could not recognize WhatsApp timestamps in this file. Make sure you exported the chat from WhatsApp ("Export chat -> Without media").'
    );
  }

  const dateOrder = detectDateOrder(rawEntries);
  const messages: ParsedMessage[] = [];
  const yearSet = new Set<number>();
  let hasYouSender = false;
  let seq = 1;

  for (let i = 0; i < rawEntries.length; i++) {
    const e = rawEntries[i];
    const year = e.y < 100 ? 2000 + e.y : e.y;
    const month = dateOrder === 'mdy' ? e.a : e.b;
    const day = dateOrder === 'mdy' ? e.b : e.a;
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;

    let hour = e.hh;
    if (e.ampm === 'PM' && hour < 12) hour += 12;
    else if (e.ampm === 'AM' && hour === 12) hour = 0;
    if (hour > 23) hour = 0;

    const dObj = new Date(year, month - 1, day, hour, e.mm, e.ss);
    const ms = dObj.getTime();
    if (!Number.isFinite(ms)) continue;

    const jsDow = dObj.getDay(); // 0=Sun..6=Sat
    const dow = (jsDow + 6) % 7; // 0=Mon..6=Sun

    const dateKey = `${year}-${pad2(month)}-${pad2(day)}`;
    const monthKey = `${year}-${pad2(month)}`;
    const ts = `${dateKey} ${pad2(hour)}:${pad2(e.mm)}:${pad2(e.ss)}`;

    const restClean = cleanLine(e.rest).trim();
    if (!restClean || RE_ENCRYPTION.test(restClean)) continue;

    // Separate sender from body
    let sender = '';
    let text = restClean;
    let isSystem = false;

    const colonIdx = restClean.indexOf(': ');
    if (colonIdx > 0 && colonIdx <= 60 && !restClean.startsWith('- ')) {
      const candSender = restClean.slice(0, colonIdx).trim();
      const candBody = restClean.slice(colonIdx + 2);
      if (candSender && !candSender.includes('\n')) {
        sender = candSender;
        text = candBody;
      } else {
        isSystem = true;
      }
    } else {
      isSystem = true;
      if (restClean.startsWith('- ')) text = restClean.slice(2).trim();
    }

    if (!isSystem && sender.toLowerCase() === 'meta ai') {
      continue;
    }
    if (!isSystem && SYSTEM_PATTERNS.some((p) => p.test(restClean)) && colonIdx < 0) {
      isSystem = true;
    }

    if (!isSystem && sender === 'You') {
      hasYouSender = true;
    }

    const isEdited = RE_EDITED_TAG.test(text);
    if (isEdited) text = text.replace(RE_EDITED_TAG, '').trim();

    const trimmed = text.trim();
    const isMedia = !isSystem && RE_MEDIA.test(trimmed);
    const isDeleted = !isSystem && RE_DELETED.test(trimmed);
    const isPoll = !isSystem && /^POLL:\s*/i.test(trimmed);
    const hasLink = !isSystem && !isMedia && RE_LINK.test(trimmed);

    const words =
      isSystem || isMedia || isDeleted
        ? 0
        : trimmed
            .replace(RE_LINK, '')
            .split(/\s+/)
            .filter(Boolean).length;

    yearSet.add(year);
    messages.push({
      id: seq++,
      ts,
      ms,
      year,
      month,
      day,
      dow,
      hour,
      minute: e.mm,
      dateKey,
      monthKey,
      sender,
      text: trimmed,
      isSystem,
      isMedia,
      isDeleted,
      isEdited,
      isPoll,
      hasLink,
      wordCount: words,
    });
  }

  return {
    groupName: inferGroupName(filename),
    messages,
    years: Array.from(yearSet).sort((a, b) => b - a),
    hasYouSender,
    dateOrder,
    totalRawLines: lines.length,
  };
}
