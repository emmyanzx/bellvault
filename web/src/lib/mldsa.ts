import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

export interface PqKeypair {
  publicKeyHex: string;
  secretKeyHex: string;
  publicKeyBytes: Uint8Array;
  secretKeyBytes: Uint8Array;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, "");
  if (clean.length % 2 !== 0) {
    throw new Error("Hex string must have even length");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function generateMlDsa44Keypair(): PqKeypair {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const { publicKey, secretKey } = ml_dsa44.keygen(seed);
  return {
    publicKeyHex: bytesToHex(publicKey),
    secretKeyHex: bytesToHex(secretKey),
    publicKeyBytes: publicKey,
    secretKeyBytes: secretKey,
  };
}

export function signMlDsa44(
  messageBytes: Uint8Array,
  secretKeyBytes: Uint8Array,
  contextBytes?: Uint8Array,
): Uint8Array {
  return ml_dsa44.sign(messageBytes, secretKeyBytes, {
    context: contextBytes && contextBytes.length > 0 ? contextBytes : undefined,
  });
}

export function verifyMlDsa44(
  signatureBytes: Uint8Array,
  messageBytes: Uint8Array,
  publicKeyBytes: Uint8Array,
  contextBytes?: Uint8Array,
): boolean {
  return ml_dsa44.verify(signatureBytes, messageBytes, publicKeyBytes, {
    context: contextBytes && contextBytes.length > 0 ? contextBytes : undefined,
  });
}
