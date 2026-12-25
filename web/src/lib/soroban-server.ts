import crypto from "node:crypto";
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import deployment from "@/lib/deployment.json";
import { encodeMuxedContractAddress } from "@/lib/stellar";

const RPC_URL = deployment.rpcUrl || "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = deployment.networkPassphrase || Networks.TESTNET;

const ERROR_MAP: Record<number, { code: string; detail: string }> = {
  1: { code: "AlreadyInitialized", detail: "Vault is already initialized." },
  2: { code: "NotInitialized", detail: "Vault has not been initialized." },
  3: { code: "InvalidAmount", detail: "Amount must be greater than zero." },
  4: { code: "InvalidPolicy", detail: "Policy threshold/cap is invalid." },
  5: { code: "UnsupportedToken", detail: "Token does not have an active BellVault policy." },
  6: { code: "InvoiceNotFound", detail: "Invoice mux_id does not exist on-chain." },
  7: { code: "InvalidStatus", detail: "Invoice is not in the required status for this action." },
  8: { code: "WrongVaultAddress", detail: "Muxed W... address points to a different contract." },
  9: { code: "MissingMuxId", detail: "CAP-84 deposit requires a muxed W... address with a 64-bit ID." },
  10: {
    code: "RequiresPostQuantum",
    detail:
      "Blocked on-chain: this payout is at or above the vault’s safety limit, so normal release isn’t allowed. Click Quantum-Safe Release instead (Error #10 · ML-DSA-44 required).",
  },
  11: {
    code: "StandardWindowCapExceeded",
    detail:
      "Blocked on-chain: the 24-hour normal payout limit has been reached to prevent split-payout bypasses. Click Quantum-Safe Release instead (Error #11 · ML-DSA-44 required).",
  },
  12: { code: "ExceedsUncreditedSurplus", detail: "Sweep exceeds uncredited surplus; escrowed balances are protected." },
  13: { code: "InvalidContext", detail: "ML-DSA context exceeds 255 bytes." },
  14: { code: "ArithmeticOverflow", detail: "Checked arithmetic overflow." },
};

function getServer(): rpc.Server {
  return new rpc.Server(RPC_URL);
}

export function getContractId(): string {
  return (process.env.BELLVAULT_CONTRACT_ID || deployment.contractId).trim();
}

function getSandboxEnv() {
  const adminSecret = process.env.BELLVAULT_ADMIN_SECRET?.trim();
  const clientSecret = process.env.BELLVAULT_CLIENT_SECRET?.trim();
  const pqSecretHex = process.env.BELLVAULT_PQ_SECRET_HEX?.trim();
  const pqPublicHex = (process.env.BELLVAULT_PQ_PUBLIC_HEX || deployment.pqPublicKeyHex || "").trim();
  const pqContext = (process.env.BELLVAULT_PQ_CONTEXT || deployment.pqContext || "BELLVAULT_V2").trim();
  return {
    enabled: Boolean(adminSecret && clientSecret && pqSecretHex),
    adminSecret,
    clientSecret,
    pqSecretHex,
    pqPublicHex,
    pqContext,
  };
}

