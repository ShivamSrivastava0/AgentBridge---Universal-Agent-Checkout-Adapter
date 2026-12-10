'use client';

import { animate, motion, useInView, useMotionValue, useReducedMotion, type Variants } from 'motion/react';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';

export const ease = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease } },
};

export const stagger = (gap = 0.06, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

/** Children fade up one after another. Wrap items in <StaggerItem>. */
export function Stagger({ children, className, gap = 0.06, delay = 0 }: { children: ReactNode; className?: string; gap?: number; delay?: number }) {
  return (
    <motion.div className={className} variants={stagger(gap, delay)} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={fadeUp}>
      {children}
    </motion.div>
  );
}

/** Counts up to `value` when it first scrolls into view, then tweens on change. */
export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString('en-IN') }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const [text, setText] = useState(format(0));

  useEffect(() => mv.on('change', (v) => setText(format(v))), [mv, format]);
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 1.1, ease });
    return () => controls.stop();
  }, [inView, value, mv, reduce]);

  return (
    <span ref={ref} className="tabular">
      {text}
    </span>
  );
}

/** Page-level entrance animation. */
export function PageEnter({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }}>
      {children}
    </motion.div>
  );
}

/**
 * Odometer-style number: every digit is a vertical reel that rolls to its
 * value. Non-digit characters (₹, commas, %, K) sit still between the reels.
 */
export function RollingNumber({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), className = '' }: { value: number; format?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const text = format(value);
  // Key digits from the right so a new leading digit doesn't re-roll the rest.
  const chars = text.split('');
  return (
    <span ref={ref} className={`odometer ${className}`} aria-label={text}>
      {chars.map((ch, i) => {
        const fromRight = chars.length - i;
        if (!/\d/.test(ch)) {
          return (
            <span key={`s${fromRight}`} className="odo-static" aria-hidden="true">
              {ch}
            </span>
          );
        }
        const d = Number(ch);
        return (
          <span key={`d${fromRight}`} className="odo-reel" aria-hidden="true">
            <motion.span
              className="odo-strip"
              initial={{ y: '0em' }}
              animate={{ y: inView || reduce ? `${-d}em` : '0em' }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 16, mass: 1, delay: 0.05 * (chars.length - fromRight) }}
            >
              {'0123456789'.split('').map((n) => (
                <span key={n}>{n}</span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

/** Splits text into words that rise out of a mask one after another. */
export function WordsReveal({ text, delay = 0, className = '' }: { text: string; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={`words ${className}`} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="word-mask" aria-hidden="true">
            <motion.span
              className="word"
              initial={reduce ? false : { y: '110%', rotate: 4 }}
              animate={{ y: '0%', rotate: 0 }}
              transition={{ duration: 0.8, delay: delay + i * 0.055, ease: [0.16, 1, 0.3, 1] }}
            >
              {w}
            </motion.span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Pulls its child a few pixels towards the cursor. Used on primary actions. */
export function Magnetic({ children, strength = 0.25 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const reduce = useReducedMotion();
  return (
    <motion.span
      ref={ref}
      className="magnetic"
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        animate(x, 0, { type: 'spring', stiffness: 300, damping: 15 });
        animate(y, 0, { type: 'spring', stiffness: 300, damping: 15 });
      }}
    >
      {children}
    </motion.span>
  );
}
