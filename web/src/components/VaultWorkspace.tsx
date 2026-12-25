"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowDownRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import VaultNav from "@/components/VaultNav";
import deployment from "@/lib/deployment.json";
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

  const [label, setLabel] = useState("Q1 API Integration Milestone");
  const [amountXlm, setAmountXlm] = useState("85");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<ActionBanner | null>(null);

  const [selectedInvoice, setSelectedInvoice] = useState<LiveInvoiceView | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch("/api/vault/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load live vault data from Stellar Testnet");
      setState(data as LiveVaultState);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Connection error");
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
      width: 220,
      color: { dark: "#0C0C0C", light: "#FFFFFF" },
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
      // clipboard unavailable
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
            title: `Blocked by Vault Safety Rule (${data.code})`,
            detail: data.error,
          });
        } else {
          setBanner({
            kind: "error",
            title: "Action Failed",
            detail: data.error || "Could not complete this action",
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
    <div className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-36 -bottom-36 h-[420px] w-[420px] rounded-full border-[52px] border-[#171717]"
      />

      <VaultNav contractId={state?.contractId || deployment.contractId} />

      <main className="relative z-10 mx-auto max-w-6xl space-y-7 px-5 pt-6 pb-20">
        {/* Title Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-end gap-2.5">
              <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                Live Vault
              </h1>
              <ArrowDownRight className="mb-1 h-6 w-6 text-[#e4572e] sm:h-7 sm:w-7" />
            </div>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#a8a8a8] sm:text-sm">
              Interactive demo running live on Stellar Testnet. Every button sends a real
              test transaction using pre-funded demo wallets and a Testnet-only quantum-safe
              key — no wallet setup required.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {state && (
              <a
                href={`https://lab.stellar.org/r/testnet/contract/${state.contractId}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono-code inline-flex min-h-[40px] items-center gap-1.5 border border-[#323232] bg-[#141414] px-3 py-2 text-xs text-[#cfcfcf] hover:border-[#767676] hover:text-white"
              >
                {shortKey(state.contractId, 6, 6)}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={loadState}
              disabled={loading || busyKey !== null}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 border border-[#323232] bg-[#141414] px-3.5 py-2 text-xs font-medium text-[#ececec] hover:border-[#767676] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Live Action Receipt / Policy Block Banner */}
        {banner && (
          <div
            className={`border p-4 text-sm ${
              banner.kind === "success"
                ? "border-[#2a6f54] bg-[#0f241c] text-[#c9f3e2]"
                : banner.kind === "blocked"
                  ? "border-[#99631f] bg-[#24190c] text-[#f7dca8]"
                  : "border-[#8f302c] bg-[#261110] text-[#fcc7c4]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold">
                  {banner.kind === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38b885]" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#dfa042]" />
                  )}
                  <span>{banner.title}</span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">{banner.detail}</p>
                {banner.muxedAddress && (
                  <p className="font-mono-code break-all pt-1 text-[11px] text-[#ececec]">
                    Invoice Deposit Address (W…): {banner.muxedAddress}
                  </p>
                )}
              </div>
              {banner.txHash && (
                <a
                  href={`${EXPLORER_BASE}/tx/${banner.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded bg-[#ececec] px-3.5 py-2 text-xs font-semibold text-[#0c0c0c] hover:bg-white"
                >
                  View Receipt on Stellar Expert
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {loadError && (
          <div className="border border-[#8f302c] bg-[#261110] p-4 text-sm text-[#fcc7c4]">
            Could not reach Stellar Testnet: {loadError}
          </div>
        )}

        {/* Sharp Architectural Metrics + Live Token Policies */}
        {state && (
          <section className="grid gap-4 md:grid-cols-3">
            <div className="border border-[#2b2b2b] bg-[#141414] p-5">
              <div className="border-l-2 border-white pl-3">
                <div className="font-mono-code text-[10px] tracking-widest text-[#8e8e8e]">
                  VAULT OVERVIEW
                </div>
                <div className="text-xs font-medium text-[#d4d4d4]">
                  Live Testnet Activity
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2">
                <div>
                  <div className="font-mono-code text-2xl font-bold text-white">
                    {state.stats.totalInvoices}
                  </div>
                  <div className="text-[11px] text-[#8e8e8e]">Invoices</div>
                </div>
                <div>
                  <div className="font-mono-code text-2xl font-bold text-[#38b885]">
                    {state.stats.releasedCount}
                  </div>
                  <div className="text-[11px] text-[#8e8e8e]">Paid Out</div>
                </div>
                <div>
                  <div className="font-mono-code text-2xl font-bold text-[#dfa042]">
                    {state.stats.pqReleasedCount}
                  </div>
                  <div className="text-[11px] text-[#8e8e8e]">Quantum-Safe</div>
                </div>
              </div>
            </div>

            {state.policies.map((pol) => {
              const pct = Math.min(
                100,
                pol.windowCap24h > 0
                  ? Math.round((pol.windowSpent24h / pol.windowCap24h) * 100)
                  : 0,
              );
              return (
                <div
                  key={pol.symbol}
                  className="border border-[#2b2b2b] bg-[#141414] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="border-l-2 border-[#dfa042] pl-3">
                      <div className="font-mono-code text-[10px] tracking-widest text-[#8e8e8e]">
                        PAYOUT RULES
                      </div>
                      <div className="text-sm font-semibold text-white">
                        {pol.symbol} Vault
                      </div>
                    </div>
                    <span className="font-mono-code border border-[#2f2f2f] bg-[#1c1c1c] px-2 py-0.5 text-[11px] text-[#cfcfcf]">
                      Held: {pol.escrowedBalance} {pol.symbol}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-baseline justify-between text-[#a8a8a8]">
                      <span>Quantum lock starts at</span>
                      <strong className="font-mono-code text-sm text-[#dfa042]">
                        &ge; {pol.pqThreshold} {pol.symbol}
                      </strong>
                    </div>
                    <div className="flex items-baseline justify-between text-[#a8a8a8]">
                      <span>24h normal payout limit</span>
                      <strong className="font-mono-code text-sm text-[#ececec]">
                        {pol.windowSpent24h} / {pol.windowCap24h} {pol.symbol}
                      </strong>
                    </div>
                    <div className="h-1 w-full bg-[#242424]">
                      <div
                        className="h-full bg-[#e4572e]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Create Live Invoice Panel */}
        <section className="border border-[#2b2b2b] bg-[#141414] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-medium text-white">
                Create a New Test Invoice
              </h2>
              <p className="mt-0.5 text-xs text-[#9c9c9c]">
                Creates a new invoice on Stellar Testnet with its own unique{" "}
                <code className="font-mono-code text-[#ececec]">W...</code> deposit address
                (CAP-84).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setLabel("Quick Logo Audit");
                  setAmountXlm("20");
                }}
                className="min-h-[36px] cursor-pointer border border-[#323232] bg-[#1a1a1a] px-3 py-1.5 text-xs font-medium text-[#d4d4d4] hover:border-[#767676]"
              >
                20 XLM (Normal payout)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLabel("Protocol Security Audit");
                  setAmountXlm("85");
                }}
                className="min-h-[36px] cursor-pointer border border-[#6e4b1e] bg-[#21190e] px-3 py-1.5 text-xs font-medium text-[#dfa042] hover:border-[#dfa042]"
              >
                85 XLM (Quantum-safe)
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
            className="mt-5 grid gap-3 sm:grid-cols-[1.5fr_0.85fr_auto]"
          >
            <div>
              <label
                htmlFor="inv-label"
                className="block text-xs font-medium text-[#b0b0b0]"
              >
                What is this invoice for?
              </label>
              <input
                id="inv-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full border border-[#333333] bg-[#0e0e0e] px-3 py-2 text-sm text-white placeholder-[#666] focus:border-[#dfa042]"
              />
            </div>

            <div>
              <label
                htmlFor="inv-amt"
                className="block text-xs font-medium text-[#b0b0b0]"
              >
                Amount (XLM) —{" "}
                <span className={willRequirePq ? "text-[#dfa042]" : "text-[#38b885]"}>
                  {willRequirePq ? "Needs quantum-safe approval" : "Normal approval allowed"}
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
                className="font-mono-code mt-1.5 min-h-[44px] w-full border border-[#333333] bg-[#0e0e0e] px-3 py-2 text-sm text-white focus:border-[#dfa042]"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={busyKey !== null || !state?.sandboxReady}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded bg-[#e4572e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#cf4821] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
              >
                {busyKey === "create" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {busyKey === "create" ? "Creating…" : "Create Invoice"}
              </button>
            </div>
          </form>
        </section>

        {/* Live Escrow Ledger Table */}
        <section className="border border-[#2b2b2b] bg-[#141414] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-medium text-white">
                Live Escrow Invoices
              </h2>
              <p className="text-xs text-[#9c9c9c]">
                Stored directly on Stellar Testnet and updated live.
              </p>
            </div>
            {state && (
              <span className="font-mono-code text-[11px] text-[#7c7c7c]">
                Updated {new Date(state.fetchedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {loading && !state ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#9c9c9c]">
              <Loader2 className="h-4 w-4 animate-spin text-[#e4572e]" />
              Loading live invoices from Stellar Testnet…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2a2a2a] font-mono-code text-[11px] uppercase tracking-wider text-[#8a8a8a]">
                    <th className="py-3 pr-3">ID</th>
                    <th className="py-3 pr-3">Invoice</th>
                    <th className="py-3 pr-3">Deposit Address (W…)</th>
                    <th className="py-3 pr-3">Amount</th>
                    <th className="py-3 pr-3">Status</th>
                    <th className="py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222222]">
                  {(state?.invoices || []).map((inv) => {
                    const isBusy = busyKey?.endsWith(`-${inv.muxId}`);
                    const statusLabel =
                      inv.status === "Open"
                        ? "Unpaid"
                        : inv.status === "Funded"
                          ? "Held in Escrow"
                          : inv.status === "Released"
                            ? inv.releasedWithPq
                              ? "Paid Out (Quantum-Safe)"
                              : "Paid Out"
                            : inv.status;
                    return (
                      <tr key={inv.muxId} className="align-middle">
                        <td className="font-mono-code whitespace-nowrap py-4 pr-3 font-semibold text-white">
                          #{inv.muxId}
                        </td>
                        <td className="py-4 pr-3">
                          <div className="font-medium text-[#ececec]">{inv.label}</div>
                          <div className="mt-1 flex items-center gap-2 text-[11px]">
                            <span
                              className={`font-mono-code ${
                                inv.requiresPqAtCreation
                                  ? "text-[#dfa042]"
                                  : "text-[#8e8e8e]"
                              }`}
                            >
                              {inv.requiresPqAtCreation
                                ? "Quantum-safe payout"
                                : "Normal payout"}
                            </span>
                            <span className="text-[#444]">|</span>
                            <span className="font-mono-code text-[#7c7c7c]">
                              nonce {inv.nonce}
                            </span>
                          </div>
                        </td>
                        <td className="font-mono-code py-4 pr-3 text-xs">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyText(inv.muxedAddress, `w-${inv.muxId}`)}
                              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border border-[#2f2f2f] bg-[#1a1a1a] px-2.5 py-1.5 text-[#d4d4d4] hover:border-[#767676] hover:text-white"
                              title="Copy invoice W... deposit address"
                            >
                              <span>{shortKey(inv.muxedAddress, 8, 5)}</span>
                              {copiedKey === `w-${inv.muxId}` ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#38b885]" />
                              ) : (
                                <Copy className="h-3 w-3 text-[#8e8e8e]" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(inv)}
                              className="cursor-pointer border border-[#2f2f2f] bg-[#1a1a1a] p-1.5 text-[#b0b0b0] hover:border-[#dfa042] hover:text-[#dfa042]"
                              title="Show QR code"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="font-mono-code whitespace-nowrap py-4 pr-3 font-semibold text-white">
                          {inv.amount} {inv.tokenSymbol}
                        </td>
                        <td className="py-4 pr-3">
                          <span
                            className={`inline-flex items-center whitespace-nowrap border px-2.5 py-1 font-mono-code text-[11px] font-medium ${
                              inv.status === "Released"
                                ? "border-[#2a6f54] bg-[#0f241c] text-[#38b885]"
                                : inv.status === "Funded"
                                  ? "border-[#825720] bg-[#21180b] text-[#dfa042]"
                                  : inv.status === "Refunded"
                                    ? "border-[#3a3a3a] bg-[#1c1c1c] text-[#9e9e9e]"
                                    : "border-[#3f3f3f] bg-[#1b1b1b] text-[#ececec]"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="py-4">
                          <div className="flex flex-wrap items-center gap-2">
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
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded bg-[#ececec] px-3 py-1.5 text-xs font-semibold text-[#0c0c0c] hover:bg-white disabled:opacity-40"
                              >
                                {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                Pay Invoice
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
                                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 border border-[#444] bg-[#1a1a1a] px-2.5 py-1.5 text-xs font-medium text-[#ececec] hover:border-white disabled:opacity-40"
                                >
                                  Try Normal Release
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
                                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded bg-[#e4572e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#cf4821] disabled:opacity-40"
                                >
                                  {busyKey === `pq-${inv.muxId}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <KeyRound className="h-3 w-3" />
                                  )}
                                  Quantum-Safe Release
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
                                  className="min-h-[34px] cursor-pointer border border-[#303030] px-2.5 py-1.5 text-xs text-[#9c9c9c] hover:border-[#f0655d] hover:text-[#f0655d] disabled:opacity-40"
                                >
                                  Refund Client
                                </button>
                              </>
                            )}

                            {inv.knownReleaseTx && (
                              <a
                                href={`${EXPLORER_BASE}/tx/${inv.knownReleaseTx}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono-code text-xs text-[#dfa042] hover:underline"
                              >
                                Payout Receipt
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {!inv.knownReleaseTx && inv.knownFundTx && (
                              <a
                                href={`${EXPLORER_BASE}/tx/${inv.knownFundTx}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono-code text-xs text-[#dfa042] hover:underline"
                              >
                                Payment Receipt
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

        {/* Independent CLI Verification */}
        {state && (
          <section className="border border-[#2b2b2b] bg-[#141414] p-6">
            <div className="flex items-center gap-2 text-white">
              <Terminal className="h-4 w-4 text-[#e4572e]" />
              <h2 className="text-base font-medium">
                For Judges: Verify Directly with Stellar CLI v30
              </h2>
            </div>
            <pre className="font-mono-code mt-3 overflow-x-auto border border-[#262626] bg-[#0c0c0c] p-4 text-xs leading-relaxed text-[#cfcfcf]">
{`stellar contract invoke --id ${state.contractId} --source <YOUR_TESTNET_IDENTITY> --network testnet -- get_stats
stellar contract invoke --id ${state.contractId} --source <YOUR_TESTNET_IDENTITY> --network testnet -- get_invoice --mux_id 10002`}
            </pre>
          </section>
        )}
      </main>

      {/* Sharp Framed Dark QR Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="w-full max-w-md border border-[#d4d4d4] bg-[#141414] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#dfa042]">
                <ShieldCheck className="h-4 w-4" />
                <span className="font-mono-code text-xs font-semibold uppercase">
                  Invoice #{selectedInvoice.muxId} · CAP-84
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="cursor-pointer text-xs font-medium text-[#9c9c9c] hover:text-white"
              >
                Close
              </button>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-white">
              {selectedInvoice.label} ({selectedInvoice.amount}{" "}
              {selectedInvoice.tokenSymbol})
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#a8a8a8]">
              Pay through BellVault using this unique{" "}
              <code className="font-mono-code text-[#ececec]">W...</code> address so
              Stellar automatically credits invoice #{selectedInvoice.muxId}.
            </p>
            <div className="mt-5 flex justify-center">
              {qrUrl && (
                <img
                  src={qrUrl}
                  alt="Invoice deposit QR code"
                  width={184}
                  height={184}
                  className="h-46 w-46 border border-[#3a3a3a] bg-white p-2"
                />
              )}
            </div>
            <div className="font-mono-code mt-4 break-all border border-[#2c2c2c] bg-[#0c0c0c] p-3 text-xs text-[#ececec]">
              {selectedInvoice.muxedAddress}
            </div>
            <button
              type="button"
              onClick={() => copyText(selectedInvoice.muxedAddress, "modal-w")}
              className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded bg-[#e4572e] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#cf4821]"
            >
              {copiedKey === "modal-w" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Copied Deposit Address
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Deposit Address
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
