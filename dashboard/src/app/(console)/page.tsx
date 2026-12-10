'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bell, Boxes } from 'lucide-react';
import Link from 'next/link';
import { useCallback } from 'react';
import { AreaChart, Donut } from '@/components/charts';
import { GettingStarted } from '@/components/GettingStarted';
import { AgentAvatar, StatusPill } from '@/components/icons';
import { BridgeDiagram } from '@/components/BridgeHero';
import { Magnetic, RollingNumber, ease } from '@/components/motion';
import { Pipeline } from '@/components/Pipeline';
import { Card, EmptyState, ErrorState, Reveal, Skeleton, Term } from '@/components/ui';
import { useAdmin, useLiveReload } from '@/lib/api';
import { GLOSSARY, PROTOCOL_META, formatPaise, formatPaiseShort, timeAgo } from '@/lib/format';
import type { OrderListItem, Stats } from '@/lib/types';

export default function HomePage() {
  const stats = useAdmin<Stats>('/stats');
  const recent = useAdmin<{ orders: OrderListItem[] }>('/orders?limit=6');
  useLiveReload(() => {
    stats.reload();
    recent.reload();
  });

  const rupees = useCallback((n: number) => formatPaiseShort(n), []);
  const percent = useCallback((n: number) => `${Math.round(n)}%`, []);

  if (stats.error) return <ErrorState error={stats.error} onRetry={stats.reload} />;
  const s = stats.data;
  const t = s?.totals;
  const autoRate = t && t.orders > 0 ? (t.auto_approved / t.orders) * 100 : 0;
  const attention = (t?.in_review ?? 0) + (t?.pending_approval ?? 0);
  const outcome = (k: string) => s?.by_outcome.find((o) => o.outcome === k)?.orders ?? 0;

  return (
    <>
      {/* ── 1. The product in one picture, with the plain facts beside it ── */}
      <section className="card bridge-hero">
        <div className="bh-text">
          <motion.span className="bh-kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
            <span className="pulse-dot" /> Live{s ? ` · ${s.payments_mode === 'razorpay' ? 'Razorpay test mode' : 'test payments'}` : ''}
          </motion.span>
          <motion.h1 className="bh-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1, ease }}>
            {t ? (
              <>
                Agents placed <RollingNumber value={t.orders} /> order{t.orders === 1 ? '' : 's'}.
                <br />
                <span className="bh-title-soft">
                  Your rules stopped <RollingNumber value={t.blocked} />.
                </span>
              </>
            ) : (
              'Loading your store…'
            )}
          </motion.h1>
          <motion.p className="bh-lede" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25, ease }}>
            ChatGPT, Claude and Gemini can shop here.{' '}
            {attention > 0 ? (
              <Link href="/attention" className="bh-link">
                {attention} {attention === 1 ? 'order is' : 'orders are'} waiting on a decision <ArrowUpRight size={15} />
              </Link>
            ) : (
              'Nothing is waiting on you.'
            )}
          </motion.p>
          <motion.div className="hero-actions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4, ease }}>
            <Magnetic>
              <Link className="btn btn-primary btn-lg" href="/try">
                Watch an agent shop
                <span className="btn-arrow" aria-hidden="true">
                  <ArrowRight size={17} />
                  <ArrowRight size={17} />
                </span>
              </Link>
            </Magnetic>
            <Link className="btn btn-lg" href="/connect">
              Connect an agent
            </Link>
          </motion.div>
        </div>
        <div className="bh-figure">
          {s && (
            <BridgeDiagram
              counts={Object.fromEntries(s.by_protocol.map((r) => [r.protocol, r.orders]))}
              stopped={t?.blocked ?? 0}
              paid={t?.paid_orders ?? 0}
            />
          )}
        </div>
      </section>

      <AnimatePresence>
        {attention > 0 && (
          <motion.div className="attention-banner" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ delay: 0.6 }}>
            <span className="attention-icon">
              <Bell size={17} />
            </span>
            <div>
              <strong>
                {attention} order{attention === 1 ? ' is' : 's are'} waiting on a decision
              </strong>
              <span>
                {t?.in_review ?? 0} for you to review · {t?.pending_approval ?? 0} for the shopper to approve
              </span>
            </div>
            <Link className="btn btn-sm" href="/attention">
              Review now <ArrowRight size={15} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <GettingStarted />

      {/* ── 2. Money, in one card ─────────────────────────────────────── */}
      <Reveal className="overview-wrap">
        <motion.section className="card overview" variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } } }}>
          <div className="ov-main">
            <span className="stat-label">Money earned</span>
            <strong className="stat-hero">{t ? <RollingNumber value={t.paid_volume_paise} format={rupees} /> : '—'}</strong>
            <span className="stat-foot">{t ? `From ${t.paid_orders} paid orders. The line shows the last 14 days; hover it for each day.` : ''}</span>
            <div className="ov-chart">
              {s ? (
                <AreaChart
                  height={150}
                  points={s.daily.map((d) => ({
                    label: new Date(d.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
                    value: d.paid_volume_paise,
                    sub: `${d.orders} order${d.orders === 1 ? '' : 's'}`,
                  }))}
                />
              ) : (
                <Skeleton rows={3} />
              )}
            </div>
          </div>
          <div className="ov-side">
            <div className="ov-stat">
              <span className="stat-label">
                <Term tip={GLOSSARY.autoRate}>Handled automatically</Term>
              </span>
              <strong className="stat-big">{t ? <RollingNumber value={autoRate} format={percent} /> : '—'}</strong>
              <span className="stat-foot">Bought within the shopper’s rules, with no one stepping in.</span>
            </div>
            <div className="ov-stat">
              <span className="stat-label">
                <Term tip="Orders blocked by a spending rule or rejected after review. That money never left the shopper’s account.">Spending stopped</Term>
              </span>
              <strong className="stat-big stat-bad">{t ? <RollingNumber value={t.protected_paise} format={rupees} /> : '—'}</strong>
              <span className="stat-foot">{t ? `${t.blocked} order${t.blocked === 1 ? '' : 's'} blocked by the shopper’s rules.` : ''}</span>
            </div>
          </div>
        </motion.section>
      </Reveal>

      {/* ── 3. What just happened, and how it was decided ─────────────── */}
      <Reveal className="grid-main">
        <Card
          title={
            <span className="row-inline">
              <span className="pulse-dot" /> Live activity
            </span>
          }
          subtitle="New orders slide in the moment an agent places them."
          action={
            <Link className="btn btn-ghost btn-sm" href="/orders">
              All orders <ArrowRight size={14} />
            </Link>
          }
          pad={false}
        >
          {!recent.data ? (
            <div className="card-pad">
              <Skeleton rows={6} height={40} />
            </div>
          ) : recent.data.orders.length === 0 ? (
            <EmptyState title="No orders yet" action={<Link className="btn btn-primary btn-sm" href="/try">Run your first agent order</Link>}>
              Orders from AI agents will appear here live.
            </EmptyState>
          ) : (
            <ul className="activity">
              <AnimatePresence initial={false}>
                {recent.data.orders.map((o, i) => (
                  <motion.li
                    key={o.id}
                    layout
                    initial={{ opacity: 0, height: 0, backgroundColor: 'var(--accent-wash)' }}
                    animate={{ opacity: 1, height: 'auto', backgroundColor: 'rgba(0,0,0,0)' }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, backgroundColor: { duration: 2.4, delay: 0.3 } }}
                  >
                    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.05, duration: 0.4, ease }}>
                      <Link href={`/orders/${o.id}`} className="activity-row">
                        <AgentAvatar protocol={o.protocol} />
                        <span className="activity-main">
                          <strong>
                            {o.agent_name} · <span className="tabular">{formatPaise(o.total_paise)}</span>
                          </strong>
                          <small>
                            {o.item_count} item{o.item_count === 1 ? '' : 's'} · {o.summary}
                          </small>
                        </span>
                        <span className="activity-side">
                          <StatusPill status={o.status} size="sm" />
                          <small>{timeAgo(o.created_at)}</small>
                        </span>
                      </Link>
                    </motion.div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>

        <Card title="How orders were decided" subtitle="Hover a slice to see its share.">
          {s ? (
            <Donut
              center={{ value: String(t?.orders ?? 0), label: 'orders' }}
              segments={[
                { label: 'Bought automatically', hint: 'Inside the rules', value: outcome('approve'), color: 'var(--good)' },
                { label: 'Asked the shopper', hint: 'Needed a yes first', value: outcome('needs_approval'), color: 'var(--warn)' },
                { label: 'Flagged for you', hint: 'Looked risky', value: outcome('review'), color: 'var(--info)' },
                { label: 'Blocked', hint: 'Broke a rule', value: outcome('block'), color: 'var(--bad)' },
              ]}
            />
          ) : (
            <Skeleton rows={5} />
          )}
        </Card>
      </Reveal>

      {/* ── 4. Quieter context ───────────────────────────────────────── */}
      <Reveal className="grid-main">
        <Card title="How every agent order works" subtitle="The same four steps, whichever AI sent it.">
          <Pipeline />
        </Card>
        <Card title={<Term tip={GLOSSARY.protocols}>Where orders come from</Term>}>
          {s ? (
            <ul className="channels">
              {(['mcp', 'acp', 'ap2'] as const).map((p, i) => {
                const row = s.by_protocol.find((r) => r.protocol === p);
                const share = t && t.orders ? ((row?.orders ?? 0) / t.orders) * 100 : 0;
                return (
                  <li key={p}>
                    <AgentAvatar protocol={p} size={30} />
                    <span className="channel-main">
                      <span className="row-between">
                        <strong>{PROTOCOL_META[p].agent}</strong>
                        <small className="tabular">{row?.orders ?? 0} orders</small>
                      </span>
                      <span className={`bar bar-${p}`}>
                        <motion.span initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ duration: 1.1, delay: 0.3 + i * 0.12, ease }} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Skeleton />
          )}
          {s && s.low_stock.length > 0 && (
            <div className="low-stock-block">
              <div className="row-between">
                <span className="stat-label row-inline">
                  <Boxes size={14} /> Running low
                </span>
                <Link className="link-quiet" href="/products">
                  Restock →
                </Link>
              </div>
              <ul className="low-stock">
                {s.low_stock.slice(0, 3).map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <b className={p.stock < 5 ? 'text-bad' : 'text-warn'}>{p.stock} left</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </Reveal>
    </>
  );
}
