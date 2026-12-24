import { StrKey } from "@stellar/stellar-sdk";

export const TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
export const TESTNET_NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const EXPLORER_BASE = "https://stellar.expert/explorer/testnet";

/**
 * Encodes a Protocol 30 CAP-84 muxed contract address (`W...` strkey) from a
 * contract ID (`C...`) and a 64-bit invoice routing ID.
 */
export function encodeMuxedContractAddress(contractId: string, muxId: bigint | number | string): string {
  const idBig = BigInt(muxId);
  const rawContract = StrKey.decodeContract(contractId);
  const idBytes = Buffer.alloc(8);
  idBytes.writeBigUInt64BE(idBig);
  const payload = Buffer.concat([rawContract, idBytes]);
  // Version byte for MUXED_CONTRACT in SEP-23 / CAP-84 strkey is (22 << 3) = 176 (0xB0 -> 'W')
  const anySdk = StrKey as unknown as {
    encodeMuxedContract?: (data: Buffer) => string;
  };
  if (typeof anySdk.encodeMuxedContract === "function") {
    return anySdk.encodeMuxedContract(payload);
  }
  return encodeStrKeyFallback(176, payload);
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function crc16Xmodem(buf: Uint8Array): number {
  let crc = 0x0000;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function encodeStrKeyFallback(versionByte: number, payload: Uint8Array): string {
  const versioned = new Uint8Array(1 + payload.length);
  versioned[0] = versionByte;
  versioned.set(payload, 1);
  const crc = crc16Xmodem(versioned);
  const full = new Uint8Array(versioned.length + 2);
  full.set(versioned, 0);
  full[versioned.length] = crc & 0xff;
  full[versioned.length + 1] = (crc >> 8) & 0xff;
  return encodeBase32(full);
}

export function formatXlm(stroops: bigint | number | string): string {
  const val = Number(stroops) / 10_000_000;
  return `${val.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} XLM`;
}

export function shortKey(key: string, start = 6, end = 6): string {
  if (!key || key.length <= start + end + 3) return key;
  return `${key.slice(0, start)}…${key.slice(-end)}`;
}
