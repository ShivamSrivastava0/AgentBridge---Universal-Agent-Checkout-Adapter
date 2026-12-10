/**
 * Serverless entry point (Vercel Functions with Fluid compute).
 *
 * Vercel imports this module and routes every request to the default-exported
 * Express app. The real app is built once per instance (migrations, signing
 * key, demo seed) and reused by later requests on the same instance.
 * For a long-running local server, see local.ts.
 */
import express, { type Express } from 'express';
import { createApp, createContext, seed } from './bootstrap.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

let ready: Promise<Express> | null = null;

function getApp(): Promise<Express> {
  ready ??= (async () => {
    const ctx = await createContext();
    if (env.SEED_DEMO_DATA) await seed(ctx);
    logger.info({ db: ctx.db.kind, payments: ctx.payments.mode }, 'AgentBridge API ready');
    return createApp(ctx);
  })().catch((err) => {
    ready = null; // let the next request retry instead of failing forever
    throw err;
  });
  return ready;
}

const app = express();
app.use((req, res, next) => {
  getApp().then(
    (inner) => inner(req, res, next),
    (err) => {
      logger.error({ err }, 'startup failed');
      res.status(503).json({ error: { code: 'unavailable', message: 'Service is starting up or misconfigured' } });
    },
  );
});

export default app;
