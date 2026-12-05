import { DEFAULT_DRAND_API_URL } from '@sororand/sdk';

export interface IndexerConfig {
  rpcUrl: string;
  networkPassphrase: string;
  beaconVerifierId: string;
  coordinatorId: string;
  demoRaffleId: string;
  drandApiUrl: string;
  relayerSecretKey: string | null;
  databaseUrl: string;
  port: number;
  pollIntervalMs: number;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

export function loadConfig(): IndexerConfig {
  const relayerRaw = process.env.RELAYER_SECRET_KEY?.trim();
  const relayerSecretKey =
    relayerRaw && !relayerRaw.includes('PLACEHOLDER') ? relayerRaw : null;

  const portRaw = process.env.PORT?.trim() ?? '4000';
  const port = Number.parseInt(portRaw, 10);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid PORT: ${portRaw}`);
  }

  return {
    rpcUrl: process.env.STELLAR_RPC_URL?.trim() || 'https://soroban-testnet.stellar.org',
    networkPassphrase:
      process.env.STELLAR_NETWORK_PASSPHRASE?.trim() || 'Test SDF Network ; September 2015',
    beaconVerifierId: requireEnv('BEACON_VERIFIER_ID'),
    coordinatorId: requireEnv('COORDINATOR_ID'),
    demoRaffleId: process.env.DEMO_RAFFLE_ID?.trim() || '',
    drandApiUrl: process.env.DRAND_API_URL?.trim() || DEFAULT_DRAND_API_URL,
    relayerSecretKey,
    databaseUrl: requireEnv('DATABASE_URL'),
    port,
    pollIntervalMs: Number.parseInt(process.env.POLL_INTERVAL_MS?.trim() ?? '3000', 10),
  };
}
