import { Pool } from 'pg';
import type { RequestStatus } from '@sororand/sdk';

export interface IndexedRound {
  round: string;
  randomness: string;
  tx_hash: string;
  ledger: number;
  verified_at: string;
}

export interface IndexedRequest {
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

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS rounds (
  round BIGINT PRIMARY KEY,
  randomness TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  ledger BIGINT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS requests (
  id BIGINT PRIMARY KEY,
  requester TEXT NOT NULL,
  callback_contract TEXT NOT NULL,
  round BIGINT NOT NULL,
  fee NUMERIC(39, 0) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Fulfilled', 'Cancelled')),
  randomness TEXT,
  tx_hash TEXT NOT NULL,
  fulfilled_tx_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requests_status_round ON requests (status, round);

CREATE TABLE IF NOT EXISTS cursor_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

export async function initSchema(pool: Pool): Promise<void> {
  await pool.query(SCHEMA_SQL);
}

export async function upsertRound(
  pool: Pool,
  round: bigint,
  randomness: string,
  txHash: string,
  ledger: number,
): Promise<void> {
  await pool.query(
    `INSERT INTO rounds (round, randomness, tx_hash, ledger)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (round) DO UPDATE
       SET randomness = EXCLUDED.randomness,
           tx_hash = EXCLUDED.tx_hash,
           ledger = EXCLUDED.ledger`,
    [round.toString(), randomness, txHash, ledger],
  );
}

export async function upsertRequest(
  pool: Pool,
  input: {
    id: bigint;
    requester: string;
    callbackContract: string;
    round: bigint;
    fee: bigint;
    txHash: string;
  },
): Promise<void> {
  await pool.query(
    `INSERT INTO requests (id, requester, callback_contract, round, fee, status, tx_hash)
     VALUES ($1, $2, $3, $4, $5, 'Pending', $6)
     ON CONFLICT (id) DO NOTHING`,
    [
      input.id.toString(),
      input.requester,
      input.callbackContract,
      input.round.toString(),
      input.fee.toString(),
      input.txHash,
    ],
  );
}

export async function markRequestFulfilled(
  pool: Pool,
  id: bigint,
  randomness: string | null,
  fulfilledTxHash: string,
): Promise<void> {
  await pool.query(
    `UPDATE requests
     SET status = 'Fulfilled',
         randomness = COALESCE($2, randomness),
         fulfilled_tx_hash = $3,
         updated_at = NOW()
     WHERE id = $1`,
    [id.toString(), randomness, fulfilledTxHash],
  );
}

export async function markRequestCancelled(pool: Pool, id: bigint): Promise<void> {
  await pool.query(
    `UPDATE requests
     SET status = 'Cancelled',
         updated_at = NOW()
     WHERE id = $1`,
    [id.toString()],
  );
}

export async function listRounds(pool: Pool, limit = 50, offset = 0): Promise<IndexedRound[]> {
  const res = await pool.query<IndexedRound>(
    `SELECT round::text, randomness, tx_hash, ledger::int, verified_at::text
     FROM rounds
     ORDER BY round DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return res.rows;
}

export async function listRequests(
  pool: Pool,
  status?: RequestStatus,
  limit = 50,
  offset = 0,
): Promise<IndexedRequest[]> {
  if (status) {
    const res = await pool.query<IndexedRequest>(
      `SELECT id::text, requester, callback_contract, round::text, fee::text,
              status, randomness, tx_hash, fulfilled_tx_hash,
              created_at::text, updated_at::text
       FROM requests
       WHERE status = $1
       ORDER BY id DESC
       LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );
    return res.rows;
  }

  const res = await pool.query<IndexedRequest>(
    `SELECT id::text, requester, callback_contract, round::text, fee::text,
            status, randomness, tx_hash, fulfilled_tx_hash,
            created_at::text, updated_at::text
     FROM requests
     ORDER BY id DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return res.rows;
}

export async function getPendingRequests(pool: Pool): Promise<IndexedRequest[]> {
  const res = await pool.query<IndexedRequest>(
    `SELECT id::text, requester, callback_contract, round::text, fee::text,
            status, randomness, tx_hash, fulfilled_tx_hash,
            created_at::text, updated_at::text
     FROM requests
     WHERE status = 'Pending'
     ORDER BY id ASC`,
  );
  return res.rows;
}

export async function getCursor(pool: Pool, key: string): Promise<string | null> {
  const res = await pool.query<{ value: string }>(
    `SELECT value FROM cursor_state WHERE key = $1`,
    [key],
  );
  return res.rows[0]?.value ?? null;
}

export async function setCursor(pool: Pool, key: string, value: string): Promise<void> {
  await pool.query(
    `INSERT INTO cursor_state (key, value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_at = NOW()`,
    [key, value],
  );
}
