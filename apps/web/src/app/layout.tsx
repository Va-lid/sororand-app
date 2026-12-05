import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { WalletConnect } from '@/components/WalletConnect';

export const metadata: Metadata = {
  title: 'SoroRand — Verifiable Randomness on Stellar Soroban',
  description: 'On-chain drand quicknet BLS12-381 randomness oracle and demo raffle on Soroban.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <div className="flex items-center gap-8">
              <Link href="/" className="text-lg font-semibold tracking-tight text-white">
                SoroRand
              </Link>
              <nav className="flex items-center gap-5 text-sm text-zinc-400">
                <Link href="/rounds" className="hover:text-white">
                  Rounds
                </Link>
                <Link href="/requests" className="hover:text-white">
                  Requests
                </Link>
                <Link href="/raffle" className="hover:text-white">
                  Demo Raffle
                </Link>
              </nav>
            </div>
            <WalletConnect />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
      </body>
    </html>
  );
}
