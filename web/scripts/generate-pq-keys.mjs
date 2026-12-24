import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.cwd(), "scripts", ".secrets");
fs.mkdirSync(outDir, { recursive: true });

const seed = crypto.randomBytes(32);
const { publicKey, secretKey } = ml_dsa44.keygen(seed);

const toHex = (u8) => Buffer.from(u8).toString("hex");
const pubHex = toHex(publicKey);
const secHex = toHex(secretKey);

// Sanity check signature length matches CAP-87 (pub=1312, sig=2420)
const sampleMsg = Buffer.from("BELLVAULT:SELFTEST");
const sig = ml_dsa44.sign(sampleMsg, secretKey);
const ok = ml_dsa44.verify(sig, sampleMsg, publicKey);

fs.writeFileSync(
  path.join(outDir, "pq-keypair.json"),
  JSON.stringify({ algorithm: "ML-DSA-44", pubLen: publicKey.length, sigLen: sig.length, publicKeyHex: pubHex, secretKeyHex: secHex }, null, 2),
);

console.log(JSON.stringify({ algorithm: "ML-DSA-44", pubLen: publicKey.length, sigLen: sig.length, selfTestOk: ok, pubHexPrefix: pubHex.slice(0, 24) + "..." }));
