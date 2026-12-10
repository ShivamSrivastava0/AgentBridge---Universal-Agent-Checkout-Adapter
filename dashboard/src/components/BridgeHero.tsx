'use client';

import { motion, useReducedMotion } from 'motion/react';
import { PROTOCOL_META } from '@/lib/format';
import type { Protocol } from '@/lib/types';
import { ease } from './motion';

const AGENTS: Protocol[] = ['acp', 'mcp', 'ap2'];
const ROW_Y = [46, 110, 174];
const GATE = { x: 318, y: 110 };
const STORE_X = 500;
const START_X = 138;

const toGate = (y: number) => `M${START_X},${y} C${START_X + 90},${y} ${GATE.x - 96},${GATE.y} ${GATE.x - 22},${GATE.y}`;
const passRoute = (y: number) => `${toGate(y)} L${STORE_X - 26},${GATE.y}`;
/** The drop-out branch below the checkpoint, for orders the rules stop. */
const STOP_BRANCH = `M${GATE.x},${GATE.y + 22} C${GATE.x},${GATE.y + 64} ${GATE.x + 22},${GATE.y + 78} ${GATE.x + 58},${GATE.y + 78}`;
const stopRoute = (y: number) => `${toGate(y)} L${GATE.x},${GATE.y} L${GATE.x},${GATE.y + 22} C${GATE.x},${GATE.y + 64} ${GATE.x + 22},${GATE.y + 78} ${GATE.x + 58},${GATE.y + 78}`;

/**
 * The product in one picture: orders leave each AI agent, pass the shopper's
 * rules at the checkpoint, and either reach the store or drop out in red.
 * Dot counts follow the real order mix.
 */
export function BridgeDiagram({ counts, stopped, paid }: { counts: Partial<Record<Protocol, number>>; stopped: number; paid: number }) {
  const reduce = useReducedMotion();
  const total = AGENTS.reduce((s, p) => s + (counts[p] ?? 0), 0);
  const busiest = AGENTS.reduce((a, b) => ((counts[b] ?? 0) > (counts[a] ?? 0) ? b : a), AGENTS[0]!);

  return (
    <svg className="bridge-svg" viewBox="0 0 560 220" role="img" aria-label={`${total} orders from AI agents, ${stopped} stopped by the rules, ${paid} paid`}>
      {/* tracks */}
      {AGENTS.map((p, i) => (
        <g key={p}>
          <motion.path
            d={passRoute(ROW_Y[i]!)}
            className="bh-track"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, delay: 0.15 + i * 0.12, ease }}
          />
          <path d={passRoute(ROW_Y[i]!)} className="bh-flow" style={{ animationDelay: `${-i * 0.4}s` }} />
        </g>
      ))}
      <motion.path
        d={STOP_BRANCH}
        className="bh-track bh-track-stop"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, delay: 0.9, ease }}
      />

      {/* agents */}
      {AGENTS.map((p, i) => {
        const y = ROW_Y[i]!;
        const n = counts[p] ?? 0;
        return (
          <motion.g key={p} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.1 + i * 0.08, ease }}>
            <rect x={8} y={y - 19} width={124} height={38} rx={11} className="bh-node" />
            <circle cx={30} cy={y} r={10} className={`bh-agent bh-${p}`} />
            <text x={30} y={y + 4} textAnchor="middle" className="bh-agent-letter">
              {PROTOCOL_META[p].agent[0]}
            </text>
            <text x={48} y={y - 2} className="bh-label">
              {PROTOCOL_META[p].agent}
            </text>
            <text x={48} y={y + 12} className="bh-sub">
              {n} order{n === 1 ? '' : 's'}
            </text>
          </motion.g>
        );
      })}

      {/* checkpoint */}
      <motion.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.7 }} style={{ transformOrigin: `${GATE.x}px ${GATE.y}px` }}>
        <rect x={GATE.x - 22} y={GATE.y - 22} width={44} height={44} rx={12} className="bh-gate" />
        <path d={`M${GATE.x - 7},${GATE.y} l5,5 l10,-11`} className="bh-gate-check" />
        <text x={GATE.x} y={GATE.y - 32} textAnchor="middle" className="bh-sub">
          Shopper’s rules
        </text>
      </motion.g>

      {/* stopped */}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }}>
        <circle cx={GATE.x + 66} cy={GATE.y + 78} r={8} className="bh-stop" />
        <path d={`M${GATE.x + 63},${GATE.y + 75} l6,6 m0,-6 l-6,6`} className="bh-stop-x" />
        <text x={GATE.x + 82} y={GATE.y + 82} className="bh-sub bh-sub-bad">
          {stopped} stopped
        </text>
      </motion.g>

      {/* store */}
      <motion.g initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 1, ease }}>
        <rect x={STORE_X - 26} y={GATE.y - 26} width={78} height={52} rx={13} className="bh-store" />
        <path d={`M${STORE_X - 9},${GATE.y - 4} h28 l-3,-9 h-22 z M${STORE_X - 6},${GATE.y - 4} v13 h22 v-13`} className="bh-store-icon" />
        <text x={STORE_X + 13} y={GATE.y + 44} textAnchor="middle" className="bh-label">
          Your store
        </text>
        <text x={STORE_X + 13} y={GATE.y + 58} textAnchor="middle" className="bh-sub">
          {paid} paid
        </text>
      </motion.g>

      {/* traffic: dots follow the real mix */}
      {!reduce &&
        AGENTS.flatMap((p, i) => {
          const share = total ? (counts[p] ?? 0) / total : 0;
          const dots = counts[p] ? Math.max(1, Math.round(share * 4)) : 0;
          return Array.from({ length: dots }, (_, k) => (
            <circle key={`${p}${k}`} r={3.6} className="bh-dot">
              <animateMotion dur="3.4s" begin={`${1.6 + i * 0.6 + k * 1.3}s`} repeatCount="indefinite" path={passRoute(ROW_Y[i]!)} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.25 1" />
              <animate attributeName="opacity" dur="3.4s" begin={`${1.6 + i * 0.6 + k * 1.3}s`} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.08;0.9;1" />
            </circle>
          ));
        })}
      {!reduce && stopped > 0 && (
        <>
          {/* same dot, two colours: it turns red the moment it hits the checkpoint */}
          <circle r={3.6} className="bh-dot" opacity={0}>
            <animateMotion dur="3.4s" begin="2.4s" repeatCount="indefinite" path={stopRoute(ROW_Y[AGENTS.indexOf(busiest)]!)} calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.45 0 0.25 1" />
            <animate attributeName="opacity" dur="3.4s" begin="2.4s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;0.08;0.6;0.62;1" />
          </circle>
          <circle r={3.6} className="bh-dot bh-dot-bad" opacity={0}>
            <animateMotion dur="3.4s" begin="2.4s" repeatCount="indefinite" path={stopRoute(ROW_Y[AGENTS.indexOf(busiest)]!)} calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.45 0 0.25 1" />
            <animate attributeName="opacity" dur="3.4s" begin="2.4s" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;0.6;0.62;0.92;1" />
          </circle>
        </>
      )}
    </svg>
  );
}