function parseContractError(rawMsg: string): { code: string; detail: string } {
  const m = rawMsg.match(/Error\(Contract,\s*#(\d+)\)/i);
  if (m) {
    const id = Number(m[1]);
    if (ERROR_MAP[id]) return ERROR_MAP[id];
  }
  return { code: "SimulationError", detail: rawMsg };
}

async function simulateRead<T>(
  method: string,
  args: xdr.ScVal[] = [],
  sourcePublic = deployment.accounts.admin,
): Promise<T> {
  const server = getServer();
  const account = await server.getAccount(sourcePublic);
  const contract = new Contract(getContractId());
  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  if (!sim.result) {
    throw new Error(`No simulation result for ${method}`);
  }
  return scValToNative(sim.result.retval) as T;
}

async function submitInvoke(
  signerSecret: string,
  method: string,
  args: xdr.ScVal[],
): Promise<{ txHash: string; returnValue: unknown }> {
  const server = getServer();
  const kp = Keypair.fromSecret(signerSecret);
  const account = await server.getAccount(kp.publicKey());
  const contract = new Contract(getContractId());

  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const parsed = parseContractError(sim.error);
    const err = new Error(parsed.detail) as Error & { code?: string };
    err.code = parsed.code;
    throw err;
  }

  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(kp);

  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`Stellar RPC sendTransaction failed: ${JSON.stringify(sent.errorResult ?? sent)}`);
  }

  const txHash = sent.hash;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1200));
    const status = await server.getTransaction(txHash);
    if (status.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      let retval: unknown = null;
      if (status.returnValue) {
        retval = scValToNative(status.returnValue);
      }
      return { txHash, returnValue: retval };
    }
    if (status.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed on-chain: ${txHash}`);
    }
  }
  throw new Error(`Timed out waiting for transaction ${txHash}`);
}

export interface LiveInvoiceView {
  muxId: number;
  muxedAddress: string;
  label: string;
  tokenSymbol: string;
  tokenContract: string;
  amount: number;
  amountStroops: string;
  status: string;
  client: string;
  payee: string;
  nonce: number;
  requiresPqAtCreation: boolean;
  releasedWithPq: boolean;
  createdAtSec: number;
  dueSec: number;
  knownFundTx?: string | null;
  knownReleaseTx?: string | null;
}

export interface LiveVaultState {
  contractId: string;
  network: string;
  rpcUrl: string;
  sandboxReady: boolean;
  pqContext: string;
  pqPublicKeyHash: string;
  stats: {
    totalInvoices: number;
    fundedCount: number;
    releasedCount: number;
    pqReleasedCount: number;
    refundedCount: number;
    adminNonce: number;
  };
  policies: Array<{
    symbol: string;
    tokenContract: string;
    pqThreshold: number;
    windowCap24h: number;
    windowSpent24h: number;
    escrowedBalance: number;
  }>;
  invoices: LiveInvoiceView[];
  fetchedAt: string;
}

const KNOWN_LABELS = new Map<number, { label: string; fundTx?: string | null; releaseTx?: string | null }>();
for (const inv of deployment.verifiedInvoices || []) {
  KNOWN_LABELS.set(inv.muxId, {
    label: inv.label,
    fundTx: inv.fundTxHash,
    releaseTx: inv.releaseTxHash,
  });
}

function tokenSymbolFor(contractAddr: string): string {
  if (contractAddr === deployment.tokens.XLM.contractId) return "XLM";
  if (contractAddr === deployment.tokens.USDC.contractId) return "USDC";
  return "TOKEN";
}

function parseEnumName(val: unknown): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return String(val ?? "Unknown");
}

export async function fetchLiveVaultState(): Promise<LiveVaultState> {
  const contractId = getContractId();
  const sandbox = getSandboxEnv();

  const rawStats = await simulateRead<{
    total_invoices: bigint;
    funded_count: bigint;
    released_count: bigint;
    pq_released_count: bigint;
    refunded_count: bigint;
    admin_nonce: bigint;
  }>("get_stats");

  const tokenList = [deployment.tokens.XLM, deployment.tokens.USDC];
  const policies = await Promise.all(
    tokenList.map(async (t) => {
      const [pol, esc] = await Promise.all([
        simulateRead<{
          pq_threshold: bigint;
          ed25519_window_cap: bigint;
          window_spent: bigint;
        }>("get_token_policy", [Address.fromString(t.contractId).toScVal()]),
        simulateRead<bigint>("get_escrowed_balance", [Address.fromString(t.contractId).toScVal()]),
      ]);
      return {
        symbol: t.symbol,
        tokenContract: t.contractId,
        pqThreshold: Number(pol.pq_threshold) / 1e7,
        windowCap24h: Number(pol.ed25519_window_cap) / 1e7,
        windowSpent24h: Number(pol.window_spent) / 1e7,
        escrowedBalance: Number(esc) / 1e7,
      };
    }),
  );

  const total = Number(rawStats.total_invoices);
  const startId = 10001;
  const maxShow = 14;
  const fromId = Math.max(startId, startId + total - maxShow);
  const ids: number[] = [];
  for (let id = startId + total - 1; id >= fromId; id--) {
    ids.push(id);
  }

  const invoices = await Promise.all(
    ids.map(async (muxId): Promise<LiveInvoiceView> => {
      const raw = await simulateRead<{
        mux_id: bigint;
        client: string;
        payee: string;
        token: string;
        amount: bigint;
        status: unknown;
        created_at_sec: bigint;
        due_sec: bigint;
        nonce: bigint;
        requires_pq_at_creation: boolean;
        released_with_pq: boolean;
      }>("get_invoice", [nativeToScVal(BigInt(muxId), { type: "u64" })]);

      const known = KNOWN_LABELS.get(muxId);
      const symbol = tokenSymbolFor(raw.token);
      return {
        muxId,
        muxedAddress: encodeMuxedContractAddress(contractId, muxId),
        label: known?.label || `Escrow Invoice #${muxId}`,
        tokenSymbol: symbol,
        tokenContract: raw.token,
        amount: Number(raw.amount) / 1e7,
        amountStroops: raw.amount.toString(),
        status: parseEnumName(raw.status),
        client: raw.client,
        payee: raw.payee,
        nonce: Number(raw.nonce),
        requiresPqAtCreation: Boolean(raw.requires_pq_at_creation),
        releasedWithPq: Boolean(raw.released_with_pq),
        createdAtSec: Number(raw.created_at_sec),
        dueSec: Number(raw.due_sec),
        knownFundTx: known?.fundTx ?? null,
        knownReleaseTx: known?.releaseTx ?? null,
      };
    }),
  );

  return {
    contractId,
    network: deployment.network,
    rpcUrl: RPC_URL,
    sandboxReady: sandbox.enabled,
    pqContext: sandbox.pqContext,
    pqPublicKeyHash: deployment.pqPublicKeyHash,
    stats: {
      totalInvoices: total,
      fundedCount: Number(rawStats.funded_count),
      releasedCount: Number(rawStats.released_count),
      pqReleasedCount: Number(rawStats.pq_released_count),
      refundedCount: Number(rawStats.refunded_count),
      adminNonce: Number(rawStats.admin_nonce),
    },
    policies,
    invoices,
    fetchedAt: new Date().toISOString(),
  };
}

