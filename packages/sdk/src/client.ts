import {
  Account,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import {
  BeaconConfig,
  CoordinatorConfig,
  RaffleData,
  RandomnessRequest,
  RequestStatus,
  SoroRandClientConfig,
  SoroRandContractIds,
  TxSubmitResult,
} from './types.js';
import { toAddress, toBytes48, toI128, toU64 } from './xdr.js';

const READ_ONLY_SOURCE = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
const DEFAULT_POLL_INTERVAL_MS = 1500;
const DEFAULT_MAX_POLL_ATTEMPTS = 30;

function toBigInt(val: unknown): bigint {
  if (typeof val === 'bigint') return val;
  if (typeof val === 'number') return BigInt(val);
  if (typeof val === 'string') return BigInt(val);
  throw new Error(`Expected numeric value, got ${typeof val}`);
}

function toOptionalBigInt(val: unknown): bigint | null {
  if (val === null || val === undefined) return null;
  return toBigInt(val);
}

function toBytes(val: unknown): Uint8Array {
  if (val instanceof Uint8Array) return new Uint8Array(val);
  throw new Error(`Expected Uint8Array/Buffer, got ${typeof val}`);
}

function toOptionalBytes(val: unknown): Uint8Array | null {
  if (val === null || val === undefined) return null;
  return toBytes(val);
}

function toStringVal(val: unknown): string {
  if (typeof val === 'string') return val;
  throw new Error(`Expected string, got ${typeof val}`);
}

function toOptionalString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  return toStringVal(val);
}

