import { Address, nativeToScVal, xdr } from '@stellar/stellar-sdk';

/**
 * Convert a hex string (with or without 0x prefix) into a Uint8Array.
 */
export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error(`Invalid hex string: "${hex}"`);
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = Number.parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Convert a Uint8Array into a lowercase hex string without 0x prefix.
 */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Encode a non-negative integer into a Soroban u64 ScVal.
 */
export function toU64(n: number | bigint): xdr.ScVal {
  const val = typeof n === 'bigint' ? n : BigInt(n);
  if (val < 0n || val > 0xffff_ffff_ffff_ffffn) {
    throw new RangeError(`u64 out of range: ${val.toString()}`);
  }
  return nativeToScVal(val, { type: 'u64' });
}

/**
 * Encode a signed 128-bit integer into a Soroban i128 ScVal.
 */
export function toI128(n: number | bigint): xdr.ScVal {
  const val = typeof n === 'bigint' ? n : BigInt(n);
  const minI128 = -(1n << 127n);
  const maxI128 = (1n << 127n) - 1n;
  if (val < minI128 || val > maxI128) {
    throw new RangeError(`i128 out of range: ${val.toString()}`);
  }
  return nativeToScVal(val, { type: 'i128' });
}

/**
 * Encode a Stellar account (G...) or contract (C...) address into a Soroban Address ScVal.
 */
export function toAddress(addr: string): xdr.ScVal {
  return Address.fromString(addr).toScVal();
}

/**
 * Encode a 48-byte BLS12-381 G1 signature (hex or Uint8Array) into a Soroban BytesN<48> ScVal.
 */
export function toBytes48(hexOrUint8: string | Uint8Array): xdr.ScVal {
  const bytes = typeof hexOrUint8 === 'string' ? hexToBytes(hexOrUint8) : hexOrUint8;
  if (bytes.length !== 48) {
    throw new RangeError(`Expected 48 bytes for G1 signature, got ${bytes.length}`);
  }
  return nativeToScVal(bytes, { type: 'bytes' });
}
