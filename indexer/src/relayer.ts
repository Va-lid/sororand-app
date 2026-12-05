import { Keypair } from '@stellar/stellar-sdk';
import type { Logger } from 'pino';
import type { Pool } from 'pg';
import { DrandClient, SoroRandClient, bytesToHex, roundTime } from '@sororand/sdk';
import { getPendingRequests, markRequestFulfilled } from './db.js';

export class DrandRelayer {
  private readonly relayerKeypair: Keypair;

  constructor(
    private readonly client: SoroRandClient,
    private readonly drand: DrandClient,
    private readonly pool: Pool,
    private readonly logger: Logger,
    relayerSecretKey: string,
  ) {
    this.relayerKeypair = Keypair.fromSecret(relayerSecretKey);
  }

  async processPendingRequests(): Promise<number> {
    const pending = await getPendingRequests(this.pool);
    const nowSec = Math.floor(Date.now() / 1000);
    let fulfilledCount = 0;

    for (const req of pending) {
      const roundNum = Number(req.round);
      if (Number.isFinite(roundNum) && roundTime(roundNum) > nowSec) {
        continue;
      }

      try {
        const signatureBytes = await this.drand.getSignatureBytes(BigInt(req.round));
        const result = await this.client.fulfillRequest(
          this.relayerKeypair,
          BigInt(req.id),
          signatureBytes,
        );

        if (result.status === 'SUCCESS') {
          const randomnessHex = result.returnValue
            ? bytesToHex(result.returnValue)
            : null;
          await markRequestFulfilled(this.pool, BigInt(req.id), randomnessHex, result.hash);
          fulfilledCount += 1;
          this.logger.info(
            { requestId: req.id, round: req.round, txHash: result.hash },
            'Fulfilled randomness request',
          );
        } else {
          this.logger.warn(
            { requestId: req.id, round: req.round, txHash: result.hash },
            'Fulfillment transaction failed on-chain',
          );
        }
      } catch (err) {
        this.logger.error(
          { err, requestId: req.id, round: req.round },
          'Error fulfilling randomness request',
        );
      }
    }

    return fulfilledCount;
  }
}
