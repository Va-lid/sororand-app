import Link from 'next/link';
import { ArrowRight, Dices, Radio, ShieldCheck } from 'lucide-react';

export default function HomePage(): React.JSX.Element {
  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <span className="inline-block rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          drand quicknet + Soroban BLS12-381
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Verifiable On-Chain Randomness for Stellar
        </h1>
        <p className="max-w-2xl text-base text-zinc-400">
          SoroRand verifies drand quicknet BLS12-381 signatures directly inside Soroban smart
          contracts and delivers trustless randomness callbacks to consumer contracts.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <Link
          href="/rounds"
          className="group rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 transition hover:border-zinc-700"
        >
          <ShieldCheck className="mb-4 h-6 w-6 text-emerald-400" />
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-white">
            Verified Rounds <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </h2>
          <p className="text-sm text-zinc-400">
            Browse drand rounds verified on-chain by beacon_verifier with pairing checks.
          </p>
        </Link>

        <Link
          href="/requests"
          className="group rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 transition hover:border-zinc-700"
        >
          <Radio className="mb-4 h-6 w-6 text-indigo-400" />
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-white">
            Randomness Requests <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </h2>
          <p className="text-sm text-zinc-400">
            Submit coordinator randomness requests and track relayer fulfillment live.
          </p>
        </Link>

        <Link
          href="/raffle"
          className="group rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 transition hover:border-zinc-700"
        >
          <Dices className="mb-4 h-6 w-6 text-amber-400" />
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-white">
            Demo Raffle <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </h2>
          <p className="text-sm text-zinc-400">
            Create raffles, enter with Freighter, request a draw, and claim prizes.
          </p>
        </Link>
      </section>
    </div>
  );
}
