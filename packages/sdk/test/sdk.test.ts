import { Keypair, scValToNative, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import {
  QUICKNET_GENESIS_TIME,
  QUICKNET_PERIOD,
  bytesToHex,
  hexToBytes,
  parseDrandRound,
  roundAtTime,
  roundTime,
  toAddress,
  toBytes48,
  toI128,
  toU64,
} from '../src/index.js';

describe('XDR helpers', () => {
  it('encodes u64 values and rejects out-of-range inputs', () => {
    const scVal = toU64(42n);
    expect(scVal.switch()).toBe(xdr.ScValType.scvU64());
    expect(scValToNative(scVal)).toBe(42n);
    expect(() => toU64(-1)).toThrow(RangeError);
  });

  it('encodes i128 values including negative and large positive integers', () => {
    const pos = toI128(10_000_000n);
    expect(scValToNative(pos)).toBe(10_000_000n);

    const neg = toI128(-500n);
    expect(scValToNative(neg)).toBe(-500n);
  });

  it('encodes Stellar account addresses to ScVal', () => {
    const pubkey = Keypair.random().publicKey();
    const scVal = toAddress(pubkey);
    expect(scVal.switch()).toBe(xdr.ScValType.scvAddress());
    expect(scValToNative(scVal)).toBe(pubkey);
  });

  it('encodes 48-byte G1 signatures from hex or Uint8Array', () => {
    const sigHex = 'ab'.repeat(48);
    const fromHex = toBytes48(sigHex);
    expect(fromHex.switch()).toBe(xdr.ScValType.scvBytes());
    expect(bytesToHex(new Uint8Array(fromHex.bytes()))).toBe(sigHex);

    const fromBytes = toBytes48(hexToBytes(`0x${sigHex}`));
    expect(bytesToHex(new Uint8Array(fromBytes.bytes()))).toBe(sigHex);

    expect(() => toBytes48('ab'.repeat(47))).toThrow(RangeError);
  });
});

describe('drand quicknet helpers', () => {
  it('parses valid quicknet round JSON payloads', () => {
    const parsed = parseDrandRound({
      round: 123456,
      randomness: 'a1'.repeat(32),
      signature: 'b2'.repeat(48),
    });

    expect(parsed.round).toBe(123456);
    expect(parsed.randomness).toBe('a1'.repeat(32));
    expect(parsed.signature).toBe('b2'.repeat(48));
  });

  it('rejects malformed drand payloads', () => {
    expect(() =>
      parseDrandRound({ round: 0, randomness: 'a1'.repeat(32), signature: 'b2'.repeat(48) }),
    ).toThrow();
    expect(() =>
      parseDrandRound({ round: 1, randomness: 'short', signature: 'b2'.repeat(48) }),
    ).toThrow();
    expect(() =>
      parseDrandRound({ round: 1, randomness: 'a1'.repeat(32), signature: 'short' }),
    ).toThrow();
  });

  it('computes roundAtTime and roundTime consistently', () => {
    expect(roundAtTime(QUICKNET_GENESIS_TIME)).toBe(1);
    expect(roundAtTime(QUICKNET_GENESIS_TIME + QUICKNET_PERIOD * 10)).toBe(11);
    expect(roundTime(11)).toBe(QUICKNET_GENESIS_TIME + QUICKNET_PERIOD * 10);
  });
});
