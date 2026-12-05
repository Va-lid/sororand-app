'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { connectFreighter, getConnectedAddress } from '@/lib/sororand';

interface WalletConnectProps {
  onAddressChange?: (address: string | null) => void;
}

export function WalletConnect({ onAddressChange }: WalletConnectProps): React.JSX.Element {
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    void getConnectedAddress().then((addr) => {
      if (addr) {
        setAddress(addr);
        onAddressChange?.(addr);
      }
    });
  }, [onAddressChange]);

  async function handleConnect(): Promise<void> {
    setConnecting(true);
    setError(null);
    try {
      const addr = await connectFreighter();
      setAddress(addr);
      onAddressChange?.(addr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect Freighter');
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {address ? (
        <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-300">
          {address.slice(0, 6)}...{address.slice(-6)}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void handleConnect()}
          disabled={connecting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Wallet className="h-4 w-4" />
          {connecting ? 'Connecting...' : 'Connect Freighter'}
        </button>
      )}
      {error && <span className="text-xs text-rose-400">{error}</span>}
    </div>
  );
}
