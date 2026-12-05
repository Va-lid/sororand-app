import { scValToNative } from '@stellar/stellar-sdk';
import type { Logger } from 'pino';
import type { Pool } from 'pg';
import { SoroRandClient, bytesToHex } from '@sororand/sdk';
import {
  getCursor,
  markRequestCancelled,
  markRequestFulfilled,
  setCursor,
  upsertRequest,
  upsertRound,
} from './db.js';

const CURSOR_KEY = 'soroban_events_cursor';
const LEDGER_KEY = 'soroban_events_ledger';

function decodeTopicString(val: unknown): string {
  if (typeof val === 'string') return val;
  return String(val);
}

function decodeTopicBigInt(val: unknown): bigint {
  if (typeof val === 'bigint') return val;
  if (typeof val === 'number') return BigInt(val);
  if (typeof val === 'string') return BigInt(val);
  throw new Error(`Expected bigint-compatible topic value, got ${typeof val}`);
}

export class EventPoller {
  constructor(
    private readonly client: SoroRandClient,
    private readonly pool: Pool,
    private readonly logger: Logger,
  ) {}

  async pollOnce(): Promise<number> {
    const savedCursor = await getCursor(this.pool, CURSOR_KEY);
    const contractIds = [
      this.client.contracts.beaconVerifierId,
      this.client.contracts.coordinatorId,
    ];

    let startLedger: number | undefined;
    if (!savedCursor) {
      const savedLedger = await getCursor(this.pool, LEDGER_KEY);
      if (savedLedger) {
        startLedger = Number.parseInt(savedLedger, 10);
      } else {
        const latest = await this.client.server.getLatestLedger();
        startLedger = Math.max(1, latest.sequence - 100);
      }
    }

    const response = await this.client.server.getEvents(
      savedCursor
        ? {
            cursor: savedCursor,
            filters: [{ type: 'contract', contractIds }],
            limit: 100,
          }
        : {
            startLedger: startLedger ?? 1,
            filters: [{ type: 'contract', contractIds }],
            limit: 100,
          },
    );

    let processed = 0;
    for (const event of response.events) {
      try {
        await this.handleEvent(event);
        processed += 1;
      } catch (err) {
        this.logger.error({ err, eventId: event.id }, 'Failed to process Soroban event');
      }
    }

    if (response.cursor) {
      await setCursor(this.pool, CURSOR_KEY, response.cursor);
    }
    if (response.latestLedger) {
      await setCursor(this.pool, LEDGER_KEY, String(response.latestLedger));
    }

    return processed;
  }

  private async handleEvent(event: {
    id: string;
    ledger: number;
    txHash: string;
    topic: Array<Parameters<typeof scValToNative>[0]>;
    value: Parameters<typeof scValToNative>[0];
  }): Promise<void> {
    if (event.topic.length < 2) {
      return;
    }

    const topic0 = decodeTopicString(scValToNative(event.topic[0]!));
    const topic1 = decodeTopicBigInt(scValToNative(event.topic[1]!));

    switch (topic0) {
      case 'round_verified': {
        const rawValue = scValToNative(event.value) as unknown;
        if (!(rawValue instanceof Uint8Array)) {
          this.logger.warn({ eventId: event.id }, 'Unexpected round_verified payload');
          return;
        }
        await upsertRound(
          this.pool,
          topic1,
          bytesToHex(rawValue),
          event.txHash,
          event.ledger,
        );
        this.logger.info({ round: topic1.toString(), txHash: event.txHash }, 'Indexed round_verified');
        break;
      }

      case 'rand_requested': {
        const req = await this.client.getRequest(topic1);
        if (!req) {
          this.logger.warn({ requestId: topic1.toString() }, 'Request not found on-chain');
          return;
        }
        await upsertRequest(this.pool, {
          id: req.id,
          requester: req.requester,
          callbackContract: req.callback_contract,
          round: req.round,
          fee: req.fee,
          txHash: event.txHash,
        });
        this.logger.info({ requestId: topic1.toString(), round: req.round.toString() }, 'Indexed rand_requested');
        break;
      }

      case 'rand_fulfilled': {
        const req = await this.client.getRequest(topic1);
        const randomnessHex = req?.randomness ? bytesToHex(req.randomness) : null;
        await markRequestFulfilled(this.pool, topic1, randomnessHex, event.txHash);
        this.logger.info({ requestId: topic1.toString(), txHash: event.txHash }, 'Indexed rand_fulfilled');
        break;
      }

      case 'rand_cancelled': {
        await markRequestCancelled(this.pool, topic1);
        this.logger.info({ requestId: topic1.toString() }, 'Indexed rand_cancelled');
        break;
      }

      default:
        break;
    }
  }
}
