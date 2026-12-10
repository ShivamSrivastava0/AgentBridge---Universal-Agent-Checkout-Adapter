'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { formatPaise } from '@/lib/format';
import { ease } from './motion';

/** Smooth area chart: the line draws itself with a pen tip riding it, then a floating readout follows the cursor. */
export function AreaChart({ points, height = 180 }: { points: { label: string; value: number; sub?: string }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const W = 600;
  const H = height;
  const P = 10;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = (W - P * 2) / Math.max(1, points.length - 1);
  const xy = points.map((p, i) => [P + i * step, H - P - (p.value / max) * (H - P * 2 - 14)] as const);
  const line = xy.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = xy[i - 1]!;
    const cx = (px + x) / 2;
    return `${d} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, '');
  const area = `${line} L${xy.at(-1)![0]},${H} L${xy[0]![0]},${H} Z`;
  const h = hover !== null ? points[hover] : null;
  const last = xy.at(-1)!;
  const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

  return (
    <div className="area-chart">
      <div className="area-plot" style={{ height: H }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Paid volume per day" onMouseLeave={() => setHover(null)}>
          <defs>
            <linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} className="grid-line" />
          ))}
          <motion.path
            d={area}
            fill="url(#areaFill)"
            initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ duration: 1.6, ease }}
          />
          <motion.path
            d={line}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.25}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease }}
          />
          {xy.map(([x], i) => (
            <rect key={i} x={x - step / 2} y={0} width={step} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          ))}
          {hover !== null && <line x1={xy[hover]![0]} x2={xy[hover]![0]} y1={0} y2={H} className="hover-line" vectorEffect="non-scaling-stroke" />}
        </svg>
        <motion.span
          className="end-dot"
          style={pct(last[0], last[1])}
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 1.5, type: 'spring', stiffness: 420, damping: 14 }}
        />
        {hover !== null && <span className="hover-dot" style={pct(xy[hover]![0], xy[hover]![1])} />}
        <AnimatePresence>
          {h && hover !== null && (
            <motion.div
              key="tip"
              className="chart-tip"
              initial={{ opacity: 0, scale: 0.94, ...pct(xy[hover]![0], xy[hover]![1]) }}
              animate={{ opacity: 1, scale: 1, ...pct(xy[hover]![0], xy[hover]![1]) }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 520, damping: 38 }}
            >
              <strong>{formatPaise(h.value)}</strong>
              <span>
                {h.label}
                {h.sub ? ` · ${h.sub}` : ''}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="area-axis">
        {points.map((p, i) => (
          <span key={i} className={hover === i ? 'on' : ''}>
            {p.label.split(' ')[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Donut whose segments draw one after another. Hovering a segment or legend row lifts it out and shows its share in the centre. */
export function Donut({ segments, center }: { segments: { label: string; value: number; color: string; hint?: string }[]; center: { value: string; label: string } }) {
  const [focus, setFocus] = useState<number | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const R = 52;
  const C = 2 * Math.PI * R;
  const GAP = 3;
  const arcs = segments.map((s, i) => {
    const offset = segments.slice(0, i).reduce((sum, x) => sum + (x.value / total) * C, 0);
    const len = (s.value / total) * C;
    const mid = ((offset + len / 2) / C) * Math.PI * 2 - Math.PI / 2;
    return { ...s, len, offset, mid };
  });
  const f = focus !== null ? segments[focus] : null;

  return (
    <div className="donut">
      <div className="donut-figure">
        <svg viewBox="0 0 140 140" role="img" aria-label="How orders were decided" onMouseLeave={() => setFocus(null)}>
          <circle cx={70} cy={70} r={R} className="donut-track" />
          {arcs.map(({ len, offset, mid, ...s }, i) => {
            const draw = Math.max(0, len - (s.value > 0 ? GAP : 0));
            const on = focus === i;
            const dim = focus !== null && !on;
            return (
              <motion.circle
                key={s.label}
                cx={70}
                cy={70}
                r={R}
                fill="none"
                stroke={s.color}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                onMouseEnter={() => setFocus(i)}
                style={{ cursor: 'pointer' }}
                initial={{ strokeDasharray: `0 ${C}`, strokeWidth: 14 }}
                animate={{
                  strokeDasharray: `${draw} ${C - draw}`,
                  strokeWidth: on ? 20 : 14,
                  opacity: dim ? 0.25 : 1,
                  x: on ? Math.cos(mid) * 3 : 0,
                  y: on ? Math.sin(mid) * 3 : 0,
                }}
                transition={{
                  strokeDasharray: { duration: 0.9, delay: 0.2 + 0.18 * i, ease },
                  default: { type: 'spring', stiffness: 380, damping: 24 },
                }}
              />
            );
          })}
        </svg>
        <div className="donut-center" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={focus ?? 'all'}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: 0.22 }}
            >
              <strong>{f ? `${Math.round((f.value / total) * 100)}%` : center.value}</strong>
              <span>{f ? f.label.toLowerCase() : center.label}</span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <ul className="legend">
        {segments.map((s, i) => (
          <li key={s.label} className={focus === i ? 'on' : focus !== null ? 'dim' : ''} onMouseEnter={() => setFocus(i)} onMouseLeave={() => setFocus(null)}>
            <span className="swatch" style={{ background: s.color }} />
            <span className="legend-label">
              {s.label}
              {s.hint && <small>{s.hint}</small>}
            </span>
            <b>{s.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Circular budget gauge. */
export function BudgetRing({ used, total, size = 112 }: { used: number; total: number; size?: number }) {
  const pct = Math.min(1, total > 0 ? used / total : 0);
  const R = 44;
  const C = 2 * Math.PI * R;
  const tone = pct > 0.9 ? 'var(--bad)' : pct > 0.7 ? 'var(--warn)' : 'var(--accent)';
  return (
    <div className="budget-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100">
        <circle cx={50} cy={50} r={R} className="budget-ring-track" />
        <motion.circle
          cx={50}
          cy={50}
          r={R}
          fill="none"
          stroke={tone}
          strokeWidth={9}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - pct) }}
          transition={{ duration: 1.1, ease }}
        />
      </svg>
      <div className="budget-ring-center">
        <strong>{Math.round(pct * 100)}%</strong>
        <span>used</span>
      </div>
    </div>
  );
}
