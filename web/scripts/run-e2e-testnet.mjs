import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { StrKey } from "@stellar/stellar-sdk";

const STELLAR = "C:\\Program Files (x86)\\Stellar CLI\\stellar.exe";
const CONTRACT_ID = "CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD";
const XLM_SAC_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const ADMIN_ADDR = "GBPYPBE2WY3KPWI3RAHDHW2OKODPZMBMW2XTEQCQG7Y2JWHX7IRMD4RI";
const CLIENT_ADDR = "GAKSAIAGW2AKFJ3KVDKSM4NIRFEOLS5AOFQCPZ52GC527SK3N7FYDJRJ";
const PAYEE_ADDR = "GBLFPI5DM6MC65A7APGKBJ2QWQ2QMC3NFNBO2XNY5M4X7CCOXCV24LUQ";
const PQ_THRESHOLD = "500000000"; // 50 XLM
const PQ_CONTEXT_STR = "BELLVAULT_V1";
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
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  const full = Buffer.concat([ver, Buffer.from([crc & 0xff, (crc >> 8) & 0xff])]);
  let bits = 0, val = 0, out = "";
  for (const b of full) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += alphabet[(val >>> (bits - 5)) & 31]; bits -= 5; }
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

function memoHash(label) {
  return crypto.createHash("sha256").update(label).digest("hex");
}

function parseHexBytes(stdout) {
  // stellar CLI prints JSON quoted hex string for Bytes or raw hex
  const clean = stdout.trim().replace(/^"|"$/g, "");
  return clean;
}

