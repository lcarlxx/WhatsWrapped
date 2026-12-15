import { useEffect, useMemo, useRef } from 'react';
import type { Part, RosterEntry } from './types';
import { PART_LABELS, PART_TRACE, slideSetFor } from './palette';
import { initialsOf } from './lib';

export interface ActMeta {
  num: string;
  label: string;
  note: string;
  trace: string;
}

export const ACT_META: Record<Part, ActMeta> = {
  opening: { num: '01', label: PART_LABELS.opening, note: 'the year, in numbers', trace: 'the data story' },
  receipts: { num: '02', label: PART_LABELS.receipts, note: 'the hall of receipts', trace: 'what we said' },
  cleanser: { num: '03', label: PART_LABELS.cleanser, note: 'one deep breath', trace: 'palate cleanser' },
  relationships: { num: '04', label: PART_LABELS.relationships, note: 'who talks to who', trace: 'threads' },
  personal: { num: '05', label: PART_LABELS.personal, note: 'your page', trace: 'your wrapped' },
  afterparty: { num: '06', label: PART_LABELS.afterparty, note: 'afterparty', trace: 'stay a while' },
};

function hash01(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967295;
}

function contourPath(seed: number, w: number, h: number, ring: number): string {
  const amp = 10 + ring * 6;
  const pts: string[] = [];
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * w;
    const y =
      h * (0.14 + ring * 0.12) +
      Math.sin(t * Math.PI * (1.4 + hash01(seed + ring) * 1.2) + hash01(seed * 3 + ring) * 6.28) * amp +
      Math.sin(t * Math.PI * 3.1 + hash01(seed + 7) * 6.28) * amp * 0.4;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(0)},${y.toFixed(0)}`);
  }
  return pts.join(' ');
}

export function TopoField({ pulseKey = 0, variant = 'stage' }: { pulseKey?: number; variant?: 'stage' | 'canvas' }) {
  const seed = 2026 + pulseKey * 13;
  const rings = variant === 'canvas' ? 8 : 5;
  const paths = useMemo(() => Array.from({ length: rings }, (_, r) => contourPath(seed, 1000, 1000, r)), [seed, rings]);
  return (
    <svg
      className="topo"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {paths.map((d, i) => (
        <path key={i} d={d} className={`topo-line ${i % 2 === 0 ? 'strong' : ''}`} />
      ))}
    </svg>
  );
}

/**
 * Living Kinetic Lore × Spider-Verse visual stage.
 * Continuously animated liquid aura orbs, flowing topographic waves,
 * drifting Spider-Verse Ben-Day halftone parallax, light sweep beam, and
 * floating chromatic sparks — strictly z-index: 0, pointer-events: none.
 */
const SPARKS: Array<{
  left: string;
  delay: string;
  dur: string;
  size: number;
  kind: 'diamond' | 'ring' | 'cross';
}> = [
  { left: '8%', delay: '0s', dur: '10.5s', size: 7, kind: 'diamond' },
  { left: '16%', delay: '-5.4s', dur: '13s', size: 9, kind: 'ring' },
  { left: '25%', delay: '-2.6s', dur: '11.5s', size: 6, kind: 'diamond' },
  { left: '34%', delay: '-7.8s', dur: '14.5s', size: 10, kind: 'cross' },
  { left: '43%', delay: '-1.3s', dur: '9.8s', size: 7, kind: 'diamond' },
  { left: '52%', delay: '-6.1s', dur: '12.8s', size: 10, kind: 'ring' },
  { left: '61%', delay: '-3.4s', dur: '10.2s', size: 6, kind: 'diamond' },
  { left: '70%', delay: '-8.2s', dur: '13.6s', size: 9, kind: 'cross' },
  { left: '78%', delay: '-0.9s', dur: '11.2s', size: 7, kind: 'diamond' },
  { left: '86%', delay: '-4.7s', dur: '12.4s', size: 9, kind: 'ring' },
  { left: '93%', delay: '-6.9s', dur: '10.8s', size: 5, kind: 'diamond' },
  { left: '21%', delay: '-9.1s', dur: '15.2s', size: 8, kind: 'cross' },
  { left: '48%', delay: '-4.1s', dur: '11.9s', size: 5, kind: 'diamond' },
  { left: '67%', delay: '-2.0s', dur: '14.0s', size: 8, kind: 'ring' },
];

export function ActBackdrop({
  part,
  viewer,
  pulseKey = 0,
  chapterId,
  direction = 'next',
}: {
  part: Part;
  viewer?: RosterEntry | null;
  pulseKey?: number;
  chapterId?: string;
  direction?: 'next' | 'prev';
}) {
  const set = slideSetFor(chapterId);
  // Subtle per-slide rotational/positional shift so auras visibly swirl on every slide switch
  const auraShiftX = ((pulseKey * 19) % 24) - 12;
  const auraShiftY = ((pulseKey * 13) % 18) - 9;
  const auraRot = ((pulseKey * 27) % 50) - 25;

  return (
    <div className={`act-backdrop part-${part} pat-${set.pattern} tx-dir-${direction}`} aria-hidden="true">
      {/* 1. Deep animated multi-stop comic field */}
      <div className="act-field" />

      {/* 2. Living liquid Wrapped aura orbs that continuously drift AND swirl on slide change */}
      <div
        className="aura-layer"
        style={{
          transform: `translate3d(${auraShiftX}px, ${auraShiftY}px, 0) rotate(${auraRot}deg)`,
        }}
      >
        <span className="aura-orb aura-orb-1" />
        <span className="aura-orb aura-orb-2" />
        <span className="aura-orb aura-orb-3" />
      </div>

      {/* 3. Dual counter-rotating geometric comic halo rings */}
      <div className="act-orbit-rings">
        <span className="orbit-ring orbit-ring-a" />
        <span className="orbit-ring orbit-ring-b" />
      </div>

      {/* 4. Sweeping diagonal Spider-Verse light beam */}
      <div className="act-beam" />

      {/* 5. Flowing SVG topographic contour waves */}
      <TopoField pulseKey={pulseKey} variant="stage" />

      {/* 6. Animated per-slide architectural pattern */}
      <div className={`act-pattern pat-${set.pattern}`} />

      {/* 7. Drifting rotated Ben-Day halftone screen */}
      <div className="act-halftone" />

      {/* 8. Slide-to-slide kinetic transition burst (remounts on every pulseKey!) */}
      {pulseKey > 0 && (
        <div className={`tx-burst dir-${direction}`} key={`tx-${pulseKey}`}>
          <span className="tx-wipe" />
          <span className="tx-wipe tx-wipe-2" />
          <span className="tx-shockwave" />
          <span className="tx-shockwave tx-shockwave-2" />
          <span className="tx-speedlines" />
        </div>
      )}

      {/* 9. Floating Spider-Verse sparks, rings & crosshairs */}
      <div className="act-sparks">
        {SPARKS.map((sp, i) => (
          <i
            key={i}
            className={`act-spark kind-${sp.kind} ${i % 2 === 0 ? 's-a' : 's-b'}`}
            style={{
              left: sp.left,
              width: sp.size,
              height: sp.size,
              animationDelay: sp.delay,
              animationDuration: sp.dur,
            }}
          />
        ))}
      </div>

      {/* 10. Fine film / zine paper grain */}
      <div className="act-grain" />

      {/* 11. Giant bleeding sculptural background glyph (slams in on every slide switch!) */}
      <span className={`act-bleed-glyph dir-${direction}`} key={`${chapterId ?? part}-${pulseKey}`}>
        {set.glyph}
      </span>

      {/* 12. Outer corner registration tape & edge vignette */}
      <span className="act-corner-tape top-right" />
      <span className="act-corner-tape bottom-left" />
      <div className="act-vignette" />
      {viewer && part === 'personal' && (
        <span className="act-seal" aria-hidden="true">
          {initialsOf(viewer)}
        </span>
      )}
    </div>
  );
}

/** Kinetic act-transition bumper pill when stepping into a new part. */
export function ActBumper({ part, visible }: { part: Part; visible: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (visible && ref.current) ref.current.setAttribute('data-shown', '1');
  }, [visible]);
  const meta = ACT_META[part];
  return (
    <div ref={ref} className={`bump ${visible ? 'visible' : ''}`} aria-hidden={!visible}>
      <div className="bump-inner">
        <span className="bump-num">ACT {meta.num}</span>
        <b>{meta.label}</b>
        <span className="bump-rule" />
        <span className="bump-note">{PART_TRACE[part]}</span>
      </div>
    </div>
  );
}
