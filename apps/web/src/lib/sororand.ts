'use client';

import {
  getPublicKey,
  isConnected,
  requestAccess,
  signTransaction,
} from '@stellar/freighter-api';
import {
  SoroRandClient,
  type RaffleData,
  type RandomnessRequest,
  type RequestStatus,
  type TxSubmitResult,
} from '@sororand/sdk';

export interface IndexedRoundDto {
  round: string;
  randomness: string;
  tx_hash: string;
  ledger: number;
  verified_at: string;
}

export interface IndexedRequestDto {
  id: string;
  requester: string;
  callback_contract: string;
  round: string;
  fee: string;
  status: RequestStatus;
  randomness: string | null;
  tx_hash: string;
  fulfilled_tx_hash: string | null;
  created_at: string;
  updated_at: string;
}

const RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE || 'Test SDF Network ; September 2015';
const INDEXER_URL =
  process.env.NEXT_PUBLIC_INDEXER_URL || 'http://localhost:4000';

export function getContractIds(): {
  beaconVerifierId: string;
  coordinatorId: string;
  demoRaffleId: string;
} {
  return {
    beaconVerifierId: process.env.NEXT_PUBLIC_BEACON_VERIFIER_ID || '',
    coordinatorId: process.env.NEXT_PUBLIC_COORDINATOR_ID || '',
    demoRaffleId: process.env.NEXT_PUBLIC_DEMO_RAFFLE_ID || '',
  };
}

export function createWebClient(): SoroRandClient {
  return new SoroRandClient({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    contracts: getContractIds(),
  });
}

export async function connectFreighter(): Promise<string> {
  const connected = await isConnected();
  if (!connected) {
    throw new Error('Freighter wallet extension is not installed or unlocked.');
  }
  const address = await requestAccess();
  if (address) {
    return address;
  }
  const pubkey = await getPublicKey();
  if (!pubkey) {
    throw new Error('Unable to read Freighter public key.');
  }
  return pubkey;
}

export async function getConnectedAddress(): Promise<string | null> {
  const connected = await isConnected();
  if (!connected) return null;
  const pubkey = await getPublicKey();
  return pubkey || null;
}

async function signAndSubmitWithFreighter<T = unknown>(
  client: SoroRandClient,
  unsignedXdr: string,
  signerAddress: string,
): Promise<TxSubmitResult<T>> {
  const signedTxXdr = await signTransaction(unsignedXdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    accountToSign: signerAddress,
  });
  return client.submitSignedXdr<T>(signedTxXdr);
}

export async function fetchIndexedRounds(limit = 50): Promise<IndexedRoundDto[]> {
  const res = await fetch(`${INDEXER_URL}/rounds?limit=${limit}`);
  if (!res.ok) {
    throw new Error(`Indexer /rounds returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { rounds: IndexedRoundDto[] };
  return data.rounds;
}

export async function fetchIndexedRequests(
  status?: RequestStatus,
  limit = 50,
): Promise<IndexedRequestDto[]> {
  const query = status ? `?status=${status}&limit=${limit}` : `?limit=${limit}`;
  const res = await fetch(`${INDEXER_URL}/requests${query}`);
  if (!res.ok) {
    throw new Error(`Indexer /requests returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { requests: IndexedRequestDto[] };
  return data.requests;
}

export async function submitRandomnessRequest(
  requester: string,
  callbackContract: string,
  round: bigint,
  fee: bigint,
): Promise<TxSubmitResult<bigint>> {
  const client = createWebClient();
  const unsignedXdr = await client.prepareRequestRandomness(
    requester,
    callbackContract,
    round,
    fee,
  );
  return signAndSubmitWithFreighter<bigint>(client, unsignedXdr, requester);
}

export async function fetchOnChainRequest(
  requestId: bigint,
): Promise<RandomnessRequest | null> {
  const client = createWebClient();
  return client.getRequest(requestId);
}

export async function fetchRaffle(raffleId: bigint): Promise<RaffleData | null> {
  const client = createWebClient();
  return client.getRaffle(raffleId);
}

export async function submitCreateRaffle(
  creator: string,
  ticketPrice: bigint,
  closeTime: bigint,
  drandRound: bigint,
): Promise<TxSubmitResult<bigint>> {
  const client = createWebClient();
  const unsignedXdr = await client.prepareCreateRaffle(
    creator,
    ticketPrice,
    closeTime,
    drandRound,
  );
  return signAndSubmitWithFreighter<bigint>(client, unsignedXdr, creator);
}

export async function submitEnterRaffle(
  participant: string,
  raffleId: bigint,
): Promise<TxSubmitResult<void>> {
  const client = createWebClient();
  const unsignedXdr = await client.prepareEnterRaffle(participant, raffleId);
  return signAndSubmitWithFreighter<void>(client, unsignedXdr, participant);
}

export async function submitRequestDraw(
  caller: string,
  raffleId: bigint,
  fee: bigint,
): Promise<TxSubmitResult<bigint>> {
  const client = createWebClient();
  const unsignedXdr = await client.prepareRequestDraw(caller, raffleId, fee);
  return signAndSubmitWithFreighter<bigint>(client, unsignedXdr, caller);
}

export async function submitClaimPrize(
  winner: string,
  raffleId: bigint,
): Promise<TxSubmitResult<void>> {
  const client = createWebClient();
  const unsignedXdr = await client.prepareClaimPrize(winner, raffleId);
  return signAndSubmitWithFreighter<void>(client, unsignedXdr, winner);
}
