import type { IncomingMessage, ServerResponse } from 'node:http';
import Fastify, { type FastifyInstance, type RawServerDefault } from 'fastify';
import type { Logger } from 'pino';
import type { Pool } from 'pg';
import type { RequestStatus } from '@sororand/sdk';
import { listRequests, listRounds } from './db.js';

function parseLimit(raw: string | undefined, fallback = 50): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, 200);
}

function parseOffset(raw: string | undefined): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

function parseStatusFilter(raw: string | undefined): RequestStatus | undefined {
  if (raw === 'Pending' || raw === 'Fulfilled' || raw === 'Cancelled') {
    return raw;
  }
  return undefined;
}

export function buildApiServer(
  pool: Pool,
  logger: Logger,
): FastifyInstance<RawServerDefault, IncomingMessage, ServerResponse, Logger> {
  const app = Fastify({ loggerInstance: logger });

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('Access-Control-Allow-Origin', '*');
    reply.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type');
    return payload;
  });

  app.options('*', async (_request, reply) => {
    return reply.code(204).send();
  });

  app.get('/health', async (_request, reply) => {
    try {
      await pool.query('SELECT 1');
      return reply.send({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
    } catch (err) {
      logger.error({ err }, 'Database health check failed');
      return reply.code(503).send({ status: 'degraded', db: 'disconnected' });
    }
  });

  app.get<{
    Querystring: { limit?: string; offset?: string };
  }>('/rounds', async (request) => {
    const limit = parseLimit(request.query.limit);
    const offset = parseOffset(request.query.offset);
    const rounds = await listRounds(pool, limit, offset);
    return { rounds, count: rounds.length };
  });

  app.get<{
    Querystring: { status?: string; limit?: string; offset?: string };
  }>('/requests', async (request) => {
    const status = parseStatusFilter(request.query.status);
    const limit = parseLimit(request.query.limit);
    const offset = parseOffset(request.query.offset);
    const requests = await listRequests(pool, status, limit, offset);
    return { requests, count: requests.length };
  });

  return app;
}
