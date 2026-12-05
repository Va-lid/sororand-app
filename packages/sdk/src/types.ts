export type RequestStatus = 'Pending' | 'Fulfilled' | 'Cancelled';

export interface BeaconConfig {
  admin: string;
  public_key_g2: Uint8Array;
  genesis_time: bigint;
  period: bigint;
  chain_hash: Uint8Array;
}

export interface RandomnessRequest {
  id: bigint;
  requester: string;
  callback_contract: string;
  round: bigint;
  fee: bigint;
  status: RequestStatus;
  randomness: Uint8Array | null;
}

export interface CoordinatorConfig {
  admin: string;
  verifier: string;
  fee_token: string;
  min_fee: bigint;
}

export interface RaffleData {
  id: bigint;
  creator: string;
  ticket_price: bigint;
  close_time: bigint;
  drand_round: bigint;
  request_id: bigint | null;
  participants: string[];
  winner: string | null;
  claimed: boolean;
}

export interface SoroRandContractIds {
  beaconVerifierId: string;
  coordinatorId: string;
  demoRaffleId: string;
}

export interface SoroRandClientConfig {
  rpcUrl: string;
  networkPassphrase: string;
  contracts: SoroRandContractIds;
}

export interface TxSubmitResult<T = unknown> {
  hash: string;
  status: 'SUCCESS' | 'FAILED';
  returnValue?: T;
}

export interface DrandRound {
  round: number;
  randomness: string;
  signature: string;
}