export async function runSandboxAction(input: {
  action: "create" | "fund" | "release_standard" | "release_pq" | "refund_pq";
  label?: string;
  amountXlm?: number;
  muxId?: number;
}) {
  const sandbox = getSandboxEnv();
  if (!sandbox.enabled || !sandbox.adminSecret || !sandbox.clientSecret || !sandbox.pqSecretHex) {
    throw new Error("Testnet sandbox environment variables are not configured on this server.");
  }

  const contractId = getContractId();
  const pqSecret = Buffer.from(sandbox.pqSecretHex, "hex");
  const pqContext = Buffer.from(sandbox.pqContext, "utf8");

  if (input.action === "create") {
    const amountNum = Number(input.amountXlm);
    if (!Number.isFinite(amountNum) || amountNum < 1 || amountNum > 500) {
      throw new Error("Amount must be between 1 and 500 XLM for the Testnet sandbox.");
    }
    const stroops = BigInt(Math.round(amountNum * 1e7));
    const label = (input.label || "Sandbox Escrow Milestone").trim().slice(0, 64);
    const memoBytes = crypto.createHash("sha256").update(`${label}:${Date.now()}`).digest();
    const dueSec = BigInt(Math.floor(Date.now() / 1000) + 14 * 86400);

    const res = await submitInvoke(sandbox.adminSecret, "create_invoice", [
      Address.fromString(deployment.accounts.client).toScVal(),
      Address.fromString(deployment.accounts.payee).toScVal(),
      Address.fromString(deployment.tokens.XLM.contractId).toScVal(),
      nativeToScVal(stroops, { type: "i128" }),
      nativeToScVal(memoBytes, { type: "bytes" }),
      nativeToScVal(dueSec, { type: "u64" }),
    ]);

    const muxId = Number(res.returnValue);
    const muxedAddress = encodeMuxedContractAddress(contractId, muxId);
    KNOWN_LABELS.set(muxId, { label });
    return {
      ok: true,
      action: "create",
      muxId,
      muxedAddress,
      label,
      amountXlm: amountNum,
      txHash: res.txHash,
      message: `Created invoice #${muxId} (${amountNum} XLM) with its own unique W... deposit address.`,
    };
  }

  const muxId = Number(input.muxId);
  if (!Number.isInteger(muxId) || muxId < 10001) {
    throw new Error("Valid invoice muxId (>= 10001) is required.");
  }

  if (input.action === "fund") {
    const muxedW = encodeMuxedContractAddress(contractId, muxId);
    const res = await submitInvoke(sandbox.clientSecret, "fund_invoice", [
      Address.fromString(muxedW).toScVal(),
      Address.fromString(deployment.accounts.client).toScVal(),
    ]);
    const prev = KNOWN_LABELS.get(muxId);
    KNOWN_LABELS.set(muxId, { label: prev?.label || `Escrow Invoice #${muxId}`, fundTx: res.txHash, releaseTx: prev?.releaseTx });
    return {
      ok: true,
      action: "fund",
      muxId,
      muxedAddress: muxedW,
      txHash: res.txHash,
      message: `Payment confirmed for invoice #${muxId}. Funds are now safely held in escrow via its unique W... address (CAP-84).`,
    };
  }

  if (input.action === "release_standard") {
    const res = await submitInvoke(sandbox.adminSecret, "release_standard", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
    ]);
    const prev = KNOWN_LABELS.get(muxId);
    KNOWN_LABELS.set(muxId, { label: prev?.label || `Escrow Invoice #${muxId}`, fundTx: prev?.fundTx, releaseTx: res.txHash });
    return {
      ok: true,
      action: "release_standard",
      muxId,
      txHash: res.txHash,
      message: `Paid out invoice #${muxId} using normal approval (within the single-payout and 24-hour limits).`,
    };
  }

  if (input.action === "release_pq") {
    const payloadBuf = await simulateRead<Buffer>("build_release_message", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
    ]);
    const payloadBytes = new Uint8Array(payloadBuf);
    const sigBytes = ml_dsa44.sign(payloadBytes, pqSecret, { context: pqContext });

    const res = await submitInvoke(sandbox.adminSecret, "release_pq", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
      nativeToScVal(Buffer.from(sigBytes), { type: "bytes" }),
    ]);
    const prev = KNOWN_LABELS.get(muxId);
    KNOWN_LABELS.set(muxId, { label: prev?.label || `Escrow Invoice #${muxId}`, fundTx: prev?.fundTx, releaseTx: res.txHash });
    return {
      ok: true,
      action: "release_pq",
      muxId,
      payloadBytes: payloadBytes.length,
      signatureBytes: sigBytes.length,
      txHash: res.txHash,
      message: `Paid out invoice #${muxId}! Stellar verified the 2,420-byte quantum-safe signature on-chain (CAP-87 · ML-DSA-44).`,
    };
  }

  if (input.action === "refund_pq") {
    const payloadBuf = await simulateRead<Buffer>("build_refund_message", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
    ]);
    const payloadBytes = new Uint8Array(payloadBuf);
    const sigBytes = ml_dsa44.sign(payloadBytes, pqSecret, { context: pqContext });

    const res = await submitInvoke(sandbox.adminSecret, "refund_invoice", [
      nativeToScVal(BigInt(muxId), { type: "u64" }),
      nativeToScVal(Buffer.from(sigBytes), { type: "bytes" }),
    ]);
    return {
      ok: true,
      action: "refund_pq",
      muxId,
      txHash: res.txHash,
      message: `Refunded invoice #${muxId} back to the client with quantum-safe approval (ML-DSA-44).`,
    };
  }

  throw new Error(`Unsupported action: ${String(input.action)}`);
}
