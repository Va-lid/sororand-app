'use client';

import { useCallback, useState } from 'react';
import { PlusCircle, Search } from 'lucide-react';
import { roundAtTime, type RaffleData } from '@sororand/sdk';
import { RaffleCard } from '@/components/RaffleCard';
import { connectFreighter, fetchRaffle, submitCreateRaffle } from '@/lib/sororand';

export default function RafflePage(): React.JSX.Element {
  const [raffleIdInput, setRaffleIdInput] = useState('1');
  const [raffle, setRaffle] = useState<RaffleData | null>(null);
  const [loadingRaffle, setLoadingRaffle] = useState(false);

  const [ticketPrice, setTicketPrice] = useState('10000000');
  const [closeSecondsOffset, setCloseSecondsOffset] = useState('120');
  const [creating, setCreating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRaffle = useCallback(async (idStr: string) => {
    setLoadingRaffle(true);
    setError(null);
    try {
      const data = await fetchRaffle(BigInt(idStr));
      setRaffle(data);
      if (!data) {
        setError(`Raffle #${idStr} not found on-chain.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load raffle');
    } finally {
      setLoadingRaffle(false);
    }
  }, []);

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setStatusMsg(null);
    try {
      const creator = await connectFreighter();
      const closeTime = Math.floor(Date.now() / 1000) + Number.parseInt(closeSecondsOffset, 10);
      const targetRound = roundAtTime(closeTime + 6);
      const res = await submitCreateRaffle(
        creator,
        BigInt(ticketPrice),
        BigInt(closeTime),
        BigInt(targetRound),
      );
      if (res.status === 'FAILED') {
        throw new Error(`Create raffle failed: ${res.hash}`);
      }
      const createdId = res.returnValue?.toString() ?? '1';
      setRaffleIdInput(createdId);
      setStatusMsg(`Created raffle #${createdId} (${res.hash.slice(0, 12)}...)`);
      await loadRaffle(createdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create raffle');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Demo Raffle</h1>
        <p className="text-sm text-zinc-400">
          End-to-end verifiable consumer contract powered by SoroRand coordinator callbacks.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6"
      >
        <h2 className="text-lg font-semibold text-white">Create New Raffle</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Ticket Price (stroops)
            </label>
            <input
              type="number"
              required
              min={1}
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Closes In (seconds from now)
            </label>
            <input
              type="number"
              required
              min={15}
              value={closeSecondsOffset}
              onChange={(e) => setCloseSecondsOffset(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <PlusCircle className="h-4 w-4" />
          {creating ? 'Creating...' : 'Create Raffle'}
        </button>
        {statusMsg && <p className="text-xs text-emerald-400">{statusMsg}</p>}
      </form>

      <div className="flex items-center gap-3">
        <input
          type="number"
          min={1}
          value={raffleIdInput}
          onChange={(e) => setRaffleIdInput(e.target.value)}
          className="w-40 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
          placeholder="Raffle ID"
        />
        <button
          type="button"
          disabled={loadingRaffle}
          onClick={() => void loadRaffle(raffleIdInput)}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-200 hover:border-zinc-600 disabled:opacity-50"
        >
          <Search className="h-4 w-4" />
          {loadingRaffle ? 'Loading...' : 'Load Raffle'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {raffle && <RaffleCard raffle={raffle} onUpdated={() => void loadRaffle(raffle.id.toString())} />}
    </div>
  );
}
