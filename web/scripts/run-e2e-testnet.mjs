import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { StrKey } from "@stellar/stellar-sdk";

const STELLAR = "C:\\Program Files (x86)\\Stellar CLI\\stellar.exe";
const CONTRACT_ID = "CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7";
const XLM_SAC_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const USDC_SAC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const ADMIN_ADDR = "GBPYPBE2WY3KPWI3RAHDHW2OKODPZMBMW2XTEQCQG7Y2JWHX7IRMD4RI";
const CLIENT_ADDR = "GAKSAIAGW2AKFJ3KVDKSM4NIRFEOLS5AOFQCPZ52GC527SK3N7FYDJRJ";
const PAYEE_ADDR = "GBLFPI5DM6MC65A7APGKBJ2QWQ2QMC3NFNBO2XNY5M4X7CCOXCV24LUQ";

const XLM_PQ_THRESHOLD = "500000000"; // 50 XLM
const XLM_WINDOW_CAP = "800000000"; // 80 XLM / 24h Ed25519 aggregate cap
const USDC_PQ_THRESHOLD = "2000000000"; // 200 USDC
const USDC_WINDOW_CAP = "5000000000"; // 500 USDC / 24h Ed25519 aggregate cap
const PQ_CONTEXT_STR = "BELLVAULT_V2";
const PQ_CONTEXT_HEX = Buffer.from(PQ_CONTEXT_STR, "utf8").toString("hex");

const secretsPath = path.resolve(process.cwd(), "scripts", ".secrets", "pq-keypair.json");
const { publicKeyHex, secretKeyHex } = JSON.parse(fs.readFileSync(secretsPath, "utf8"));
const pqSecret = Buffer.from(secretKeyHex, "hex");
const pqPublic = Buffer.from(publicKeyHex, "hex");
const pqContext = Buffer.from(PQ_CONTEXT_STR, "utf8");

