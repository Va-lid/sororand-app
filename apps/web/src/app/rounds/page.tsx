'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { RoundTable } from '@/components/RoundTable';
import { fetchIndexedRounds, type IndexedRoundDto } from '@/lib/sororand';

export default function RoundsPage(): React.JSX.Element {
  const [rounds, setRounds] = useState<IndexedRoundDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRounds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIndexedRounds(50);
      setRounds(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verified rounds');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRounds();
  }, [loadRounds]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Verified drand Rounds</h1>
          <p className="text-sm text-zinc-400">
            Quicknet rounds verified on-chain by beacon_verifier.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRounds()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 hover:border-zinc-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <RoundTable rounds={rounds} />
    </div>
  );
}
