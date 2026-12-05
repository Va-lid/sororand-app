import { DrandRound } from './types.js';
import { hexToBytes } from './xdr.js';

export const QUICKNET_CHAIN_HASH =
  '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
export const QUICKNET_GENESIS_TIME = 1692803367;
export const QUICKNET_PERIOD = 3;
export const DEFAULT_DRAND_API_URL = `https://api.drand.sh/${QUICKNET_CHAIN_HASH}`;

/**
 * Validate and normalize a raw drand HTTP JSON payload into a DrandRound.
 */
export function parseDrandRound(payload: unknown): DrandRound {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('Invalid drand payload: expected object');
  }
  const record = payload as Record<string, unknown>;
  const { round, randomness, signature } = record;

  if (typeof round !== 'number' || !Number.isInteger(round) || round < 1) {
    throw new Error(`Invalid drand round number: ${String(round)}`);
  }
  if (typeof randomness !== 'string' || !/^[0-9a-fA-F]{64}$/.test(randomness)) {
    throw new Error('Invalid drand randomness: expected 32-byte hex string');
  }
  if (typeof signature !== 'string' || !/^[0-9a-fA-F]{96}$/.test(signature)) {
    throw new Error('Invalid drand signature: expected 48-byte hex string');
  }

  return {
    round,
    randomness: randomness.toLowerCase(),
    signature: signature.toLowerCase(),
  };
}

/**
 * Compute the drand round number at or before a given Unix timestamp (seconds).
 */
export function roundAtTime(
  unixSeconds: number,
  genesisTime: number = QUICKNET_GENESIS_TIME,
  period: number = QUICKNET_PERIOD,
): number {
  if (unixSeconds < genesisTime) {
    return 1;
  }
  return Math.floor((unixSeconds - genesisTime) / period) + 1;
}

/**
 * Compute the Unix timestamp (seconds) when a given drand round is emitted.
 */
export function roundTime(
  round: number,
  genesisTime: number = QUICKNET_GENESIS_TIME,
  period: number = QUICKNET_PERIOD,
): number {
  if (round < 1) {
    throw new RangeError(`drand round must be >= 1, got ${round}`);
  }
  return genesisTime + (round - 1) * period;
}

/**
 * Lightweight HTTP client for the drand quicknet public API.
 */
export class DrandClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string = DEFAULT_DRAND_API_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async getLatestRound(): Promise<DrandRound> {
    return this.fetchRound(`${this.baseUrl}/public/latest`);
  }

  async getRound(round: number | bigint): Promise<DrandRound> {
    return this.fetchRound(`${this.baseUrl}/public/${round.toString()}`);
  }

  async getSignatureBytes(round: number | bigint): Promise<Uint8Array> {
    const data = await this.getRound(round);
    const bytes = hexToBytes(data.signature);
    if (bytes.length !== 48) {
      throw new Error(`Expected 48-byte G1 signature, got ${bytes.length}`);
    }
    return bytes;
  }

  private async fetchRound(url: string): Promise<DrandRound> {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`drand HTTP ${response.status} from ${url}`);
    }
    const json: unknown = await response.json();
    return parseDrandRound(json);
  }
}