function encodeMuxedContract(contractId, muxId) {
  const raw = StrKey.decodeContract(contractId);
  const idBuf = Buffer.alloc(8);
  idBuf.writeBigUInt64BE(BigInt(muxId));
  const payload = Buffer.concat([raw, idBuf]);
  if (typeof StrKey.encodeMuxedContract === "function") {
    return StrKey.encodeMuxedContract(payload);
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const ver = Buffer.concat([Buffer.from([176]), payload]);
  let crc = 0;
  for (const byte of ver) {
    crc ^= byte << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  const full = Buffer.concat([ver, Buffer.from([crc & 0xff, (crc >> 8) & 0xff])]);
  let bits = 0, val = 0, out = "";
  for (const b of full) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(val << (5 - bits)) & 31];
  return out;
}

function invoke(source, fnName, extraArgs = [], allowFail = false) {
  const args = [
    "contract", "invoke",
    "--id", CONTRACT_ID,
    "--source", source,
    "--network", "testnet",
    "--",
    fnName,
    ...extraArgs,
  ];
  console.log(`\n> stellar ${fnName} (source=${source})`);
  const res = spawnSync(STELLAR, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  const combined = `${res.stdout || ""}\n${res.stderr || ""}`;
  const txMatch = combined.match(/tx\/([a-f0-9]{64})/i) || combined.match(/Signing transaction:\s*([a-f0-9]{64})/i);
  const txHash = txMatch ? txMatch[1] : null;
  if (res.status !== 0) {
    if (allowFail) {
      console.log(`  EXPECTED REJECT: ${(res.stderr || res.stdout).trim().slice(0, 260)}`);
      return { ok: false, stdout: res.stdout, stderr: res.stderr, txHash };
    }
    throw new Error(`invoke ${fnName} failed:\n${combined.slice(-1500)}`);
  }
  console.log(`  OK: ${(res.stdout || "").trim().slice(0, 140)} ${txHash ? `| tx=${txHash}` : ""}`);
  return { ok: true, stdout: (res.stdout || "").trim(), stderr: res.stderr, txHash };
}

function signCanonicalHex(msgHex) {
  const msgBytes = Buffer.from(msgHex.trim().replace(/^"|"$/g, ""), "hex");
  const sigBytes = ml_dsa44.sign(msgBytes, pqSecret, { context: pqContext });
  if (!ml_dsa44.verify(sigBytes, msgBytes, pqPublic, { context: pqContext })) {
    throw new Error("Local ML-DSA-44 verify failed");
  }
  return Buffer.from(sigBytes).toString("hex");
}

function memoHash(label) {
  return crypto.createHash("sha256").update(label).digest("hex");
}

async function main() {
  const txs = {};
  const dueSec = String(Math.floor(Date.now() / 1000) + 14 * 86400);

  // 1. Init v2 contract with default XLM policy (50 XLM PQ threshold, 80 XLM 24h Ed25519 cap)
  const initRes = invoke("bellvault-admin", "init", [
    "--admin", ADMIN_ADDR,
    "--pq_pubkey", publicKeyHex,
    "--pq_context", PQ_CONTEXT_HEX,
    "--default_token", XLM_SAC_ID,
    "--pq_threshold", XLM_PQ_THRESHOLD,
    "--ed25519_window_cap", XLM_WINDOW_CAP,
  ]);
  txs.init = initRes.txHash;

  // 2. Add Testnet USDC policy via ML-DSA-44 PQ signature (200 USDC PQ threshold, 500 USDC 24h cap)
  const polMsg = invoke("bellvault-admin", "build_policy_message", [
    "--token", USDC_SAC_ID,
    "--pq_threshold", USDC_PQ_THRESHOLD,
    "--ed25519_window_cap", USDC_WINDOW_CAP,
  ]);
  const polSig = signCanonicalHex(polMsg.stdout);
  const polRes = invoke("bellvault-admin", "set_token_policy", [
    "--token", USDC_SAC_ID,
    "--pq_threshold", USDC_PQ_THRESHOLD,
    "--ed25519_window_cap", USDC_WINDOW_CAP,
    "--pq_signature", polSig,
  ]);
  txs.setUsdcPolicy = polRes.txHash;

  // 3. Invoice #10001 — Standard tier (20 XLM < 50 XLM), funded via REAL CAP-84 W... MuxedAddress!
  const inv1 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "200000000",
    "--memo_hash", memoHash("Brand Design Sprint #1"),
    "--due_sec", dueSec,
  ]);
  const mux1 = Number(inv1.stdout.replace(/"/g, "").trim());
  const w1 = encodeMuxedContract(CONTRACT_ID, mux1);
  txs.createStandard = inv1.txHash;

  const fund1 = invoke("bellvault-client", "fund_invoice", [
    "--to", w1,
    "--payer", CLIENT_ADDR,
  ]);
  txs.fundStandard = fund1.txHash;

  const rel1 = invoke("bellvault-admin", "release_standard", [
    "--mux_id", String(mux1),
  ]);
  txs.releaseStandard = rel1.txHash;

  // 4. Invoice #10002 — High-value PQ tier (120 XLM >= 50 XLM), funded via REAL W... MuxedAddress!
  const inv2 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "1200000000",
    "--memo_hash", memoHash("Treasury Security Audit Q4"),
    "--due_sec", dueSec,
  ]);
  const mux2 = Number(inv2.stdout.replace(/"/g, "").trim());
  const w2 = encodeMuxedContract(CONTRACT_ID, mux2);
  txs.createPq = inv2.txHash;

  const fund2 = invoke("bellvault-client", "fund_invoice", [
    "--to", w2,
    "--payer", CLIENT_ADDR,
  ]);
  txs.fundPq = fund2.txHash;

  // 5. Prove Ed25519 release is BLOCKED on-chain (#10002 >= 50 XLM)
  const blockedRes = invoke("bellvault-admin", "release_standard", [
    "--mux_id", String(mux2),
  ], true);
  const blockedVerified = !blockedRes.ok;

  // 6. Sign canonical V2 payload with JS @noble/post-quantum ML-DSA-44 and release ON-CHAIN!
  const relMsg = invoke("bellvault-admin", "build_release_message", [
    "--mux_id", String(mux2),
  ]);
  const relSig = signCanonicalHex(relMsg.stdout);
  const rel2 = invoke("bellvault-admin", "release_pq", [
    "--mux_id", String(mux2),
    "--pq_signature", relSig,
  ]);
  txs.releasePq = rel2.txHash;

  // 7. Create live OPEN invoice #10003 (75 XLM PQ-guarded) + live FUNDED invoice #10004 (65 XLM PQ-guarded)
  const inv3 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "750000000",
    "--memo_hash", memoHash("Frontend Architecture Milestone"),
    "--due_sec", dueSec,
  ]);
  const mux3 = Number(inv3.stdout.replace(/"/g, "").trim());
  const w3 = encodeMuxedContract(CONTRACT_ID, mux3);
  txs.createOpen = inv3.txHash;

  const inv4 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "650000000",
    "--memo_hash", memoHash("Smart Contract Audit Retainer"),
    "--due_sec", dueSec,
  ]);
  const mux4 = Number(inv4.stdout.replace(/"/g, "").trim());
  const w4 = encodeMuxedContract(CONTRACT_ID, mux4);
  const fund4 = invoke("bellvault-client", "fund_invoice", [
    "--to", w4,
    "--payer", CLIENT_ADDR,
  ]);
  txs.fundLiveDemo = fund4.txHash;

  const deployment = {
    version: "v2",
    network: "Stellar Testnet (Protocol 30 Bell)",
    networkPassphrase: "Test SDF Network ; September 2015",
    rpcUrl: "https://soroban-testnet.stellar.org",
    contractId: CONTRACT_ID,
    wasmHash: "9dde30dc345673316c4549a1b4bd7275ec849e4b63d0bbe214a7af6c6a90397e",
    wasmSizeBytes: 23704,
    tokens: {
      XLM: {
        symbol: "XLM",
        contractId: XLM_SAC_ID,
        pqThreshold: 50,
        windowCap24h: 80,
      },
      USDC: {
        symbol: "USDC",
        contractId: USDC_SAC_ID,
        pqThreshold: 200,
        windowCap24h: 500,
      },
    },
    pqAlgorithm: "FIPS 204 ML-DSA-44 (CAP-87)",
    pqContext: PQ_CONTEXT_STR,
    pqPublicKeyHex: publicKeyHex,
    pqPublicKeyHash: crypto.createHash("sha256").update(pqPublic).digest("hex"),
    accounts: {
      admin: ADMIN_ADDR,
      client: CLIENT_ADDR,
      payee: PAYEE_ADDR,
    },
    txs: {
      uploadWasm: "ccbd96cae395dc29882295e41c8500da8342a4ef2608db589d2ffc9a2177522b",
      deployContract: "b5ffaf565f3ccfff7548c7ac791a3342b6229b39f0a2bfa650350a60a328c081",
      ...txs,
    },
    ed25519BlockedOnPqInvoice: blockedVerified,
    verifiedInvoices: [
      {
        muxId: mux1,
        muxedAddress: w1,
        label: "Brand Design Sprint #1",
        token: "XLM",
        amount: 20,
        tier: "Ed25519 Standard",
        fundTxHash: txs.fundStandard,
        releaseTxHash: txs.releaseStandard,
      },
      {
        muxId: mux2,
        muxedAddress: w2,
        label: "Treasury Security Audit Q4",
        token: "XLM",
        amount: 120,
        tier: "ML-DSA-44 Post-Quantum",
        fundTxHash: txs.fundPq,
        releaseTxHash: txs.releasePq,
      },
      {
        muxId: mux3,
        muxedAddress: w3,
        label: "Frontend Architecture Milestone",
        token: "XLM",
        amount: 75,
        tier: "ML-DSA-44 Post-Quantum",
        fundTxHash: null,
        releaseTxHash: null,
      },
      {
        muxId: mux4,
        muxedAddress: w4,
        label: "Smart Contract Audit Retainer",
        token: "XLM",
        amount: 65,
        tier: "ML-DSA-44 Post-Quantum",
        fundTxHash: txs.fundLiveDemo,
        releaseTxHash: null,
      },
    ],
    verifiedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.resolve(process.cwd(), "src", "lib", "deployment.json"), JSON.stringify(deployment, null, 2));
  console.log("\n=== CONTRACT V2 E2E TESTNET PROOF COMPLETE ===");
  console.log(JSON.stringify({ contractId: CONTRACT_ID, blockedVerified, txs: deployment.txs }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
