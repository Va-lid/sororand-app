'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { roundAtTime } from '@sororand/sdk';
import { connectFreighter, submitRandomnessRequest } from '@/lib/sororand';

interface RequestFormProps {
  onSubmitted?: () => void;
}

export function RequestForm({ onSubmitted }: RequestFormProps): React.JSX.Element {
  const [callbackContract, setCallbackContract] = useState('');
  const [round, setRound] = useState(() => String(roundAtTime(Math.floor(Date.now() / 1000) + 15)));
  const [fee, setFee] = useState('10000000');
  const [submitting, setSubmitting] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setTxHash(null);

    try {
      const requester = await connectFreighter();
      const result = await submitRandomnessRequest(
        requester,
        callbackContract.trim(),
        BigInt(round),
        BigInt(fee),
      );
      if (result.status === 'FAILED') {
        throw new Error(`Transaction failed on-chain: ${result.hash}`);
      }
      setTxHash(result.hash);
      onSubmitted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6"
    >
      <h2 className="text-lg font-semibold text-white">Request Randomness</h2>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Callback Contract ID
          </label>
          <input
            type="text"
            required
            placeholder="C..."
            value={callbackContract}
            onChange={(e) => setCallbackContract(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Target drand Round
          </label>
          <input
            type="number"
            required
            min={1}
            value={round}
            onChange={(e) => setRound(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Relayer Fee (stroops)
          </label>
          <input
            type="number"
            required
            min={0}
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Submitting...' : 'Submit Request'}
        </button>
        {txHash && (
          <span className="font-mono text-xs text-emerald-400">
            Submitted: {txHash.slice(0, 14)}...
          </span>
        )}
        {error && <span className="text-xs text-rose-400">{error}</span>}
      </div>
    </form>
  );
}
