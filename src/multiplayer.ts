/**
 * Shared Multiplayer Persistence Layer for Interactive Wrapped Slides:
 *   - Who Said It? scoreboard (`quiz`)
 *   - Predict the Stats scoreboard (`predict`)
 *   - Hot Takes Poll tallies (`poll`)
 *   - Time Capsule communal note wall (`capsule`)
 *
 * Supports an optional shared backend when configured via Vite env vars:
 *   - `VITE_KV_URL` (JSON GET/POST endpoint) OR
 *   - `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (table: `wrapped_state`)
 *
 * When running as a static site with no external KV configured, persists cleanly
 * across members in `localStorage` AND supports one-tap `#sync=` hash export /
 * import so friends dropping links back into the group chat merge scores, votes,
 * and time-capsule notes across devices.
 */

export interface ScoreEntry {
  memberId: string;
  name: string;
  score: number;
  total: number;
  ts: number;
}

export interface CapsuleNoteEntry {
  memberId: string;
  name: string;
  note: string;
  ts: number;
}

export interface SharedState {
  quizScores: Record<string, ScoreEntry>;
  predictScores: Record<string, ScoreEntry>;
  pollVotes: Record<string, Record<string, number>>; // questionId -> optionKey -> count
  capsuleNotes: CapsuleNoteEntry[];
}

const STORAGE_KEY = 'whatswrapped-shared-v1';
const KV_URL = (import.meta.env.VITE_KV_URL as string | undefined)?.trim() ?? '';
const SUPA_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPA_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const hasRemoteStore = Boolean(KV_URL || (SUPA_URL && SUPA_KEY));

const EMPTY_STATE: SharedState = {
  quizScores: {},
  predictScores: {},
  pollVotes: {},
  capsuleNotes: [],
};

function mergeStates(base: SharedState, incoming: Partial<SharedState>): SharedState {
  const quizScores = { ...base.quizScores };
  for (const [k, v] of Object.entries(incoming.quizScores ?? {})) {
    if (!quizScores[k] || v.score > quizScores[k].score || v.ts > quizScores[k].ts) {
      quizScores[k] = v;
    }
  }
  const predictScores = { ...base.predictScores };
  for (const [k, v] of Object.entries(incoming.predictScores ?? {})) {
    if (!predictScores[k] || v.score > predictScores[k].score || v.ts > predictScores[k].ts) {
      predictScores[k] = v;
    }
  }
  const pollVotes: Record<string, Record<string, number>> = { ...base.pollVotes };
  for (const [qid, map] of Object.entries(incoming.pollVotes ?? {})) {
    pollVotes[qid] = { ...(pollVotes[qid] ?? {}) };
    for (const [opt, cnt] of Object.entries(map ?? {})) {
      pollVotes[qid][opt] = Math.max(pollVotes[qid][opt] ?? 0, Number(cnt) || 0);
    }
  }
  const seen = new Set<string>();
  const mergedNotes: CapsuleNoteEntry[] = [];
  for (const n of [...(base.capsuleNotes ?? []), ...(incoming.capsuleNotes ?? [])]) {
    if (!n?.note?.trim()) continue;
    const key = `${n.memberId}::${n.note.trim().slice(0, 60)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    mergedNotes.push(n);
  }
  mergedNotes.sort((a, b) => b.ts - a.ts);
  return { quizScores, predictScores, pollVotes, capsuleNotes: mergedNotes.slice(0, 30) };
}

export function loadSharedState(): SharedState {
  let state: SharedState = {
    quizScores: {},
    predictScores: {},
    pollVotes: {},
    capsuleNotes: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SharedState>;
      state = mergeStates(state, parsed);
    }
  } catch {
    /* ignore storage failures */
  }
  // Merge any sync fragment passed via URL hash (`#sync=<base64>`)
  try {
    if (typeof window !== 'undefined' && window.location.hash.includes('sync=')) {
      const m = window.location.hash.match(/sync=([A-Za-z0-9_-]+)/);
      if (m) {
        const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(decodeURIComponent(escape(atob(b64)))) as Partial<SharedState>;
        state = mergeStates(state, decoded);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    }
  } catch {
    /* ignore malformed sync fragment */
  }
  return state;
}

function persistLocal(state: SharedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private browsing */
  }
}

async function pushRemote(state: SharedState): Promise<void> {
  if (!hasRemoteStore) return;
  try {
    if (KV_URL) {
      await fetch(KV_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      });
    } else if (SUPA_URL && SUPA_KEY) {
      await fetch(`${SUPA_URL}/rest/v1/wrapped_state`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPA_KEY,
          Authorization: `Bearer ${SUPA_KEY}`,
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({ id: 'whatswrapped-local', payload: state }),
      });
    }
  } catch {
    /* keep local state gracefully */
  }
}

