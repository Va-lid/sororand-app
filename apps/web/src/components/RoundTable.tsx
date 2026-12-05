'use client';

import type { IndexedRoundDto } from '@/lib/sororand';

interface RoundTableProps {
  rounds: IndexedRoundDto[];
}

export function RoundTable({ rounds }: RoundTableProps): React.JSX.Element {
  if (rounds.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
        No verified drand rounds indexed yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
          <tr>
            <th className="px-4 py-3">Round</th>
            <th className="px-4 py-3">Randomness (SHA-256)</th>
            <th className="px-4 py-3">Ledger</th>
            <th className="px-4 py-3">Tx Hash</th>
            <th className="px-4 py-3">Verified At</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/70">
          {rounds.map((r) => (
            <tr key={r.round} className="hover:bg-zinc-900/70">
              <td className="px-4 py-3 font-mono font-medium text-emerald-400">#{r.round}</td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                {r.randomness.slice(0, 16)}...{r.randomness.slice(-8)}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-400">{r.ledger}</td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                {r.tx_hash.slice(0, 10)}...{r.tx_hash.slice(-6)}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-400">
                {new Date(r.verified_at).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
