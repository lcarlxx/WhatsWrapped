import { parseWhatsAppText, type ParseResult } from './parser';
import { analyzeChat, type AnalyzeOptions } from './analyzer';
import type { Wrapped } from '../types';

export type WorkerRequest =
  | { type: 'parse'; text: string; filename: string }
  | { type: 'analyze'; options: Omit<AnalyzeOptions, 'onProgress'> };

export type WorkerResponse =
  | {
      type: 'parsed';
      summary: {
        groupName: string;
        totalMessages: number;
        years: number[];
        hasYouSender: boolean;
        dateOrder: 'mdy' | 'dmy';
        memberCount: number;
      };
    }
  | { type: 'progress'; pct: number; stage: string }
  | { type: 'done'; wrapped: Wrapped }
  | { type: 'error'; message: string };

let cachedParse: ParseResult | null = null;

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  try {
    const req = e.data;
    if (req.type === 'parse') {
      self.postMessage({ type: 'progress', pct: 25, stage: 'Reading WhatsApp timestamps…' } satisfies WorkerResponse);
      cachedParse = parseWhatsAppText(req.text, req.filename);
      const userSenders = new Set(cachedParse.messages.filter((m) => !m.isSystem && m.sender).map((m) => m.sender));
      self.postMessage({
        type: 'parsed',
        summary: {
          groupName: cachedParse.groupName,
          totalMessages: cachedParse.messages.filter((m) => !m.isSystem).length,
          years: cachedParse.years,
          hasYouSender: cachedParse.hasYouSender,
          dateOrder: cachedParse.dateOrder,
          memberCount: userSenders.size,
        },
      } satisfies WorkerResponse);
    } else if (req.type === 'analyze') {
      if (!cachedParse) throw new Error('No chat loaded yet.');
      const wrapped = analyzeChat(cachedParse.messages, {
        ...req.options,
        onProgress: (pct, stage) => {
          self.postMessage({ type: 'progress', pct, stage } satisfies WorkerResponse);
        },
      });
      self.postMessage({ type: 'done', wrapped } satisfies WorkerResponse);
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Failed to process this chat export.',
    } satisfies WorkerResponse);
  }
};