async function main() {
  const txs = {};
  const dueSec = String(Math.floor(Date.now() / 1000) + 7 * 86400);

  // 1. Initialize vault on-chain
  const initRes = invoke("bellvault-admin", "init", [
    "--admin", ADMIN_ADDR,
    "--pq_threshold", PQ_THRESHOLD,
    "--pq_pubkey", publicKeyHex,
    "--pq_context", PQ_CONTEXT_HEX,
  ]);
  txs.init = initRes.txHash;

  // 2. Invoice #10001 — Standard tier (15 XLM < 50 XLM threshold)
  const inv1 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "150000000",
    "--memo_hash", memoHash("Design Retainer Milestone 1"),
    "--due_sec", dueSec,
  ]);
  const mux1 = Number(inv1.stdout.replace(/"/g, "").trim());
  txs.createStandard = inv1.txHash;

  const fund1 = invoke("bellvault-client", "fund_invoice", [
    "--mux_id", String(mux1),
    "--payer", CLIENT_ADDR,
  ]);
  txs.fundStandard = fund1.txHash;

  const rel1 = invoke("bellvault-admin", "release_standard", [
    "--mux_id", String(mux1),
  ]);
  txs.releaseStandard = rel1.txHash;

  // 3. Invoice #10002 — Post-Quantum tier (120 XLM >= 50 XLM threshold!)
  const inv2 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "1200000000",
    "--memo_hash", memoHash("Treasury Security Audit Q4"),
    "--due_sec", dueSec,
  ]);
  const mux2 = Number(inv2.stdout.replace(/"/g, "").trim());
  txs.createPq = inv2.txHash;

  const fund2 = invoke("bellvault-client", "fund_invoice", [
    "--mux_id", String(mux2),
    "--payer", CLIENT_ADDR,
  ]);
  txs.fundPq = fund2.txHash;

  // 4. Prove standard Ed25519 release is BLOCKED on high-value invoice
  const blockedRes = invoke("bellvault-admin", "release_standard", [
    "--mux_id", String(mux2),
  ], true);
  const blockedVerified = !blockedRes.ok;

  // 5. Fetch canonical message from contract & sign with real FIPS 204 ML-DSA-44!
  const msgRes = invoke("bellvault-admin", "build_release_message", [
    "--mux_id", String(mux2),
  ]);
  const msgHex = parseHexBytes(msgRes.stdout);
  const msgBytes = Buffer.from(msgHex, "hex");
  const sigBytes = ml_dsa44.sign(msgBytes, pqSecret, { context: pqContext });
  const localVerify = ml_dsa44.verify(sigBytes, msgBytes, pqPublic, { context: pqContext });
  if (!localVerify) throw new Error("Local ML-DSA-44 self-verify failed!");
  const sigHex = Buffer.from(sigBytes).toString("hex");
  console.log(`\nSigned canonical payload (${msgBytes.length}B) with ML-DSA-44 -> signature ${sigBytes.length}B (localVerify=${localVerify})`);

  // 6. Execute ON-CHAIN post-quantum release_pq (CAP-87 ml_dsa_44_verify)!
  const rel2 = invoke("bellvault-admin", "release_pq", [
    "--mux_id", String(mux2),
    "--signature", sigHex,
  ]);
  txs.releasePq = rel2.txHash;

  // 7. Create one OPEN live invoice (#10003, 75 XLM PQ-protected) so judges see an active muxed W... invoice too
  const inv3 = invoke("bellvault-admin", "create_invoice", [
    "--client", CLIENT_ADDR,
    "--payee", PAYEE_ADDR,
    "--token", XLM_SAC_ID,
    "--amount", "750000000",
    "--memo_hash", memoHash("Protocol Integration Sprint — Open"),
    "--due_sec", dueSec,
  ]);
  const mux3 = Number(inv3.stdout.replace(/"/g, "").trim());
  txs.createOpen = inv3.txHash;

  const deployment = {
    network: "Stellar Testnet (Protocol 30 Bell)",
    networkPassphrase: "Test SDF Network ; September 2015",
    rpcUrl: "https://soroban-testnet.stellar.org",
    contractId: CONTRACT_ID,
    wasmHash: "5029c5b2244e80a7e8c1d45b3eb42fac9d8afc13eae1bd215ca02e90439eb13a",
    wasmSizeBytes: 13583,
    xlmSacId: XLM_SAC_ID,
    pqAlgorithm: "FIPS 204 ML-DSA-44 (CAP-87)",
    pqContext: PQ_CONTEXT_STR,
    pqThresholdXlm: 50,
    pqPublicKeyHex: publicKeyHex,
    pqPublicKeyHash: crypto.createHash("sha256").update(pqPublic).digest("hex"),
    accounts: {
      admin: ADMIN_ADDR,
      client: CLIENT_ADDR,
      payee: PAYEE_ADDR,
    },
    txs: {
      uploadWasm: "319c8638825eccf3b24ba36edcce3fb48a51e4a43da474904bd1a9b9f4c418e0",
      deployContract: "6b0437346aefe8cca99682b714a5b4de1ce014fbd4eefa4a488e676a15d628ad",
      ...txs,
    },
    ed25519BlockedOnPqInvoice: blockedVerified,
    verifiedInvoices: [
      {
        muxId: mux1,
        muxedAddress: encodeMuxedContract(CONTRACT_ID, mux1),
        label: "Design Retainer Milestone 1",
        amountXlm: 15,
        tier: "Ed25519 Standard",
        status: "Released",
        txHash: txs.releaseStandard,
      },
      {
        muxId: mux2,
        muxedAddress: encodeMuxedContract(CONTRACT_ID, mux2),
        label: "Treasury Security Audit Q4",
        amountXlm: 120,
        tier: "ML-DSA-44 Post-Quantum",
        status: "Released (PQ Verified)",
        txHash: txs.releasePq,
      },
      {
        muxId: mux3,
        muxedAddress: encodeMuxedContract(CONTRACT_ID, mux3),
        label: "Protocol Integration Sprint — Open",
        amountXlm: 75,
        tier: "ML-DSA-44 Post-Quantum",
        status: "Open (Awaiting Deposit)",
        txHash: txs.createOpen,
      },
    ],
    verifiedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.resolve(process.cwd(), "src", "lib", "deployment.json"), JSON.stringify(deployment, null, 2));
  console.log("\n=== E2E TESTNET VERIFICATION COMPLETE ===");
  console.log(JSON.stringify({ contractId: CONTRACT_ID, blockedVerified, verifiedInvoices: deployment.verifiedInvoices }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
