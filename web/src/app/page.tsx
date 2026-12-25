import Link from "next/link";
import { ArrowDownRight, ExternalLink, FileCode2, GitBranch, ShieldCheck, Terminal } from "lucide-react";
import VaultNav from "@/components/VaultNav";
import deployment from "@/lib/deployment.json";
import { EXPLORER_BASE, shortKey } from "@/lib/stellar";

const PROTOCOL_MEDALLIONS = [
  { glyph: "P30", label: "Protocol 30 Bell", sub: "Soroban SDK 30.1" },
  { glyph: "W…", label: "CAP-84 Muxed", sub: "1 contract, ∞ IDs" },
  { glyph: "PQ", label: "CAP-87 ML-DSA", sub: "2,420B host verify" },
  { glyph: "24h", label: "Splitting Cap", sub: "Rolling Ed25519 limit" },
  { glyph: "SAC", label: "XLM + USDC", sub: "Per-token policy" },
];

const SECURITY_PILLARS = [
  {
    title: "True On-Chain CAP-84 Deposit Routing",
    body: "fund_invoice(to: MuxedAddress, payer) validates the W... strkey on-chain, extracts its 64-bit mux_id, credits the invoice, and forwards the W... address directly into TokenClient::transfer so the Stellar Asset Contract emits to_muxed_id.",
  },
  {
    title: "No Ed25519 Downgrade or Splitting Bypass",
    body: "Routine small payouts stay fast with Ed25519 up to each token’s rolling 24-hour cap (80 XLM / 500 USDC). High-value releases, threshold changes, key rotations, and surplus sweeps strictly require NIST FIPS 204 ML-DSA-44 verification.",
  },
  {
    title: "Protected Escrowed Liability & Direct-Send Recovery",
    body: "Plain wallet sends directly to W... bypass fund_invoice and stay uncredited. BellVault tracks exact EscrowedBalance per token and bounds PQ-signed sweep_surplus strictly to balance minus escrowed funds, keeping client money untouchable.",
  },
  {
    title: "Per-Invoice Nonces & Honest Protocol Boundaries",
    body: "Each invoice carries its own nonce so concurrent reviewers never collide. CAP-87 secures contract-level authorization inside Soroban while Stellar network transaction envelopes remain Ed25519.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Subtle bottom-right cropped matte arc motif */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-36 -bottom-36 h-[420px] w-[420px] rounded-full border-[52px] border-[#171717]"
      />

      <VaultNav contractId={deployment.contractId} />

      <main className="relative z-10 mx-auto max-w-4xl px-5 pb-24">
        {/* HERO — Tactile Tabbed Hardware Vault Folder Centerpiece */}
        <section className="flex flex-col items-center pt-10 pb-20 sm:pt-14 sm:pb-28">
          <div className="tactile-lift relative w-full max-w-[660px]">
            {/* Back folder sheet with top-right tab */}
            <div className="relative">
              <div className="flex justify-end pr-0">
                <div className="h-7 w-40 rounded-t-xl border-x border-t border-[#595959] bg-[#212121] px-4 pt-1.5 text-right sm:w-48">
                  <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b0b0b0]">
                    PROTOCOL 30
                  </span>
                </div>
              </div>

              <div className="vault-folder-back relative -mt-px rounded-tl-xl rounded-tr-none rounded-b-xl px-5 pt-4 pb-6 sm:px-8">
                {/* Top back-plate corner arrow + live indicator */}
                <div className="mb-4 flex items-center justify-between text-xs text-[#9c9c9c]">
                  <ArrowDownRight className="h-4 w-4 text-[#a8a8a8]" />
                  <span className="font-mono-code text-[11px] text-[#38b885]">
                    TESTNET LIVE | 8/8 TESTS
                  </span>
                </div>

                {/* Front matte folder pocket with offset tab */}
                <div className="relative">
                  <div className="flex justify-end pr-8 sm:pr-14">
                    <div className="h-5 w-44 rounded-t-lg border-x border-t border-[#3f3f3f] bg-[#141414] sm:w-56" />
                  </div>

                  <div className="vault-folder-front -mt-px rounded-xl p-6 sm:p-10">
                    <p className="text-xs font-normal tracking-wide text-[#a8a8a8] sm:text-sm">
                      Muxed Escrow <span className="mx-1.5 text-[#525252]">|</span>{" "}
                      CAP-84 W… Routing <span className="mx-1.5 text-[#525252]">|</span>{" "}
                      ML-DSA-44 Treasury
                    </p>

                    <h1 className="mt-2 text-5xl font-bold tracking-[-0.04em] text-[#ececec] sm:text-7xl">
                      BellVault
                    </h1>

                    <p className="mt-4 max-w-md text-sm leading-relaxed text-[#b0b0b0] sm:text-base">
                      One Soroban contract. One unique{" "}
                      <code className="font-mono-code text-[#ececec]">W...</code> deposit
                      address per invoice. Native post-quantum release for large payouts.
                    </p>

                    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#262626] pt-5">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          href="/vault"
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#e4572e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#cf4821]"
                        >
                          Open Live Vault
                          <ArrowDownRight className="h-4 w-4" />
                        </Link>
                        <a
                          href={`${EXPLORER_BASE}/tx/${deployment.txs.releasePq}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#3a3a3a] bg-[#1b1b1b] px-4 py-2.5 font-mono-code text-xs text-[#d6d6d6] transition-colors hover:border-[#767676] hover:text-white"
                        >
                          PQ Proof Tx
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      <span className="font-mono-code text-xs text-[#6f6f6f]">2026</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Minimal bottom-left signature line matching editorial poster layout */}
          <div className="mt-8 flex w-full max-w-[660px] flex-wrap items-center justify-between gap-2 text-xs text-[#7c7c7c]">
            <div>
              <strong className="font-semibold text-[#d4d4d4]">BELLVAULT</strong>{" "}
              <span className="mx-1.5 text-[#454545]">|</span> STELLAR HACKS: FULL ORBIT
            </div>
            <span className="font-mono-code text-[11px] text-[#9a9a9a]">
              {shortKey(deployment.contractId, 7, 7)}
            </span>
          </div>
        </section>

        {/* ABOUT & PROTOCOL STACK (Inspired by Slide 2) */}
        <section id="about" className="mx-auto max-w-3xl py-14 sm:py-20">
          <div className="flex items-end gap-3">
            <h2 className="text-3xl font-normal tracking-[-0.025em] text-[#ececec] sm:text-5xl">
              About BellVault
            </h2>
            <ArrowDownRight className="mb-1 h-7 w-7 text-[#e4572e] sm:h-9 sm:w-9" />
          </div>

          <div className="mt-7 max-w-[62ch] space-y-5 text-base font-light leading-relaxed text-[#b8b8b8] sm:text-[17px]">
            <p>
              Most escrow contracts on Stellar deploy a fresh contract instance for every
              client or rely strictly on Ed25519 keys for every treasury payout. BellVault
              uses Stellar Protocol 30 to collapse unlimited client escrows into one{" "}
              <span className="text-[#ececec]">23.7 KB</span> contract.
            </p>
            <p>
              Every invoice receives a deterministic{" "}
              <code className="font-mono-code text-[#ececec]">W...</code> muxed contract
              address for clean on-chain attribution, while high-value releases above your
              XLM or USDC threshold verify a{" "}
              <span className="text-[#ececec]">2,420-byte NIST ML-DSA-44</span> signature
              natively inside the Soroban host.
            </p>
          </div>

          {/* Protocol Stack Medallions */}
          <div className="mt-16">
            <div className="flex items-end gap-3">
              <h3 className="text-2xl font-normal tracking-[-0.02em] text-[#ececec] sm:text-4xl">
                Protocol Stack
              </h3>
              <ArrowDownRight className="mb-0.5 h-6 w-6 text-[#e4572e] sm:h-8 sm:w-8" />
            </div>

            <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-5 sm:gap-4">
              {PROTOCOL_MEDALLIONS.map((item) => (
                <div key={item.glyph} className="flex flex-col items-center text-center">
                  {/* Dual-tone amber/vermilion ring medallion */}
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#121212]">
                    <svg
                      viewBox="0 0 80 80"
                      className="absolute inset-0 h-full w-full -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="40"
                        cy="40"
                        r="36"
                        fill="none"
                        stroke="#262626"
                        strokeWidth="3.5"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="36"
                        fill="none"
                        stroke="#dfa042"
                        strokeWidth="3.5"
                        strokeDasharray="165 226"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="36"
                        fill="none"
                        stroke="#c43d25"
                        strokeWidth="3.5"
                        strokeDasharray="48 226"
                        strokeDashoffset="-168"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="font-mono-code relative z-10 text-base font-bold tracking-tight text-[#ececec]">
                      {item.glyph}
                    </span>
                  </div>
                  <div className="mt-3 text-xs font-medium text-[#e0e0e0]">
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8a8a]">{item.sub}</div>
                </div>
              ))}
            </div>

            <p className="mt-8 max-w-[60ch] text-sm font-light leading-relaxed text-[#9e9e9e]">
              Live multi-token policies configured on Stellar Testnet: XLM (PQ &ge; 50 XLM,
              80 XLM / 24h cap) and USDC (PQ &ge; 200 USDC, 500 USDC / 24h cap).
            </p>
          </div>
        </section>

        {/* SECURITY ARCHITECTURE (Inspired by Slide 3 — Amber Subheadings) */}
        <section id="why" className="mx-auto max-w-3xl py-14 sm:py-20">
          <div className="flex items-end gap-3">
            <h2 className="text-3xl font-normal tracking-[-0.025em] text-[#ececec] sm:text-5xl">
              Why BellVault
            </h2>
            <ArrowDownRight className="mb-1 h-7 w-7 text-[#e4572e] sm:h-9 sm:w-9" />
          </div>

          <div className="mt-10 space-y-9">
            {SECURITY_PILLARS.map((item) => (
              <div key={item.title} className="max-w-[62ch]">
                <h3 className="text-lg font-medium tracking-[-0.01em] text-[#dfa042] sm:text-xl">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm font-light leading-relaxed text-[#b8b8b8] sm:text-[15px]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* VERIFY / CONTACT FOOTER (Inspired by Slide 15) */}
        <section className="relative mx-auto max-w-3xl pt-14 pb-8 sm:pt-20">
          <h2 className="text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-white sm:text-6xl">
            Verify It
            <br />
            On-Chain.
          </h2>

          <p className="mt-5 max-w-[54ch] text-sm font-light leading-relaxed text-[#b0b0b0] sm:text-base">
            No wallet installation required to test. Open the live Testnet sandbox to
            trigger real CAP-84 <code className="font-mono-code text-[#ececec]">W...</code>{" "}
            deposits, watch Ed25519 get blocked above threshold, and settle with a real
            ML-DSA-44 signature.
          </p>

          <ArrowDownRight className="mt-7 h-7 w-7 text-[#8e8e8e]" />

          <div className="mt-6 grid gap-8 sm:grid-cols-[1.2fr_0.8fr] sm:items-end">
            <div className="space-y-3.5 text-sm text-[#e0e0e0]">
              <Link
                href="/vault"
                className="group flex items-center gap-3.5 hover:text-white"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#ececec] text-[#0c0c0c] transition-colors group-hover:bg-[#e4572e] group-hover:text-white">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="font-mono-code text-xs sm:text-sm">
                  /vault — Interactive Testnet Sandbox
                </span>
              </Link>

              <a
                href={`https://lab.stellar.org/r/testnet/contract/${deployment.contractId}`}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3.5 hover:text-white"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#ececec] text-[#0c0c0c] transition-colors group-hover:bg-[#dfa042]">
                  <FileCode2 className="h-4 w-4" />
                </span>
                <span className="font-mono-code text-xs sm:text-sm">
                  Contract {shortKey(deployment.contractId, 8, 8)}
                </span>
              </a>

              <a
                href={`${EXPLORER_BASE}/tx/${deployment.txs.releasePq}`}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3.5 hover:text-white"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#ececec] text-[#0c0c0c] transition-colors group-hover:bg-[#dfa042]">
                  <Terminal className="h-4 w-4" />
                </span>
                <span className="font-mono-code text-xs sm:text-sm">
                  ML-DSA-44 Tx {shortKey(deployment.txs.releasePq, 10, 8)}
                </span>
              </a>

              <a
                href="https://github.com/emmyanzx/bellvault"
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3.5 hover:text-white"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#ececec] text-[#0c0c0c] transition-colors group-hover:bg-[#dfa042]">
                  <GitBranch className="h-4 w-4" />
                </span>
                <span className="font-mono-code text-xs sm:text-sm">
                  github.com/emmyanzx/bellvault
                </span>
              </a>
            </div>

            {/* Sharp 1px-framed Proof Stamp Card matching Slide 15 bottom-right frame */}
            <div className="border border-[#d4d4d4] bg-[#141414] p-4 shadow-2xl">
              <div className="border-l-2 border-white pl-3">
                <div className="font-mono-code text-[10px] tracking-widest text-[#9a9a9a]">
                  NETWORK
                </div>
                <div className="text-xs font-semibold text-white">
                  Stellar Testnet (Bell)
                </div>
              </div>
              <div className="mt-4 space-y-1.5 font-mono-code text-[11px] text-[#b0b0b0]">
                <div className="flex justify-between">
                  <span>WASM</span>
                  <span className="text-white">23.7 KB</span>
                </div>
                <div className="flex justify-between">
                  <span>Tests</span>
                  <span className="text-[#38b885]">8 / 8 PASS</span>
                </div>
                <div className="flex justify-between">
                  <span>PQ Sig</span>
                  <span className="text-[#dfa042]">2,420 B</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
