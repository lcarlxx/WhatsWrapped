import { useCallback, useEffect, useState } from 'react';
import type { Wrapped } from './types';

const VIEWER_KEY = 'whatswrapped-viewer';
const REDUCED_KEY = 'whatswrapped-reduced-motion';
const AUTH_KEY = 'whatswrapped-unlocked';
const CAPSULE_KEY = 'whatswrapped-time-capsule-note';
const SEEN_KEY = 'whatswrapped-seen-chapters';

export function loadViewer(): string | null {
  try {
    return localStorage.getItem(VIEWER_KEY);
  } catch {
    return null;
  }
}

export function saveViewer(id: string | null) {
  try {
    if (id) localStorage.setItem(VIEWER_KEY, id);
    else localStorage.removeItem(VIEWER_KEY);
  } catch {
    /* private mode */
  }
}

export function useViewerId(preview: boolean) {
  const [id, setId] = useState<string | null>(() => (preview ? null : loadViewer()));
  const set = useCallback(
    (v: string | null) => {
      setId(v);
      if (!preview) saveViewer(v);
    },
    [preview]
  );
  return [id, set] as const;
}

export function useReducedMotion(preview = false): [boolean, (v: boolean) => void] {
  const [override, setOverride] = useState<boolean | null>(() => {
    if (preview) return null;
    try {
      const saved = localStorage.getItem(REDUCED_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      /* ignore */
    }
    return null;
  });

  const [osPref, setOsPref] = useState(
    () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setOsPref(m.matches);
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, []);

  const setReduced = useCallback(
    (v: boolean) => {
      setOverride(v);
      if (!preview) {
        try {
          localStorage.setItem(REDUCED_KEY, v ? '1' : '0');
        } catch {
          /* ignore */
        }
      }
    },
    [preview]
  );

  return [override ?? osPref, setReduced];
}

export function loadCapsuleNote(): string {
  try {
    return localStorage.getItem(CAPSULE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCapsuleNote(note: string) {
  try {
    if (note.trim()) localStorage.setItem(CAPSULE_KEY, note);
    else localStorage.removeItem(CAPSULE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadSeenChapters(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Chapter ids the viewer has reached, kept in local storage. */
export function useSeenChapters(): [Set<string>, (id: string) => void] {
  const [ids, setIds] = useState<Set<string>>(() => new Set(loadSeenChapters()));
  const mark = useCallback((id: string) => {
    setIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  return [ids, mark] as const;
}

/* ---- optional passcode gate (off by default; supports VITE_PASSCODE or VITE_PASSCODE_SHA256) ---- */
const PLAIN = (import.meta.env.VITE_PASSCODE as string | undefined)?.trim() ?? '';
const HASH = (import.meta.env.VITE_PASSCODE_SHA256 as string | undefined)?.trim().toLowerCase() ?? '';

export const passcodeEnabled = !!(PLAIN || HASH);
const TOKEN = HASH || (PLAIN ? `plain:${PLAIN.length}` : '');

export function isUnlocked(): boolean {
  if (!passcodeEnabled) return true;
  try {
    return sessionStorage.getItem(AUTH_KEY) === TOKEN;
  } catch {
    return false;
  }
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function tryUnlock(code: string): Promise<boolean> {
  if (!passcodeEnabled) return true;
  const trimmed = code.trim();
  // A sealed build verifies the passcode by decrypting it; a wrong passcode
  // cannot open the AES-GCM payload, so there is nothing else to compare.
  if (await openSealed(trimmed)) {
    try {
      sessionStorage.setItem(AUTH_KEY, TOKEN);
    } catch {
      /* ignore */
    }
    return true;
  }
  if (!PLAIN && !HASH) return false;
  let ok = false;
  if (PLAIN && trimmed === PLAIN) {
    ok = true;
  } else if (HASH) {
    const h = await sha256(trimmed);
    ok = h === HASH;
  }
  if (ok) {
    try {
      sessionStorage.setItem(AUTH_KEY, TOKEN);
    } catch {
      /* ignore */
    }
  }
  return ok;
}

/* ---- sealed payload (see docs/DATA_EXPOSURE.md and scripts/seal.mjs) ---- */
// The build ships one AES-GCM blob instead of chapters.json, so the data is
// unreadable until the passcode derives the key. Nothing here is a security
// boundary against the group itself; it stops the story being scraped from a
// URL, which is the exposure the review found.

const SEALED_CACHE_KEY = 'whatswrapped-payload';
const ITERATIONS_FALLBACK = 250000;

type Sealed = {
  sealed: string;
  iterations?: number;
  salt: string;
  iv: string;
  data: string;
  check?: string;
};

function isSealed(value: unknown): value is Sealed {
  const v = value as Sealed;
  return !!v && typeof v === 'object' && typeof v.sealed === 'string'
    && typeof v.salt === 'string' && typeof v.iv === 'string' && typeof v.data === 'string';
}

function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(passcode: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(passcode.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
}

/** Decrypt a sealed payload with `passcode`; null when it does not open. */
export async function decryptSealed(raw: Sealed, passcode: string): Promise<Wrapped | null> {
  try {
    const key = await deriveKey(passcode.trim(), b64ToBytes(raw.salt), raw.iterations ?? ITERATIONS_FALLBACK);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(raw.iv) as BufferSource },
      key,
      b64ToBytes(raw.data) as BufferSource,
    );
    const payload = JSON.parse(new TextDecoder().decode(plain)) as Wrapped;
    if (!payload || !Array.isArray(payload.chapters) || !payload.chapters.length) return null;
    return payload;
  } catch {
    return null;
  }
}

/** The payload unlocked in the passcode gate, if the build is sealed. */
export function openSealed(passcode?: string): Wrapped | null {
  try {
    const cached = sessionStorage.getItem(SEALED_CACHE_KEY);
    if (!cached) return null;
    // A wrong passcode must not replay someone else's unlocked payload.
    if (passcode !== undefined && !isUnlocked()) return null;
    return JSON.parse(cached) as Wrapped;
  } catch {
    return null;
  }
}

export async function openSealedFromFetch(
  url: string,
  passcode: string,
): Promise<{ payload: Wrapped | null; sealed: Sealed | null; ok: boolean }> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) return { payload: null, sealed: null, ok: false };
  const raw = (await res.json()) as unknown;
  if (!isSealed(raw)) return { payload: raw as Wrapped, sealed: null, ok: true };
  const payload = await decryptSealed(raw, passcode);
  if (payload) {
    try {
      sessionStorage.setItem(SEALED_CACHE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }
  return { payload, sealed: raw, ok: true };
}
