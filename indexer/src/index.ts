import pino from 'pino';
import { DrandClient, SoroRandClient } from '@sororand/sdk';
import { buildApiServer } from './api.js';
import { loadConfig } from './config.js';
import { createPool, initSchema } from './db.js';
import { EventPoller } from './poller.js';
import { DrandRelayer } from './relayer.js';

export async function main(): Promise<void> {
  const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });
  const config = loadConfig();

  const pool = createPool(config.databaseUrl);
  await initSchema(pool);
  logger.info('PostgreSQL schema initialized');

  const client = new SoroRandClient({
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    contracts: {
      beaconVerifierId: config.beaconVerifierId,
      coordinatorId: config.coordinatorId,
      demoRaffleId: config.demoRaffleId,
    },
  });

  const drand = new DrandClient(config.drandApiUrl);
  const poller = new EventPoller(client, pool, logger);
  const relayer = config.relayerSecretKey
    ? new DrandRelayer(client, drand, pool, logger, config.relayerSecretKey)
    : null;

  if (!relayer) {
    logger.warn('RELAYER_SECRET_KEY not configured; running in read-only indexer mode');
  }

  let running = true;
  const tick = async (): Promise<void> => {
    while (running) {
      try {
        await poller.pollOnce();
        if (relayer) {
          await relayer.processPendingRequests();
        }
      } catch (err) {
        logger.error({ err }, 'Indexer/relayer loop error');
      }
      await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
    }
  };

  void tick();

  const api = buildApiServer(pool, logger);
  await api.listen({ port: config.port, host: '0.0.0.0' });
  logger.info({ port: config.port }, 'SoroRand indexer API listening');

  const shutdown = async (): Promise<void> => {
    running = false;
    await api.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

void main().catch((err: unknown) => {
  const logger = pino({ level: 'error' });
  logger.fatal({ err }, 'Fatal indexer startup error');
  process.exit(1);
});
