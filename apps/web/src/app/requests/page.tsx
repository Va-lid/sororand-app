'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { RequestForm } from '@/components/RequestForm';
import { fetchIndexedRequests, type IndexedRequestDto } from '@/lib/sororand';

function statusBadgeClass(status: IndexedRequestDto['status']): string {
  switch (status) {
    case 'Fulfilled':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    case 'Cancelled':
      return 'border-zinc-600 bg-zinc-800 text-zinc-400';
    case 'Pending':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  }
}

export default function RequestsPage(): React.JSX.Element {
  const [requests, setRequests] = useState<IndexedRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIndexedRequests(undefined, 50);
      setRequests(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Randomness Requests</h1>
          <p className="text-sm text-zinc-400">
            Create coordinator requests and monitor relayer fulfillment status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 hover:border-zinc-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <RequestForm onSubmitted={() => void loadRequests()} />

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Round</th>
              <th className="px-4 py-3">Callback</th>
              <th className="px-4 py-3">Randomness</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {requests.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                  No randomness requests indexed yet.
                </td>
              </tr>
            ) : (
              requests.map((req) => (
                <tr key={req.id} className="hover:bg-zinc-900/70">
                  <td className="px-4 py-3 font-mono text-white">#{req.id}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(req.status)}`}
                    >
                      {req.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-zinc-300">{req.round}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                    {req.callback_contract.slice(0, 8)}...{req.callback_contract.slice(-6)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                    {req.randomness
                      ? `${req.randomness.slice(0, 14)}...`
                      : 'Pending relayer'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
