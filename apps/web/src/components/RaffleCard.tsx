'use client';

import { useState } from 'react';
import { Award, Dices, Ticket } from 'lucide-react';
import type { RaffleData } from '@sororand/sdk';
import {
  connectFreighter,
  submitClaimPrize,
  submitEnterRaffle,
  submitRequestDraw,
} from '@/lib/sororand';

interface RaffleCardProps {
  raffle: RaffleData;
  onUpdated?: () => void;
}

export function RaffleCard({ raffle, onUpdated }: RaffleCardProps): React.JSX.Element {
  const [fee, setFee] = useState('10000000');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runAction(
    label: string,
    fn: (address: string) => Promise<{ hash: string; status: 'SUCCESS' | 'FAILED' }>,
  ): Promise<void> {
    setBusyAction(label);
    setError(null);
    setMessage(null);
    try {
      const address = await connectFreighter();
      const result = await fn(address);
      if (result.status === 'FAILED') {
        throw new Error(`Transaction failed: ${result.hash}`);
      }
      setMessage(`${label} confirmed (${result.hash.slice(0, 12)}...)`);
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${label} failed`);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Raffle #{raffle.id.toString()}</h2>
          <p className="font-mono text-xs text-zinc-400">
            Creator: {raffle.creator.slice(0, 8)}...{raffle.creator.slice(-6)}
          </p>
        </div>
        <span className="rounded-full border border-zinc-700 bg-zinc-800 px-3 py-1 font-mono text-xs text-zinc-200">
          drand round #{raffle.drand_round.toString()}
        </span>
      </div>

      <div className="grid gap-4 text-sm sm:grid-cols-3">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          <div className="text-xs text-zinc-400">Ticket Price (stroops)</div>
          <div className="mt-1 font-mono font-medium text-white">
            {raffle.ticket_price.toString()}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          <div className="text-xs text-zinc-400">Participants</div>
          <div className="mt-1 font-mono font-medium text-white">
            {raffle.participants.length}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          <div className="text-xs text-zinc-400">Winner</div>
          <div className="mt-1 font-mono text-xs text-emerald-400">
            {raffle.winner
              ? `${raffle.winner.slice(0, 8)}...${raffle.winner.slice(-6)}`
              : 'Not drawn yet'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busyAction !== null || raffle.winner !== null}
          onClick={() =>
            void runAction('Enter Raffle', (addr) => submitEnterRaffle(addr, raffle.id))
          }
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <Ticket className="h-4 w-4" />
          {busyAction === 'Enter Raffle' ? 'Entering...' : 'Enter Raffle'}
        </button>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            aria-label="Draw fee"
            className="w-32 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-white"
          />
          <button
            type="button"
            disabled={busyAction !== null || raffle.request_id !== null}
            onClick={() =>
              void runAction('Request Draw', (addr) =>
                submitRequestDraw(addr, raffle.id, BigInt(fee)),
              )
            }
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-sm font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
          >
            <Dices className="h-4 w-4" />
            {busyAction === 'Request Draw' ? 'Requesting...' : 'Request Draw'}
          </button>
        </div>

        <button
          type="button"
          disabled={busyAction !== null || !raffle.winner || raffle.claimed}
          onClick={() =>
            void runAction('Claim Prize', (addr) => submitClaimPrize(addr, raffle.id))
          }
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
        >
          <Award className="h-4 w-4" />
          {raffle.claimed ? 'Claimed' : busyAction === 'Claim Prize' ? 'Claiming...' : 'Claim Prize'}
        </button>
      </div>

      {message && <div className="text-xs text-emerald-400">{message}</div>}
      {error && <div className="text-xs text-rose-400">{error}</div>}
    </div>
  );
}
