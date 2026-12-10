import type { Queryable } from '../db/client.js';
import { logger } from './logger.js';

export interface DomainEvent {
  type: string;
  order_id?: string;
  status?: string;
  protocol?: string;
  at: string;
  data?: Record<string, unknown>;
}

export interface FeedEvent extends DomainEvent {
  id: number;
}

/**
 * Durable event log that feeds the console's live updates.
 *
 * Events are rows in `activity_log`, read back with a cursor
 * (`id > after`). Unlike an in-memory pub/sub or a long-lived SSE stream,
 * this works when the API runs as many short-lived serverless instances:
 * any instance can write, and any instance can answer the next poll.
 */
export class EventBus {
  constructor(private readonly db: Queryable) {}

  async publish(event: Omit<DomainEvent, 'at'>): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO activity_log (type, order_id, status, protocol, data) VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [event.type, event.order_id ?? null, event.status ?? null, event.protocol ?? null, JSON.stringify(event.data ?? {})],
      );
    } catch (err) {
      // Live updates are best-effort; never fail a checkout because of them.
      logger.warn({ err, type: event.type }, 'events: could not record activity');
    }
  }

  /** Events after `after`, oldest first. Without a cursor, returns only the current cursor. */
  async since(after: number | null, limit = 100): Promise<{ cursor: number; events: FeedEvent[] }> {
    if (after === null) {
      const [row] = await this.db.query<{ max: number | null }>('SELECT max(id)::int AS max FROM activity_log');
      return { cursor: row?.max ?? 0, events: [] };
    }
    const rows = await this.db.query<{ id: number; type: string; order_id: string | null; status: string | null; protocol: string | null; data: Record<string, unknown>; created_at: Date }>(
      `SELECT id::int AS id, type, order_id, status, protocol, data, created_at FROM activity_log WHERE id > $1 ORDER BY id LIMIT $2`,
      [after, limit],
    );
    const events = rows.map((r) => ({
      id: r.id,
      type: r.type,
      ...(r.order_id ? { order_id: r.order_id } : {}),
      ...(r.status ? { status: r.status } : {}),
      ...(r.protocol ? { protocol: r.protocol } : {}),
      data: r.data,
      at: new Date(r.created_at).toISOString(),
    }));
    return { cursor: events.at(-1)?.id ?? after, events };
  }
}
