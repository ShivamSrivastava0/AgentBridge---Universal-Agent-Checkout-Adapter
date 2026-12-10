'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * AgentBridge mark: an arch on two piers with a deck running through it.
 * It reads as a bridge and as a capital "A". A small dot (the agent) crosses
 * the deck now and then. Colours come from CSS so it follows the theme.
 */
export function LogoMark({ size = 32, animated = true }: { size?: number; animated?: boolean }) {
  const reduce = useReducedMotion();
  const live = animated && !reduce;
  const draw = (delay: number) =>
    live ? { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.9, delay, ease: [0.65, 0, 0.35, 1] as const } } : {};

  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect className="logo-tile" width="32" height="32" rx="9" />
      {/* arch + piers */}
      <motion.path className="logo-arch" d="M9.5 25V16a6.5 6.5 0 0 1 13 0v9" {...draw(0.1)} />
      {/* deck */}
      <motion.path className="logo-deck" d="M5.5 20.5h21" {...draw(0.55)} />
      {/* the agent crossing */}
      {live && (
        <motion.circle
          className="logo-agent"
          r="1.7"
          cy="20.5"
          initial={{ cx: 5.5, opacity: 0 }}
          animate={{ cx: [5.5, 26.5], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.6, delay: 1.4, repeat: Infinity, repeatDelay: 7, ease: [0.45, 0, 0.2, 1] }}
        />
      )}
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      Agent<em>Bridge</em>
    </span>
  );
}
