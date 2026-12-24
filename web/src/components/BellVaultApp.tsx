"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import deployment from "@/lib/deployment.json";
import { encodeMuxedContractAddress, EXPLORER_BASE, shortKey } from "@/lib/stellar";
import {
  bytesToHex,
  generateMlDsa44Keypair,
  signMlDsa44,
  verifyMlDsa44,
} from "@/lib/mldsa";

export default function BellVaultApp() {
  const [muxInput, setMuxInput] = useState("10002");
  const [derivedMux, setDerivedMux] = useState(
    deployment.verifiedInvoices[1]?.muxedAddress ?? "",
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Interactive browser-side ML-DSA-44 playground state
  const [pqPubHex, setPqPubHex] = useState<string>("");
  const [pqSecBytes, setPqSecBytes] = useState<Uint8Array | null>(null);
  const [pqPubBytes, setPqPubBytes] = useState<Uint8Array | null>(null);
  const [pqPayload, setPqPayload] = useState(
    `BELLVAULT:REL:V1:${deployment.contractId}:10003:750000000`,
  );
  const [pqSigHex, setPqSigHex] = useState<string>("");
  const [pqSigBytes, setPqSigBytes] = useState<Uint8Array | null>(null);
  const [pqStatus, setPqStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [pqBusy, setPqBusy] = useState(false);

  useEffect(() => {
    try {
      const cleaned = muxInput.replace(/[^0-9]/g, "");
      if (!cleaned) {
        setDerivedMux("");
        setQrDataUrl("");
        return;
      }
      const wAddr = encodeMuxedContractAddress(deployment.contractId, cleaned);
      setDerivedMux(wAddr);
      QRCode.toDataURL(wAddr, {
        margin: 1,
        width: 180,
        color: { dark: "#0C1724", light: "#FFFFFF" },
      })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(""));
    } catch {
      setDerivedMux("");
      setQrDataUrl("");
    }
  }, [muxInput]);

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  }

  function handleGenerateKeypair() {
    setPqBusy(true);
    setTimeout(() => {
      const kp = generateMlDsa44Keypair();
      setPqPubHex(kp.publicKeyHex);
      setPqPubBytes(kp.publicKeyBytes);
      setPqSecBytes(kp.secretKeyBytes);
      setPqSigHex("");
      setPqSigBytes(null);
      setPqStatus("idle");
      setPqBusy(false);
    }, 10);
  }

  function handleSignPayload() {
    if (!pqSecBytes) return;
    setPqBusy(true);
    setTimeout(() => {
      const msg = new TextEncoder().encode(pqPayload);
      const ctx = new TextEncoder().encode(deployment.pqContext);
      const sig = signMlDsa44(msg, pqSecBytes, ctx);
      setPqSigBytes(sig);
      setPqSigHex(bytesToHex(sig));
      setPqStatus("idle");
      setPqBusy(false);
    }, 10);
  }

  function handleVerify(tamper: boolean) {
    if (!pqPubBytes || !pqSigBytes) return;
    const msg = new TextEncoder().encode(
      tamper ? `${pqPayload} [TAMPERED]` : pqPayload,
    );
    const ctx = new TextEncoder().encode(deployment.pqContext);
    const ok = verifyMlDsa44(pqSigBytes, msg, pqPubBytes, ctx);
    setPqStatus(ok ? "valid" : "invalid");
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#0c1724]">
      {/* Header */}
      <header className="border-b border-[#d8e0ea] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0c1724] text-white">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <div className="font-serif-display text-lg font-bold leading-tight tracking-tight">
                BellVault
              </div>
              <div className="font-mono-code text-[11px] text-[#4b5d73]">
                PROTOCOL 30 (BELL) · CAP-84 + CAP-87
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b9decb] bg-[#ebf7f1] px-3 py-1 text-[#0b6e4f]">
              <span className="h-2 w-2 rounded-full bg-[#0b6e4f]" />
              Live on Stellar Testnet
            </span>
            <a
              href={`https://lab.stellar.org/r/testnet/contract/${deployment.contractId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d8e0ea] bg-white px-3 py-1 text-[#0c1724] hover:border-[#0052cc] hover:text-[#0052cc]"
            >
              Inspect Contract
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-5 py-8">
        {/* Hero / Summary */}
        <section className="rounded-2xl border border-[#d8e0ea] bg-[#0c1724] p-7 text-white sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-center">
            <div>
              <p className="font-mono-code mb-3 text-xs uppercase tracking-wider text-[#9fc1ff]">
                Stellar Hacks: Full Orbit · Soroban SDK 30.1.0
              </p>
              <h1 className="font-serif-display text-3xl font-bold leading-tight sm:text-4xl">
                One Soroban contract. Infinite{" "}
                <span className="text-[#7fb2ff]">W...</span> invoice addresses.
                Post-quantum treasury release.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#c6d6e8] sm:text-base">
                BellVault combines Stellar Protocol 30&apos;s two headline smart-account
                upgrades into a working escrow vault: <strong>CAP-84 muxed contract
                addresses</strong> eliminate per-invoice contract bloat, and{" "}
                <strong>CAP-87 native NIST ML-DSA-44 verification</strong> protects
                high-value releases above {deployment.pqThresholdXlm} XLM on-chain.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={`${EXPLORER_BASE}/tx/${deployment.txs.releasePq}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0052cc] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0747a6]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verify Live PQ Release Tx
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="#playground"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#345070] bg-[#132438] px-4 py-2.5 text-sm font-semibold text-white hover:border-[#7fb2ff]"
                >
                  <KeyRound className="h-4 w-4" />
                  Try ML-DSA-44 Signer
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-[#223952] bg-[#112031] p-4">
                <div className="font-mono-code text-[11px] text-[#8fa9c6]">CONTRACT ID</div>
                <div className="font-mono-code mt-1.5 flex items-center justify-between gap-1 text-xs font-semibold text-white">
                  <span>{shortKey(deployment.contractId, 5, 5)}</span>
                  <button
                    type="button"
                    onClick={() => copy(deployment.contractId, "cid")}
                    className="rounded p-1 text-[#9fc1ff] hover:bg-[#1e3550]"
                    title="Copy contract ID"
                  >
                    {copiedId === "cid" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#36b37e]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-[#223952] bg-[#112031] p-4">
                <div className="font-mono-code text-[11px] text-[#8fa9c6]">PQ THRESHOLD</div>
                <div className="mt-1.5 text-xl font-bold text-white">
                  {deployment.pqThresholdXlm} XLM
                </div>
              </div>
              <div className="rounded-xl border border-[#223952] bg-[#112031] p-4">
                <div className="font-mono-code text-[11px] text-[#8fa9c6]">WASM SIZE</div>
                <div className="mt-1.5 text-xl font-bold text-[#7fb2ff]">
                  {(deployment.wasmSizeBytes / 1024).toFixed(1)} KB
                </div>
              </div>
              <div className="rounded-xl border border-[#223952] bg-[#112031] p-4">
                <div className="font-mono-code text-[11px] text-[#8fa9c6]">ED25519 GUARD</div>
                <div className="mt-1.5 text-sm font-bold text-[#36b37e]">
                  {deployment.ed25519BlockedOnPqInvoice ? "Blocked ≥ 50 XLM" : "Checking"}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Verified Testnet Invoices */}
        <section className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif-display text-xl font-bold">
                Verified Testnet Escrow Ledger
              </h2>
              <p className="mt-1 text-sm text-[#4b5d73]">
                Real transactions executed against{" "}
                <code className="font-mono-code rounded bg-[#f0f4f8] px-1.5 py-0.5 text-xs">
                  {shortKey(deployment.contractId, 6, 6)}
                </code>{" "}
                on Stellar Testnet.
              </p>
            </div>
            <span className="font-mono-code rounded-md border border-[#d8e0ea] bg-[#f8fafc] px-2.5 py-1 text-xs text-[#4b5d73]">
              Single contract · 3 distinct W... deposit addresses
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] text-xs uppercase tracking-wide text-[#5a6d82]">
                  <th className="py-2.5 pr-4">Mux ID</th>
                  <th className="py-2.5 pr-4">Invoice</th>
                  <th className="py-2.5 pr-4">CAP-84 W... Address</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Auth Tier</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2f7]">
                {deployment.verifiedInvoices.map((inv) => {
                  const isPq = inv.tier.includes("ML-DSA");
                  return (
                    <tr key={inv.muxId} className="align-middle">
                      <td className="font-mono-code py-3.5 pr-4 font-semibold">
                        #{inv.muxId}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-[#0c1724]">
                        {inv.label}
                      </td>
                      <td className="font-mono-code py-3.5 pr-4 text-xs text-[#334e68]">
                        <button
                          type="button"
                          onClick={() => copy(inv.muxedAddress, `w-${inv.muxId}`)}
                          className="inline-flex items-center gap-1.5 rounded bg-[#f4f6f9] px-2 py-1 hover:bg-[#e8eff7]"
                        >
                          <span>{shortKey(inv.muxedAddress, 8, 6)}</span>
                          {copiedId === `w-${inv.muxId}` ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0b6e4f]" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#4b5d73]" />
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 pr-4 font-semibold">
                        {inv.amountXlm} XLM
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isPq
                              ? "bg-[#eef2ff] text-[#4338ca]"
                              : "bg-[#f1f5f9] text-[#334155]"
                          }`}
                        >
                          {inv.tier}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-xs font-semibold text-[#0b6e4f]">
                        {inv.status}
                      </td>
                      <td className="py-3.5">
                        {inv.txHash ? (
                          <a
                            href={`${EXPLORER_BASE}/tx/${inv.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052cc] hover:underline"
                          >
                            Explorer
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Two-column Interactive Protocol 30 Tools */}
        <section id="playground" className="grid gap-6 lg:grid-cols-2">
          {/* CAP-84 W... Address Generator */}
          <div className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
            <div className="flex items-center gap-2 text-[#0052cc]">
              <QrCode className="h-4 w-4" />
              <span className="font-mono-code text-xs font-semibold uppercase tracking-wide">
                CAP-84 · Muxed Contract Address
              </span>
            </div>
            <h2 className="font-serif-display mt-2 text-xl font-bold">
              Deterministic <code className="font-mono-code text-lg">W...</code>{" "}
              Deposit Router
            </h2>
            <p className="mt-1 text-sm text-[#4b5d73]">
              Enter any 64-bit invoice ID to derive its unique Protocol 30{" "}
              <code className="font-mono-code">W...</code> address backed by this
              single deployed contract.
            </p>

            <div className="mt-5">
              <label
                htmlFor="mux-id"
                className="block text-xs font-semibold uppercase tracking-wide text-[#4b5d73]"
              >
                64-bit Invoice / Sub-Account ID
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="mux-id"
                  value={muxInput}
                  onChange={(e) => setMuxInput(e.target.value)}
                  className="font-mono-code w-full rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                  placeholder="10002"
                />
                {["10001", "10002", "10003"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMuxInput(preset)}
                    className="font-mono-code shrink-0 rounded-lg border border-[#d8e0ea] bg-[#f8fafc] px-2.5 py-2 text-xs font-semibold hover:border-[#0052cc]"
                  >
                    #{preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center gap-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:flex-row">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="CAP-84 W... deposit QR code"
                  className="h-32 w-32 shrink-0 rounded-lg border border-[#d8e0ea] bg-white p-1"
                />
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <div className="font-mono-code text-[11px] font-semibold text-[#4b5d73]">
                  ENCODED W... STRKEY (40-BYTE PAYLOAD + CRC16)
                </div>
                <div className="font-mono-code break-all rounded-lg border border-[#d8e0ea] bg-white p-2.5 text-xs text-[#0c1724]">
                  {derivedMux || "Enter a numeric mux ID"}
                </div>
                <button
                  type="button"
                  onClick={() => derivedMux && copy(derivedMux, "derived-w")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052cc] hover:underline"
                >
                  {copiedId === "derived-w" ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      Copied W... address
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy deposit address
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* CAP-87 ML-DSA-44 Interactive Signer */}
          <div className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
            <div className="flex items-center gap-2 text-[#4f46e5]">
              <KeyRound className="h-4 w-4" />
              <span className="font-mono-code text-xs font-semibold uppercase tracking-wide">
                CAP-87 · FIPS 204 ML-DSA-44
              </span>
            </div>
            <h2 className="font-serif-display mt-2 text-xl font-bold">
              Post-Quantum Sign &amp; Tamper Check
            </h2>
            <p className="mt-1 text-sm text-[#4b5d73]">
              Generate a real <strong>1,312-byte</strong> ML-DSA-44 public key in your
              browser, sign the canonical release payload (
              <strong>2,420-byte</strong> signature), and verify tamper rejection.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="pq-payload"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#4b5d73]"
                >
                  Canonical Release Payload
                </label>
                <input
                  id="pq-payload"
                  value={pqPayload}
                  onChange={(e) => {
                    setPqPayload(e.target.value);
                    setPqStatus("idle");
                  }}
                  className="font-mono-code mt-1 w-full rounded-lg border border-[#cbd5e1] px-3 py-2 text-xs focus:border-[#4f46e5] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pqBusy}
                  onClick={handleGenerateKeypair}
                  className="rounded-lg bg-[#0c1724] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a2c42] disabled:opacity-50"
                >
                  1. Generate ML-DSA-44 Keypair
                </button>
                <button
                  type="button"
                  disabled={!pqSecBytes || pqBusy}
                  onClick={handleSignPayload}
                  className="rounded-lg bg-[#4f46e5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-40"
                >
                  2. Sign Payload
                </button>
                <button
                  type="button"
                  disabled={!pqSigBytes}
                  onClick={() => handleVerify(false)}
                  className="rounded-lg border border-[#0b6e4f] bg-[#ebf7f1] px-3.5 py-2 text-xs font-semibold text-[#0b6e4f] disabled:opacity-40"
                >
                  3. Verify Valid
                </button>
                <button
                  type="button"
                  disabled={!pqSigBytes}
                  onClick={() => handleVerify(true)}
                  className="rounded-lg border border-[#b91c1c] bg-[#fef2f2] px-3.5 py-2 text-xs font-semibold text-[#b91c1c] disabled:opacity-40"
                >
                  Test Tamper
                </button>
              </div>

              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs">
                <div className="flex items-center justify-between text-[#4b5d73]">
                  <span className="font-mono-code font-semibold">
                    Public Key: {pqPubBytes ? `${pqPubBytes.length} bytes` : "—"}
                  </span>
                  <span className="font-mono-code font-semibold">
                    Signature: {pqSigBytes ? `${pqSigBytes.length} bytes` : "—"}
                  </span>
                </div>
                {pqPubHex && (
                  <p className="font-mono-code mt-2 truncate text-[11px] text-[#334e68]">
                    pk: {pqPubHex.slice(0, 72)}…
                  </p>
                )}
                {pqSigHex && (
                  <p className="font-mono-code mt-1 truncate text-[11px] text-[#334e68]">
                    sig: {pqSigHex.slice(0, 72)}…
                  </p>
                )}
                {pqStatus === "valid" && (
                  <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#ebf7f1] px-3 py-2 font-semibold text-[#0b6e4f]">
                    <ShieldCheck className="h-4 w-4" />
                    ML-DSA-44 SIGNATURE VALID — Accepted by CAP-87 verifier
                  </div>
                )}
                {pqStatus === "invalid" && (
                  <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#fef2f2] px-3 py-2 font-semibold text-[#b91c1c]">
                    <ShieldAlert className="h-4 w-4" />
                    SIGNATURE REJECTED — Tampered payload detected
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Judge Independent CLI Verification */}
        <section className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
          <div className="flex items-center gap-2 text-[#0c1724]">
            <Terminal className="h-4 w-4 text-[#0052cc]" />
            <h2 className="font-serif-display text-lg font-bold">
              Independent Judge Verification (Stellar CLI v30)
            </h2>
          </div>
          <pre className="font-mono-code mt-3 overflow-x-auto rounded-xl bg-[#0c1724] p-4 text-xs leading-relaxed text-[#d7e5f5]">
{`# Read vault config (includes 1,312-byte ML-DSA-44 pubkey & 50 XLM threshold)
stellar contract invoke --id ${deployment.contractId} --network testnet -- get_config

# Read aggregate stats proving both Ed25519 & ML-DSA-44 releases executed
stellar contract invoke --id ${deployment.contractId} --network testnet -- get_stats

# Inspect post-quantum release invoice #10002 (released_with_pq: true)
stellar contract invoke --id ${deployment.contractId} --network testnet -- get_invoice --mux_id 10002`}
          </pre>
        </section>
      </main>
    </div>
  );
}
