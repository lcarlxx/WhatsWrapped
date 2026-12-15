import { useRef, useState } from 'react';
import type { Wrapped } from './types';
import { extractTextFromFile } from './engine/parser';
import { generateDemoChatText } from './engine/demoChat';
import type { WorkerResponse } from './engine/worker';
import { TopoField } from './backdrop';
import { musicPlayer } from './music';

interface ParsedSummary {
  groupName: string;
  totalMessages: number;
  years: number[];
  hasYouSender: boolean;
  dateOrder: 'mdy' | 'dmy';
  memberCount: number;
}

interface UploadStudioProps {
  reduced: boolean;
  onToggleReduced: () => void;
  onReady: (wrapped: Wrapped) => void;
}

export function UploadStudio({ reduced, onToggleReduced, onReady }: UploadStudioProps) {
  const workerRef = useRef<Worker | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ pct: number; stage: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ParsedSummary | null>(null);

  const [groupName, setGroupName] = useState('');
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [youName, setYouName] = useState('');
  const [audioCount, setAudioCount] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);

  const ensureWorker = (): Worker => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    }
    return workerRef.current;
  };

  const runParseText = (text: string, filename: string, autoLaunch = false) => {
    setError(null);
    setBusy(true);
    setProgress({ pct: 10, stage: 'Reading chat export…' });
    const w = ensureWorker();

    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const msg = ev.data;
      if (msg.type === 'progress') {
        setProgress({ pct: msg.pct, stage: msg.stage });
      } else if (msg.type === 'parsed') {
        setSummary(msg.summary);
        setGroupName(msg.summary.groupName);
        const defaultYear = msg.summary.years.length > 0 ? msg.summary.years[0] : 'all';
        setYearFilter(defaultYear);

        if (autoLaunch) {
          w.postMessage({
            type: 'analyze',
            options: {
              groupName: msg.summary.groupName,
              yearFilter: defaultYear,
              youName: '',
            },
          });
        } else {
          setBusy(false);
          setProgress(null);
        }
      } else if (msg.type === 'done') {
        setBusy(false);
        setProgress(null);
        onReady(msg.wrapped);
      } else if (msg.type === 'error') {
        setBusy(false);
        setProgress(null);
        setError(msg.message);
      }
    };

    w.onerror = () => {
      setBusy(false);
      setProgress(null);
      setError('Could not process this file in the browser worker. Try exporting again without media.');
    };

    w.postMessage({ type: 'parse', text, filename });
  };

  const handleFile = async (file: File) => {
    setError(null);
    setBusy(true);
    setProgress({ pct: 5, stage: file.name.toLowerCase().endsWith('.zip') ? 'Unzipping archive locally…' : 'Opening file…' });
    try {
      const { text, groupName: inferred } = await extractTextFromFile(file);
      runParseText(text, `${inferred}.txt`, false);
    } catch (err) {
      setBusy(false);
      setProgress(null);
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  };

  const handleLaunch = () => {
    if (!summary || busy) return;
    setError(null);
    setBusy(true);
    setProgress({ pct: 10, stage: 'Building your Wrapped…' });
    const w = ensureWorker();
    w.postMessage({
      type: 'analyze',
      options: {
        groupName: groupName.trim() || summary.groupName || 'Group Chat',
        yearFilter,
        youName: youName.trim() || undefined,
      },
    });
  };

  const handleDemo = () => {
    const demoText = generateDemoChatText();
    runParseText(demoText, 'WhatsApp Chat with The Night Owls.txt', true);
  };

  const handleAudioPick = (files: FileList | null) => {
    if (!files || !files.length) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|ogg|wav|aac)$/i.test(f.name));
    musicPlayer.setLocalFiles(list);
    setAudioCount(list.length);
  };

  return (
    <div className={`cover-root upload-studio ${reduced ? 'reduced-motion' : ''}`}>
      <div className="cover-bg" aria-hidden="true">
        <div className="aura-layer cover-auras">
          <span className="aura-orb aura-orb-1" />
          <span className="aura-orb aura-orb-2" />
        </div>
        <TopoField variant="canvas" />
        <div className="act-grain" />
        <div className="cover-rule" />
      </div>

      <header className="cover-nav">
        <div className="cover-brand">
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <circle cx="8" cy="8" r="1.6" />
          </svg>
          <span className="cover-meta">WhatsWrapped · Open Source</span>
        </div>
        <div className="chrome-right">
          <button
            type="button"
            className={`icon-btn ${reduced ? 'active' : ''}`}
            onClick={onToggleReduced}
            aria-pressed={reduced}
          >
            {reduced ? 'Motion off' : 'Motion on'}
          </button>
          <a
            className="btn ghost"
            href="https://github.com/lcarlxx/WhatsWrapped"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsWrapped on GitHub"
          >
            GitHub ↗
          </a>
        </div>
      </header>

      <main className="studio-main">
        <div className="studio-hero">
          <span className="privacy-pill">100% PRIVATE · RUNS LOCALLY IN YOUR BROWSER · ZERO UPLOADS</span>
          <h1 className="cover-lockup studio-lockup" aria-label="WhatsWrapped">
            <span className="cover-name">Whats</span>
            <span className="cover-year">Wrapped</span>
          </h1>
          <p className="cover-sub studio-sub">
            Turn any exported WhatsApp group chat into an interactive Wrapped story — stats, receipts, chat twins,
            quizzes, and downloadable trading cards.
          </p>
        </div>

        <section className="studio-card" aria-label="Upload WhatsApp export">
          {!summary ? (
            <>
              <div
                className={`dropzone ${dragging ? 'is-drag' : ''} ${busy ? 'is-busy' : ''}`}
                role="button"
                tabIndex={0}
                aria-label="Upload WhatsApp chat .txt or .zip file"
                onClick={() => !busy && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !busy) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f && !busy) void handleFile(f);
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.zip,text/plain,application/zip"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = '';
                  }}
                />
                <span className="drop-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <b className="drop-title">{busy ? 'Analyzing your chat…' : 'Drop your WhatsApp .txt or .zip here'}</b>
                <span className="drop-sub">
                  {busy && progress
                    ? `${progress.stage} (${progress.pct}%)`
                    : 'Works with iOS, Android & Desktop exports — nothing ever leaves your device.'}
                </span>
                {busy && progress && (
                  <div className="studio-progress" role="progressbar" aria-valuenow={progress.pct} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${Math.max(8, progress.pct)}%` }} />
                  </div>
                )}
              </div>

              <div className="studio-or-row">
                <button type="button" className="btn ghost" onClick={handleDemo} disabled={busy}>
                  ✨ Try Demo Chat (The Night Owls)
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setGuideOpen((v) => !v)}
                  aria-expanded={guideOpen}
                >
                  {guideOpen ? 'Hide export guide ▴' : 'How to export from WhatsApp ▾'}
                </button>
              </div>

              {guideOpen && (
                <div className="export-guide">
                  <div>
                    <b>iPhone (iOS)</b>
                    <ol>
                      <li>Open your WhatsApp group chat and tap the group name at the top.</li>
                      <li>Scroll down and tap <b>Export Chat</b> → choose <b>Without Media</b>.</li>
                      <li>Save the <code>.zip</code> file to Files, then drop it right here.</li>
                    </ol>
                  </div>
                  <div>
                    <b>Android</b>
                    <ol>
                      <li>Open your group chat → tap <b>⋮</b> (top right) → <b>More</b> → <b>Export chat</b>.</li>
                      <li>Choose <b>Without media</b> and save or share the <code>.txt</code> / <code>.zip</code> to your device.</li>
                      <li>Drop the file above — WhatsWrapped unzips &amp; parses it locally.</li>
                    </ol>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="studio-config">
              <div className="config-head">
                <div>
                  <span className="config-kicker">CHAT LOADED LOCALLY</span>
                  <h2 className="config-title">{summary.totalMessages.toLocaleString()} messages ready</h2>
                </div>
                <span className="config-pill">{summary.memberCount} members</span>
              </div>

              <div className="config-fields">
                <label className="config-field">
                  <span>Group name</span>
                  <input
                    type="text"
                    value={groupName}
                    maxLength={40}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="My Group Chat"
                  />
                </label>

                <div className="config-field">
                  <span>Time window</span>
                  <div className="year-pills" role="group" aria-label="Select year">
                    {summary.years.slice(0, 5).map((y) => (
                      <button
                        key={y}
                        type="button"
                        className={`year-pill ${yearFilter === y ? 'on' : ''}`}
                        onClick={() => setYearFilter(y)}
                      >
                        {y}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`year-pill ${yearFilter === 'all' ? 'on' : ''}`}
                      onClick={() => setYearFilter('all')}
                    >
                      All Time
                    </button>
                  </div>
                </div>

                {summary.hasYouSender && (
                  <label className="config-field">
                    <span>Your name (optional — replaces &ldquo;You&rdquo; in iOS exports)</span>
                    <input
                      type="text"
                      value={youName}
                      maxLength={24}
                      onChange={(e) => setYouName(e.target.value)}
                      placeholder="e.g. Alex"
                    />
                  </label>
                )}

                <div className="config-field">
                  <span>Background soundtrack (optional · local audio files)</span>
                  <div className="audio-pick-row">
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      multiple
                      hidden
                      onChange={(e) => handleAudioPick(e.target.files)}
                    />
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => audioInputRef.current?.click()}
                    >
                      {audioCount > 0 ? `🎵 ${audioCount} song${audioCount === 1 ? '' : 's'} queued (shuffled)` : '+ Add MP3s from device'}
                    </button>
                    {audioCount > 0 && (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          musicPlayer.clear();
                          setAudioCount(0);
                        }}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {busy && progress && (
                <div className="studio-progress-wrap">
                  <span>{progress.stage} ({progress.pct}%)</span>
                  <div className="studio-progress">
                    <span style={{ width: `${Math.max(8, progress.pct)}%` }} />
                  </div>
                </div>
              )}

              <div className="config-actions">
                <button type="button" className="unwrap-btn" onClick={handleLaunch} disabled={busy}>
                  <span>{busy ? 'Generating Wrapped…' : 'Launch Wrapped'}</span>
                  <svg className="ico" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M2.5 8h10.5M9 4l4 4-4 4" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => {
                    setSummary(null);
                    setError(null);
                  }}
                >
                  Choose another file
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="studio-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>

      <footer className="cover-foot-row">
        <span>WhatsWrapped · MIT Open Source</span>
        <span>Your messages never leave your browser.</span>
      </footer>
    </div>
  );
}