export async function syncRemoteState(): Promise<SharedState> {
  const local = loadSharedState();
  if (!hasRemoteStore) return local;
  try {
    let remote: Partial<SharedState> | null = null;
    if (KV_URL) {
      const res = await fetch(KV_URL, { cache: 'no-cache' });
      if (res.ok) remote = (await res.json()) as Partial<SharedState>;
    } else if (SUPA_URL && SUPA_KEY) {
      const res = await fetch(`${SUPA_URL}/rest/v1/wrapped_state?id=eq.whatswrapped-local&select=payload`, {
        headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ payload?: Partial<SharedState> }>;
        remote = rows[0]?.payload ?? null;
      }
    }
    if (remote) {
      const merged = mergeStates(local, remote);
      persistLocal(merged);
      return merged;
    }
  } catch {
    /* offline fallback */
  }
  return local;
}

export function recordQuizScore(kind: 'quiz' | 'predict', entry: ScoreEntry): SharedState {
  const cur = loadSharedState();
  const bucket = kind === 'quiz' ? 'quizScores' : 'predictScores';
  const next: SharedState = {
    ...cur,
    [bucket]: {
      ...cur[bucket],
      [entry.memberId]: entry,
    },
  };
  persistLocal(next);
  void pushRemote(next);
  return next;
}

export function recordPollVote(questionId: string, optionKey: string): SharedState {
  const cur = loadSharedState();
  const prevQ = cur.pollVotes[questionId] ?? {};
  const next: SharedState = {
    ...cur,
    pollVotes: {
      ...cur.pollVotes,
      [questionId]: {
        ...prevQ,
        [optionKey]: (prevQ[optionKey] ?? 0) + 1,
      },
    },
  };
  persistLocal(next);
  void pushRemote(next);
  return next;
}

export function addCapsuleNote(entry: CapsuleNoteEntry): SharedState {
  const cur = loadSharedState();
  const filtered = cur.capsuleNotes.filter(
    (n) => !(n.memberId === entry.memberId && n.note.trim() === entry.note.trim())
  );
  const next: SharedState = {
    ...cur,
    capsuleNotes: [entry, ...filtered].slice(0, 30),
  };
  persistLocal(next);
  void pushRemote(next);
  return next;
}

/** Build a compact shareable URL carrying the local group board so friends can merge via chat. */
export function buildSyncShareUrl(slideId: string): string {
  const state = loadSharedState();
  const compact: Partial<SharedState> = {
    quizScores: state.quizScores,
    predictScores: state.predictScores,
    pollVotes: state.pollVotes,
    capsuleNotes: state.capsuleNotes.slice(0, 8),
  };
  const json = JSON.stringify(compact);
  const b64 = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const base = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  return `${base}#/${slideId}?sync=${b64}`;
}

export interface ResolutionEntry {
  memberId: string;
  name: string;
  resolution: string;
  year: number;
  updatedAt: string;
}

const RESOLUTIONS_LOCAL_KEY = 'whatswrapped-resolutions-v1';
const RESOLUTIONS_API =
  (import.meta.env.VITE_RESOLUTIONS_API_URL as string | undefined)?.trim() || '/api/resolutions';

function loadLocalResolutions(): ResolutionEntry[] {
  try {
    const raw = localStorage.getItem(RESOLUTIONS_LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ResolutionEntry[];
    }
  } catch {
    /* ignore */
  }
  return [];
}

function saveLocalResolutions(entries: ResolutionEntry[]): void {
  try {
    localStorage.setItem(RESOLUTIONS_LOCAL_KEY, JSON.stringify(entries.slice(0, 40)));
  } catch {
    /* ignore */
  }
}

export async function fetchResolutions2027(): Promise<{ synced: boolean; entries: ResolutionEntry[] }> {
  const local = loadLocalResolutions();
  try {
    const res = await fetch(RESOLUTIONS_API, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { resolutions?: ResolutionEntry[] };
      if (Array.isArray(data.resolutions)) {
        saveLocalResolutions(data.resolutions);
        return { synced: true, entries: data.resolutions };
      }
    }
  } catch {
    /* local dev / offline fallback */
  }
  return { synced: false, entries: local };
}

export async function saveResolution2027(input: {
  memberId: string;
  name: string;
  resolution: string;
}): Promise<{ synced: boolean; entries: ResolutionEntry[]; entry: ResolutionEntry }> {
  const localEntry: ResolutionEntry = {
    memberId: input.memberId || 'guest',
    name: input.name || 'Guest',
    resolution: input.resolution.trim(),
    year: 2027,
    updatedAt: new Date().toISOString(),
  };

  // Always update local cache immediately
  const prev = loadLocalResolutions().filter(
    (e) => !(e.memberId === localEntry.memberId && localEntry.memberId !== 'guest')
  );
  const nextLocal = [localEntry, ...prev];
  saveLocalResolutions(nextLocal);

  try {
    const res = await fetch(RESOLUTIONS_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: localEntry.memberId,
        name: localEntry.name,
        resolution: localEntry.resolution,
        year: 2027,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { entry?: ResolutionEntry; resolutions?: ResolutionEntry[] };
      const entries = Array.isArray(data.resolutions) ? data.resolutions : nextLocal;
      saveLocalResolutions(entries);
      return { synced: true, entries, entry: data.entry ?? localEntry };
    }
  } catch {
    /* offline fallback */
  }
  return { synced: false, entries: nextLocal, entry: localEntry };
}

export { EMPTY_STATE };
