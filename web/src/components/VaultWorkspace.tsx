"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import type { LiveInvoiceView, LiveVaultState } from "@/lib/soroban-server";
import { EXPLORER_BASE, shortKey } from "@/lib/stellar";

interface ActionBanner {
  kind: "success" | "blocked" | "error";
  title: string;
  detail: string;
  txHash?: string | null;
  muxedAddress?: string | null;
}

export default function VaultWorkspace() {
  const [state, setState] = useState<LiveVaultState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create form
  const [label, setLabel] = useState("Q1 API Integration Milestone");
  const [amountXlm, setAmountXlm] = useState("85");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<ActionBanner | null>(null);

  // QR modal / inspection
  const [selectedInvoice, setSelectedInvoice] = useState<LiveInvoiceView | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch("/api/vault/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load Stellar Testnet state");
      setState(data as LiveVaultState);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "RPC fetch error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (!selectedInvoice) {
      setQrUrl("");
      return;
    }
    QRCode.toDataURL(selectedInvoice.muxedAddress, {
      margin: 1,
      width: 200,
      color: { dark: "#0C1724", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [selectedInvoice]);

  async function copyText(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  }

  async function runAction(
    key: string,
    payload: {
      action: "create" | "fund" | "release_standard" | "release_pq" | "refund_pq";
      label?: string;
      amountXlm?: number;
      muxId?: number;
    },
  ) {
    setBusyKey(key);
    setBanner(null);
    try {
      const res = await fetch("/api/vault/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.policyBlocked) {
          setBanner({
            kind: "blocked",
            title: `On-Chain Policy Guard Triggered (${data.code})`,
            detail: data.error,
          });
        } else {
          setBanner({
            kind: "error",
            title: data.code || "Transaction Failed",
            detail: data.error || "Could not complete action",
          });
        }
        return;
      }

      setBanner({
        kind: "success",
        title: "Confirmed on Stellar Testnet",
        detail: data.message,
        txHash: data.txHash,
        muxedAddress: data.muxedAddress,
      });
      await loadState();
    } catch (e) {
      setBanner({
        kind: "error",
        title: "Network Error",
        detail: e instanceof Error ? e.message : "Request failed",
      });
    } finally {
      setBusyKey(null);
    }
  }

  const parsedAmount = Number(amountXlm);
  const willRequirePq = Number.isFinite(parsedAmount) && parsedAmount >= 50;

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#0c1724]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#d8e0ea] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8e0ea] px-2.5 py-1.5 text-xs font-semibold text-[#4b5d73] hover:border-[#0c1724] hover:text-[#0c1724]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Overview
            </Link>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0c1724] text-white">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <div className="font-serif-display text-base font-bold leading-none">
                  BellVault Live Vault
                </div>
                <div className="font-mono-code mt-0.5 text-[11px] text-[#4b5d73]">
                  TESTNET SANDBOX · LIVE SOROBAN RPC
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {state && (
              <a
                href={`https://lab.stellar.org/r/testnet/contract/${state.contractId}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono-code hidden items-center gap-1.5 rounded-lg border border-[#d8e0ea] bg-[#f8fafc] px-2.5 py-1.5 text-xs text-[#334e68] hover:border-[#0052cc] sm:inline-flex"
              >
                {shortKey(state.contractId, 6, 6)}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={loadState}
              disabled={loading || busyKey !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8e0ea] bg-white px-3 py-1.5 text-xs font-semibold text-[#0c1724] hover:border-[#0052cc] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh RPC
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-7">
        {/* Sandbox Notice */}
        <div className="rounded-xl border border-[#c7d7ee] bg-[#edf4ff] px-4 py-3 text-xs leading-relaxed text-[#1d3b66]">
          <strong>Testnet Sandbox Mode:</strong> Actions below submit{" "}
          <strong>real transactions on Stellar Testnet</strong> using Friendbot-funded
          demo accounts and a server-side Testnet-only ML-DSA-44 sandbox key so
          judges can test CAP-84 <code className="font-mono-code">W...</code>{" "}
          deposits and CAP-87 <code className="font-mono-code">ml_dsa_44_verify</code>{" "}
          immediately without wallet setup. Production treasuries keep ML-DSA-44 keys
          offline / in dedicated signers.
        </div>

        {/* Live Action Receipt / Block Banner */}
        {banner && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              banner.kind === "success"
                ? "border-[#a7dfca] bg-[#ebf7f1] text-[#094e38]"
                : banner.kind === "blocked"
                  ? "border-[#f3c68f] bg-[#fff8eb] text-[#7c3d09]"
                  : "border-[#f5b7b7] bg-[#fef2f2] text-[#991b1b]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  {banner.kind === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                  )}
                  <span>{banner.title}</span>
                </div>
                <p className="text-xs leading-relaxed opacity-95">{banner.detail}</p>
                {banner.muxedAddress && (
                  <p className="font-mono-code break-all pt-1 text-[11px]">
                    W... Address: {banner.muxedAddress}
                  </p>
                )}
              </div>
              {banner.txHash && (
                <a
                  href={`${EXPLORER_BASE}/tx/${banner.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0c1724] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1a2c42]"
                >
                  View Tx on Stellar Expert
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-[#f5b7b7] bg-[#fef2f2] p-4 text-sm text-[#991b1b]">
            RPC Error: {loadError}
          </div>
        )}

        {/* Live On-Chain Policies + Stats */}
        {state && (
          <section className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#d8e0ea] bg-white p-5">
              <div className="font-mono-code text-[11px] font-semibold uppercase tracking-wide text-[#4b5d73]">
                Live Contract Totals
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div>
                  <div className="text-2xl font-bold">{state.stats.totalInvoices}</div>
                  <div className="text-[11px] text-[#4b5d73]">Invoices</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#0b6e4f]">
                    {state.stats.releasedCount}
                  </div>
                  <div className="text-[11px] text-[#4b5d73]">Released</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#4f46e5]">
                    {state.stats.pqReleasedCount}
                  </div>
                  <div className="text-[11px] text-[#4b5d73]">PQ Verified</div>
                </div>
              </div>
            </div>

            {state.policies.map((pol) => (
              <div
                key={pol.symbol}
                className="rounded-2xl border border-[#d8e0ea] bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-code text-xs font-bold text-[#0c1724]">
                    {pol.symbol} POLICY (ON-CHAIN)
                  </span>
                  <span className="rounded-full bg-[#f0f4f8] px-2 py-0.5 font-mono-code text-[11px] text-[#334e68]">
                    Escrowed: {pol.escrowedBalance} {pol.symbol}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline justify-between text-xs text-[#4b5d73]">
                  <span>PQ Threshold:</span>
                  <strong className="font-mono-code text-sm text-[#4f46e5]">
                    &ge; {pol.pqThreshold} {pol.symbol}
                  </strong>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between text-xs text-[#4b5d73]">
                  <span>24h Ed25519 Cap:</span>
                  <strong className="font-mono-code text-sm text-[#0c1724]">
                    {pol.windowSpent24h} / {pol.windowCap24h} {pol.symbol}
                  </strong>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Create New Live Invoice */}
        <section className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-lg font-bold">
                Create Live Escrow Invoice
              </h2>
              <p className="text-xs text-[#4b5d73]">
                Allocates the next 64-bit <code className="font-mono-code">mux_id</code>{" "}
                on Stellar Testnet and derives its unique CAP-84{" "}
                <code className="font-mono-code">W...</code> deposit address.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLabel("Quick Logo Audit");
                  setAmountXlm("20");
                }}
                className="rounded-lg border border-[#d8e0ea] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-semibold text-[#334e68] hover:border-[#0052cc]"
              >
                Preset: 20 XLM (Standard)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLabel("Protocol Security Audit");
                  setAmountXlm("85");
                }}
                className="rounded-lg border border-[#c7d2fe] bg-[#eef2ff] px-2.5 py-1.5 text-xs font-semibold text-[#4338ca] hover:border-[#4f46e5]"
              >
                Preset: 85 XLM (Quantum-Guarded)
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction("create", {
                action: "create",
                label,
                amountXlm: Number(amountXlm),
              });
            }}
            className="mt-4 grid gap-3 sm:grid-cols-[1.5fr_0.8fr_auto]"
          >
            <div>
              <label htmlFor="inv-label" className="block text-xs font-semibold text-[#4b5d73]">
                Invoice Description
              </label>
              <input
                id="inv-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inv-amt" className="block text-xs font-semibold text-[#4b5d73]">
                Amount (XLM) —{" "}
                <span className={willRequirePq ? "text-[#4f46e5]" : "text-[#0b6e4f]"}>
                  {willRequirePq ? "ML-DSA-44 Required" : "Ed25519 Allowed"}
                </span>
              </label>
              <input
                id="inv-amt"
                type="number"
                min="1"
                max="500"
                step="1"
                value={amountXlm}
                onChange={(e) => setAmountXlm(e.target.value)}
                required
                className="font-mono-code mt-1 w-full rounded-lg border border-[#cbd5e1] px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={busyKey !== null || !state?.sandboxReady}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0052cc] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0747a6] disabled:opacity-50 sm:w-auto"
              >
                {busyKey === "create" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create on Testnet
              </button>
            </div>
          </form>
        </section>

        {/* Live Escrow Ledger Table */}
        <section className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-lg font-bold">
                Live On-Chain Escrow Invoices
              </h2>
              <p className="text-xs text-[#4b5d73]">
                Fetched directly from Stellar Testnet RPC (
                <code className="font-mono-code">soroban-testnet.stellar.org</code>).
              </p>
            </div>
            {state && (
              <span className="font-mono-code text-[11px] text-[#5a6d82]">
                Last synced: {new Date(state.fetchedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {loading && !state ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#4b5d73]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Querying Stellar Testnet RPC...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] text-xs uppercase tracking-wide text-[#5a6d82]">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 pr-3">Invoice</th>
                    <th className="py-2.5 pr-3">CAP-84 W... Address</th>
                    <th className="py-2.5 pr-3">Amount</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5">Live Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2f7]">
                  {(state?.invoices || []).map((inv) => {
                    const isBusy = busyKey?.endsWith(`-${inv.muxId}`);
                    return (
                      <tr key={inv.muxId} className="align-middle">
                        <td className="font-mono-code py-3.5 pr-3 font-semibold">
                          #{inv.muxId}
                        </td>
                        <td className="py-3.5 pr-3">
                          <div className="font-medium text-[#0c1724]">{inv.label}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                            <span
                              className={`rounded-full px-2 py-0.5 font-semibold ${
                                inv.requiresPqAtCreation
                                  ? "bg-[#eef2ff] text-[#4338ca]"
                                  : "bg-[#f1f5f9] text-[#334155]"
                              }`}
                            >
                              {inv.requiresPqAtCreation
                                ? "ML-DSA-44 Tier"
                                : "Ed25519 Tier"}
                            </span>
                            <span className="font-mono-code text-[#5a6d82]">
                              nonce={inv.nonce}
                            </span>
                          </div>
                        </td>
                        <td className="font-mono-code py-3.5 pr-3 text-xs">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyText(inv.muxedAddress, `w-${inv.muxId}`)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-[#f4f6f9] px-2 py-1 text-[#334e68] hover:bg-[#e8eff7]"
                              title="Copy CAP-84 W... address"
                            >
                              <span>{shortKey(inv.muxedAddress, 8, 5)}</span>
                              {copiedKey === `w-${inv.muxId}` ? (
                                <CheckCircle2 className="h-3 w-3 text-[#0b6e4f]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(inv)}
                              className="rounded border border-[#d8e0ea] p-1 text-[#4b5d73] hover:border-[#0052cc] hover:text-[#0052cc]"
                              title="Show QR code"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="font-mono-code whitespace-nowrap py-3.5 pr-3 font-semibold">
                          {inv.amount} {inv.tokenSymbol}
                        </td>
                        <td className="py-3.5 pr-3">
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                              inv.status === "Released"
                                ? "bg-[#ebf7f1] text-[#0b6e4f]"
                                : inv.status === "Funded"
                                  ? "bg-[#fff8eb] text-[#9a4b0b]"
                                  : inv.status === "Refunded"
                                    ? "bg-[#f1f5f9] text-[#475569]"
                                    : "bg-[#eef4ff] text-[#0052cc]"
                            }`}
                          >
                            {inv.status}
                            {inv.status === "Released" && inv.releasedWithPq && " · PQ"}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {inv.status === "Open" && (
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() =>
                                  runAction(`fund-${inv.muxId}`, {
                                    action: "fund",
                                    muxId: inv.muxId,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c1724] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2c42] disabled:opacity-40"
                              >
                                {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                Deposit via W...
                              </button>
                            )}

                            {inv.status === "Funded" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(`std-${inv.muxId}`, {
                                      action: "release_standard",
                                      muxId: inv.muxId,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0c1724] hover:border-[#0c1724] disabled:opacity-40"
                                >
                                  Try Ed25519
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(`pq-${inv.muxId}`, {
                                      action: "release_pq",
                                      muxId: inv.muxId,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-40"
                                >
                                  {busyKey === `pq-${inv.muxId}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <KeyRound className="h-3 w-3" />
                                  )}
                                  Sign ML-DSA-44 &amp; Release
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(`ref-${inv.muxId}`, {
                                      action: "refund_pq",
                                      muxId: inv.muxId,
                                    })
                                  }
                                  className="rounded-lg border border-[#e2e8f0] px-2.5 py-1.5 text-xs font-medium text-[#5a6d82] hover:border-[#991b1b] hover:text-[#991b1b] disabled:opacity-40"
                                >
                                  PQ Refund
                                </button>
                              </>
                            )}

                            {inv.knownReleaseTx && (
                              <a
                                href={`${EXPLORER_BASE}/tx/${inv.knownReleaseTx}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052cc] hover:underline"
                              >
                                Release Tx
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {!inv.knownReleaseTx && inv.knownFundTx && (
                              <a
                                href={`${EXPLORER_BASE}/tx/${inv.knownFundTx}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052cc] hover:underline"
                              >
                                Deposit Tx
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* CLI Verification */}
        {state && (
          <section className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#0052cc]" />
              <h2 className="font-serif-display text-base font-bold">
                Verify Independently via Stellar CLI v30
              </h2>
            </div>
            <pre className="font-mono-code mt-3 overflow-x-auto rounded-xl bg-[#0c1724] p-4 text-xs leading-relaxed text-[#d7e5f5]">
{`stellar contract invoke --id ${state.contractId} --source <YOUR_TESTNET_KEY> --network testnet -- get_stats
stellar contract invoke --id ${state.contractId} --source <YOUR_TESTNET_KEY> --network testnet -- get_invoice --mux_id 10002`}
            </pre>
          </section>
        )}
      </main>

      {/* QR Deposit Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c1724]/60 p-4"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#d8e0ea] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#0052cc]">
                <ShieldCheck className="h-4 w-4" />
                <span className="font-mono-code text-xs font-bold uppercase">
                  CAP-84 Invoice #{selectedInvoice.muxId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="text-xs font-semibold text-[#4b5d73] hover:text-[#0c1724]"
              >
                Close
              </button>
            </div>
            <h3 className="font-serif-display mt-2 text-lg font-bold">
              {selectedInvoice.label} ({selectedInvoice.amount} {selectedInvoice.tokenSymbol})
            </h3>
            <p className="mt-1 text-xs text-[#4b5d73]">
              Canonical deposit path: pass this <code className="font-mono-code">W...</code>{" "}
              address to <code className="font-mono-code">fund_invoice(to, payer)</code> so
              the SAC emits <code className="font-mono-code">to_muxed_id={selectedInvoice.muxId}</code>.
            </p>
            <div className="mt-4 flex justify-center">
              {qrUrl && (
                <img
                  src={qrUrl}
                  alt="W... Muxed Contract QR"
                  className="h-44 w-44 rounded-xl border border-[#d8e0ea] p-2"
                />
              )}
            </div>
            <div className="font-mono-code mt-4 break-all rounded-lg border border-[#d8e0ea] bg-[#f8fafc] p-3 text-xs">
              {selectedInvoice.muxedAddress}
            </div>
            <button
              type="button"
              onClick={() => copyText(selectedInvoice.muxedAddress, "modal-w")}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0c1724] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1a2c42]"
            >
              {copiedKey === "modal-w" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#36b37e]" />
                  Copied CAP-84 W... Address
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy CAP-84 W... Address
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