function parseRequestStatus(val: unknown): RequestStatus {
  const candidate = Array.isArray(val)
    ? val[0]
    : typeof val === 'object' && val !== null && 'tag' in val
      ? (val as { tag: unknown }).tag
      : val;

  if (candidate === 'Pending' || candidate === 'Fulfilled' || candidate === 'Cancelled') {
    return candidate;
  }
  throw new Error(`Unknown RequestStatus variant: ${String(candidate)}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SoroRandClient {
  public readonly server: rpc.Server;
  public readonly networkPassphrase: string;
  public readonly contracts: SoroRandContractIds;

  constructor(config: SoroRandClientConfig) {
    this.server = new rpc.Server(config.rpcUrl, {
      allowHttp: config.rpcUrl.startsWith('http://'),
    });
    this.networkPassphrase = config.networkPassphrase;
    this.contracts = config.contracts;
  }

  // ---------------------------------------------------------------------------
  // Core Soroban RPC Read / Prepare / Write Helpers
  // ---------------------------------------------------------------------------

  async simulateRead<T = unknown>(
    contractId: string,
    method: string,
    args: xdr.ScVal[] = [],
  ): Promise<T> {
    const contract = new Contract(contractId);
    const dummyAccount = new Account(READ_ONLY_SOURCE, '0');
    const tx = new TransactionBuilder(dummyAccount, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Simulation failed for ${method}: ${sim.error}`);
    }
    if (!sim.result) {
      throw new Error(`Simulation returned no result for ${method}`);
    }
    return scValToNative(sim.result.retval) as T;
  }

  async prepareContractCall(
    sourceAddress: string,
    contractId: string,
    method: string,
    args: xdr.ScVal[] = [],
  ): Promise<string> {
    const account = await this.server.getAccount(sourceAddress);
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();

    const prepared = await this.server.prepareTransaction(tx);
    return prepared.toXDR();
  }

  async submitSignedXdr<T = unknown>(signedXdr: string): Promise<TxSubmitResult<T>> {
    const tx = TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
    const sendResp = await this.server.sendTransaction(tx);

    if (sendResp.status === 'ERROR') {
      throw new Error(
        `Transaction submission rejected: ${sendResp.errorResult?.toXDR('base64') ?? 'unknown error'}`,
      );
    }

    return this.pollTransaction<T>(sendResp.hash);
  }

  async invokeWithKeypair<T = unknown>(
    signer: Keypair,
    contractId: string,
    method: string,
    args: xdr.ScVal[] = [],
  ): Promise<TxSubmitResult<T>> {
    const account = await this.server.getAccount(signer.publicKey());
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();

    const prepared = await this.server.prepareTransaction(tx);
    prepared.sign(signer);
    return this.submitSignedXdr<T>(prepared.toXDR());
  }

  private async pollTransaction<T = unknown>(hash: string): Promise<TxSubmitResult<T>> {
    for (let attempt = 0; attempt < DEFAULT_MAX_POLL_ATTEMPTS; attempt += 1) {
      const txResp = await this.server.getTransaction(hash);
      if (txResp.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        const returnValue = txResp.returnValue
          ? (scValToNative(txResp.returnValue) as T)
          : undefined;
        return { hash, status: 'SUCCESS', returnValue };
      }
      if (txResp.status === rpc.Api.GetTransactionStatus.FAILED) {
        return { hash, status: 'FAILED' };
      }
      await sleep(DEFAULT_POLL_INTERVAL_MS);
    }
    throw new Error(`Timed out waiting for transaction ${hash}`);
  }

  // ---------------------------------------------------------------------------
  // beacon_verifier
  // ---------------------------------------------------------------------------

  async getRound(round: number | bigint): Promise<Uint8Array | null> {
    const raw = await this.simulateRead<unknown>(
      this.contracts.beaconVerifierId,
      'get_round',
      [toU64(round)],
    );
    return toOptionalBytes(raw);
  }

  async getBeaconConfig(): Promise<BeaconConfig> {
    const raw = await this.simulateRead<Record<string, unknown>>(
      this.contracts.beaconVerifierId,
      'get_config',
    );
    return {
      admin: toStringVal(raw.admin),
      public_key_g2: toBytes(raw.public_key_g2),
      genesis_time: toBigInt(raw.genesis_time),
      period: toBigInt(raw.period),
      chain_hash: toBytes(raw.chain_hash),
    };
  }

  async prepareVerifyAndStore(
    sourceAddress: string,
    round: number | bigint,
    signatureG1: string | Uint8Array,
  ): Promise<string> {
    return this.prepareContractCall(
      sourceAddress,
      this.contracts.beaconVerifierId,
      'verify_and_store',
      [toU64(round), toBytes48(signatureG1)],
    );
  }

  async verifyAndStore(
    relayer: Keypair,
    round: number | bigint,
    signatureG1: string | Uint8Array,
  ): Promise<TxSubmitResult<Uint8Array>> {
    return this.invokeWithKeypair<Uint8Array>(
      relayer,
      this.contracts.beaconVerifierId,
      'verify_and_store',
      [toU64(round), toBytes48(signatureG1)],
    );
  }

  // ---------------------------------------------------------------------------
  // coordinator
  // ---------------------------------------------------------------------------

  async getRequest(requestId: number | bigint): Promise<RandomnessRequest | null> {
    const raw = await this.simulateRead<Record<string, unknown> | null>(
      this.contracts.coordinatorId,
      'get_request',
      [toU64(requestId)],
    );
    if (!raw) return null;
    return {
      id: toBigInt(raw.id),
      requester: toStringVal(raw.requester),
      callback_contract: toStringVal(raw.callback_contract),
      round: toBigInt(raw.round),
      fee: toBigInt(raw.fee),
      status: parseRequestStatus(raw.status),
      randomness: toOptionalBytes(raw.randomness),
    };
  }

  async getCoordinatorConfig(): Promise<CoordinatorConfig> {
    const raw = await this.simulateRead<Record<string, unknown>>(
      this.contracts.coordinatorId,
      'get_config',
    );
    return {
      admin: toStringVal(raw.admin),
      verifier: toStringVal(raw.verifier),
      fee_token: toStringVal(raw.fee_token),
      min_fee: toBigInt(raw.min_fee),
    };
  }

  async prepareRequestRandomness(
    requester: string,
    callbackContract: string,
    round: number | bigint,
    fee: bigint,
  ): Promise<string> {
    return this.prepareContractCall(
      requester,
      this.contracts.coordinatorId,
      'request_randomness',
      [toAddress(requester), toAddress(callbackContract), toU64(round), toI128(fee)],
    );
  }

  async requestRandomness(
    requester: Keypair,
    callbackContract: string,
    round: number | bigint,
    fee: bigint,
  ): Promise<TxSubmitResult<bigint>> {
    return this.invokeWithKeypair<bigint>(
      requester,
      this.contracts.coordinatorId,
      'request_randomness',
      [toAddress(requester.publicKey()), toAddress(callbackContract), toU64(round), toI128(fee)],
    );
  }

  async fulfillRequest(
    relayer: Keypair,
    requestId: number | bigint,
    signatureG1: string | Uint8Array,
  ): Promise<TxSubmitResult<Uint8Array>> {
    return this.invokeWithKeypair<Uint8Array>(
      relayer,
      this.contracts.coordinatorId,
      'fulfill_request',
      [toAddress(relayer.publicKey()), toU64(requestId), toBytes48(signatureG1)],
    );
  }

  async prepareCancelRequest(requester: string, requestId: number | bigint): Promise<string> {
    return this.prepareContractCall(
      requester,
      this.contracts.coordinatorId,
      'cancel_request',
      [toAddress(requester), toU64(requestId)],
    );
  }

  async cancelRequest(
    requester: Keypair,
    requestId: number | bigint,
  ): Promise<TxSubmitResult<void>> {
    return this.invokeWithKeypair<void>(
      requester,
      this.contracts.coordinatorId,
      'cancel_request',
      [toAddress(requester.publicKey()), toU64(requestId)],
    );
  }

  // ---------------------------------------------------------------------------
  // demo_raffle
  // ---------------------------------------------------------------------------

  async getRaffle(raffleId: number | bigint): Promise<RaffleData | null> {
    const raw = await this.simulateRead<Record<string, unknown> | null>(
      this.contracts.demoRaffleId,
      'get_raffle',
      [toU64(raffleId)],
    );
    if (!raw) return null;
    const participantsRaw = Array.isArray(raw.participants) ? raw.participants : [];
    return {
      id: toBigInt(raw.id),
      creator: toStringVal(raw.creator),
      ticket_price: toBigInt(raw.ticket_price),
      close_time: toBigInt(raw.close_time),
      drand_round: toBigInt(raw.drand_round),
      request_id: toOptionalBigInt(raw.request_id),
      participants: participantsRaw.map((p) => toStringVal(p)),
      winner: toOptionalString(raw.winner),
      claimed: Boolean(raw.claimed),
    };
  }

  async prepareCreateRaffle(
    creator: string,
    ticketPrice: bigint,
    closeTime: number | bigint,
    drandRound: number | bigint,
  ): Promise<string> {
    return this.prepareContractCall(
      creator,
      this.contracts.demoRaffleId,
      'create_raffle',
      [toAddress(creator), toI128(ticketPrice), toU64(closeTime), toU64(drandRound)],
    );
  }

  async prepareEnterRaffle(participant: string, raffleId: number | bigint): Promise<string> {
    return this.prepareContractCall(
      participant,
      this.contracts.demoRaffleId,
      'enter',
      [toAddress(participant), toU64(raffleId)],
    );
  }

  async prepareRequestDraw(
    caller: string,
    raffleId: number | bigint,
    fee: bigint,
  ): Promise<string> {
    return this.prepareContractCall(
      caller,
      this.contracts.demoRaffleId,
      'request_draw',
      [toAddress(caller), toU64(raffleId), toI128(fee)],
    );
  }

  async prepareClaimPrize(winner: string, raffleId: number | bigint): Promise<string> {
    return this.prepareContractCall(
      winner,
      this.contracts.demoRaffleId,
      'claim_prize',
      [toAddress(winner), toU64(raffleId)],
    );
  }
}
