import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, Lock, ShieldCheck, Layers } from "lucide-react";
import deployment from "@/lib/deployment.json";
import { EXPLORER_BASE, shortKey } from "@/lib/stellar";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#0c1724]">
      {/* Sticky Nav */}
      <header className="sticky top-0 z-20 border-b border-[#d8e0ea] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0c1724] text-white">
              <Lock className="h-4 w-4" />
            </span>
            <span className="font-serif-display text-lg font-bold tracking-tight">
              BellVault
            </span>
          </Link>

          <nav className="flex items-center gap-4 text-sm font-medium">
            <a href="#how-it-works" className="hidden text-[#4b5d73] hover:text-[#0c1724] sm:inline">
              How it works
            </a>
            <a href="#security" className="hidden text-[#4b5d73] hover:text-[#0c1724] sm:inline">
              Security model
            </a>
            <Link
              href="/vault"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c1724] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1a2c42] sm:text-sm"
            >
              Open Live Vault
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-5 py-12 sm:py-16">
        {/* Hero */}
        <section className="grid gap-10 lg:grid-cols-[1.25fr_0.95fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c7d5e5] bg-white px-3 py-1 text-xs font-medium text-[#334e68]">
              <span className="h-2 w-2 rounded-full bg-[#0b6e4f]" />
              Live on Stellar Testnet · Protocol 30 (&ldquo;Bell&rdquo;)
            </div>

            <h1 className="font-serif-display mt-5 text-4xl font-bold leading-[1.12] tracking-tight text-[#0c1724] sm:text-5xl">
              One escrow contract. One deposit address per invoice. Quantum-safe
              payouts.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#425466]">
              BellVault lets freelancers, agencies, and treasuries route every
              client invoice through a unique{" "}
              <strong className="text-[#0c1724]">CAP-84 <code className="font-mono-code">W...</code> address</strong>{" "}
              on a single Soroban contract — and enforces{" "}
              <strong className="text-[#0c1724]">CAP-87 NIST ML-DSA-44</strong>{" "}
              post-quantum verification on-chain whenever payouts cross your
              threshold or 24-hour Ed25519 cap.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/vault"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0052cc] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0747a6]"
              >
                Try Live Testnet Vault
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={`https://lab.stellar.org/r/testnet/contract/${deployment.contractId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-4 py-3 text-sm font-semibold text-[#0c1724] hover:border-[#0052cc] hover:text-[#0052cc]"
              >
                Inspect Contract
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
            <p className="mt-3 text-xs text-[#5a6d82]">
              No browser wallet required to test — the live sandbox executes real
              Soroban Testnet transactions with clickable Stellar Expert proofs.
            </p>
          </div>

          {/* Live Proof Card */}
          <div className="rounded-2xl border border-[#d8e0ea] bg-[#0c1724] p-6 text-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#223952] pb-4">
              <div>
                <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#9fc1ff]">
                  Verified Testnet Deployment
                </div>
                <div className="font-mono-code mt-1 text-sm font-semibold text-white">
                  {shortKey(deployment.contractId, 8, 8)}
                </div>
              </div>
              <span className="rounded-full bg-[#0b5d47] px-2.5 py-1 font-mono-code text-[11px] font-semibold text-[#d3f9e8]">
                v2 · 8/8 Tests
              </span>
            </div>

            <div className="mt-5 space-y-3.5 text-sm">
              <div className="rounded-xl border border-[#223952] bg-[#112031] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Multi-Token Policies</span>
                  <span className="font-mono-code text-xs text-[#9fc1ff]">XLM + USDC</span>
                </div>
                <p className="mt-1 text-xs text-[#b5c9df]">
                  XLM: PQ &ge; 50 XLM (80 XLM / 24h cap) · USDC: PQ &ge; 200 USDC
                  (500 USDC / 24h cap). Threshold changes require ML-DSA-44.
                </p>
              </div>

              <div className="rounded-xl border border-[#223952] bg-[#112031] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Live On-Chain PQ Proof</span>
                  <span className="font-mono-code text-xs text-[#36b37e]">ML-DSA-44</span>
                </div>
                <p className="mt-1 text-xs text-[#b5c9df]">
                  Invoice #10002 (120 XLM) blocked standard Ed25519 release on-chain,
                  then settled via 2,420-byte FIPS 204 signature verification.
                </p>
                {deployment.txs?.releasePq && (
                  <a
                    href={`${EXPLORER_BASE}/tx/${deployment.txs.releasePq}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-code mt-2 inline-flex items-center gap-1 text-xs text-[#7fb2ff] hover:underline"
                  >
                    tx/{shortKey(deployment.txs.releasePq, 10, 8)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="space-y-6">
          <div>
            <h2 className="font-serif-display text-2xl font-bold sm:text-3xl">
              How BellVault works in 3 steps
            </h2>
            <p className="mt-1.5 text-sm text-[#4b5d73]">
              Built specifically around Protocol 30&apos;s native Soroban upgrades.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef4ff] text-[#0052cc]">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold">
                1. Issue a muxed <code className="font-mono-code">W...</code> invoice
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5d73]">
                Creating an invoice allocates a 64-bit <code className="font-mono-code">mux_id</code>{" "}
                encoded into a unique <code className="font-mono-code">W...</code> address —
                no new smart contract deployed per client.
              </p>
            </div>

            <div className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ebf7f1] text-[#0b6e4f]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold">
                2. Deposit on-chain via CAP-84
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5d73]">
                <code className="font-mono-code">fund_invoice(to: W..., payer)</code>{" "}
                credits the exact invoice and forwards the <code className="font-mono-code">W...</code>{" "}
                destination into <code className="font-mono-code">TokenClient::transfer</code> so
                the token emits <code className="font-mono-code">to_muxed_id</code> on-chain.
              </p>
            </div>

            <div className="rounded-2xl border border-[#d8e0ea] bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4f46e5]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold">
                3. Tiered Ed25519 or ML-DSA-44 release
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4b5d73]">
                Small routine payouts release with Ed25519 up to the rolling 24h
                cap. Anything above threshold — or past the 24h cap — requires a
                native <code className="font-mono-code">ml_dsa_44_verify</code> signature.
              </p>
            </div>
          </div>
        </section>

        {/* Honest Security Guarantees */}
        <section id="security" className="rounded-2xl border border-[#d8e0ea] bg-white p-6 sm:p-8">
          <h2 className="font-serif-display text-2xl font-bold">
            Security boundaries (plain English)
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
              <h3 className="text-sm font-bold text-[#0c1724]">
                No Ed25519 downgrade or splitting bypass
              </h3>
              <p className="mt-1.5 text-sm text-[#4b5d73]">
                The Ed25519 admin key cannot raise token thresholds or caps —
                calling <code className="font-mono-code">set_token_policy</code>,{" "}
                <code className="font-mono-code">rotate_pq_key</code>, or{" "}
                <code className="font-mono-code">sweep_surplus</code> strictly requires
                an ML-DSA-44 signature. Splitting payouts into many small transfers
                hits the rolling 24-hour cap (<code className="font-mono-code">StandardWindowCapExceeded</code>).
              </p>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
              <h3 className="text-sm font-bold text-[#0c1724]">
                Direct wallet sends &amp; network scope
              </h3>
              <p className="mt-1.5 text-sm text-[#4b5d73]">
                Plain wallet sends to <code className="font-mono-code">W...</code> that
                bypass <code className="font-mono-code">fund_invoice</code> stay uncredited
                but can be recovered via PQ-signed <code className="font-mono-code">sweep_surplus</code>{" "}
                without ever touching escrowed balances. CAP-87 enforces
                contract-level authorization; Stellar network transaction envelopes
                remain Ed25519.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
