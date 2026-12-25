import Link from "next/link";
import { ArrowDownRight, FileCode2, GitBranch, ShieldCheck, Terminal } from "lucide-react";
import DraftingMask from "@/components/DraftingMask";
import HeroFolder from "@/components/HeroFolder";
import ProtocolMedallions from "@/components/ProtocolMedallions";
import SmoothScroll from "@/components/SmoothScroll";
import ThresholdGateRail from "@/components/ThresholdGateRail";
import VaultNav from "@/components/VaultNav";
import deployment from "@/lib/deployment.json";
import { EXPLORER_BASE, shortKey } from "@/lib/stellar";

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
  const stdW = deployment.verifiedInvoices[0]?.muxedAddress || "";
  const pqW = deployment.verifiedInvoices[1]?.muxedAddress || "";

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <SmoothScroll />

      {/* Subtle bottom-right cropped matte arc motif */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-36 -bottom-36 h-[420px] w-[420px] rounded-full border-[52px] border-[#171717]"
      />

      <VaultNav contractId={deployment.contractId} />

      <main className="relative z-10 mx-auto max-w-4xl px-5 pb-24">
        {/* HERO — Tactile Tabbed Hardware Vault Folder with Sliding Inner Escrow Slip */}
        <section
          id="hero"
          className="flex flex-col items-center pt-6 pb-20 sm:pt-10 sm:pb-28"
        >
          <HeroFolder
            releasePqUrl={`${EXPLORER_BASE}/tx/${deployment.txs.releasePq}`}
            standardW={stdW}
            pqW={pqW}
          />

          <div className="mt-8 flex w-full max-w-[680px] flex-wrap items-center justify-between gap-2 text-xs text-[#7c7c7c]">
            <div>
              <strong className="font-semibold text-[#d4d4d4]">BELLVAULT</strong>{" "}
              <span className="mx-1.5 text-[#454545]">|</span> STELLAR HACKS: FULL ORBIT
            </div>
            <span className="font-mono-code text-[11px] text-[#9a9a9a]">
              {shortKey(deployment.contractId, 7, 7)}
            </span>
          </div>
        </section>

        {/* ARCHITECTURE, MEDALLIONS & LIVE THRESHOLD DETENT RAIL */}
        <section id="about" className="mx-auto max-w-3xl scroll-mt-24 py-14 sm:py-20">
          <DraftingMask>
            <div className="group flex items-end gap-3">
              <h2 className="text-3xl font-normal tracking-[-0.025em] text-[#ececec] sm:text-5xl">
                About BellVault
              </h2>
              <ArrowDownRight className="arrow-nudge mb-1 h-7 w-7 text-[#e4572e] sm:h-9 sm:w-9" />
            </div>
          </DraftingMask>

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

          {/* Interactive 50 XLM Mechanical Detent Rail — BellVault-specific interaction */}
          <ThresholdGateRail />

          {/* Protocol Stack Vault-Tumbler Dial Medallions */}
          <div className="mt-16">
            <DraftingMask>
              <div className="group flex items-end gap-3">
                <h3 className="text-2xl font-normal tracking-[-0.02em] text-[#ececec] sm:text-4xl">
                  Protocol Stack
                </h3>
                <ArrowDownRight className="arrow-nudge mb-0.5 h-6 w-6 text-[#e4572e] sm:h-8 sm:w-8" />
              </div>
            </DraftingMask>

            <ProtocolMedallions />

            <p className="mt-8 max-w-[60ch] text-sm font-light leading-relaxed text-[#9e9e9e]">
              Live multi-token policies configured on Stellar Testnet: XLM (PQ &ge; 50
              XLM, 80 XLM / 24h cap) and USDC (PQ &ge; 200 USDC, 500 USDC / 24h cap).
            </p>
          </div>
        </section>

        {/* SECURITY ARCHITECTURE */}
        <section id="why" className="mx-auto max-w-3xl scroll-mt-24 py-14 sm:py-20">
          <DraftingMask>
            <div className="group flex items-end gap-3">
              <h2 className="text-3xl font-normal tracking-[-0.025em] text-[#ececec] sm:text-5xl">
                Why BellVault
              </h2>
              <ArrowDownRight className="arrow-nudge mb-1 h-7 w-7 text-[#e4572e] sm:h-9 sm:w-9" />
            </div>
          </DraftingMask>

          <div className="mt-10 space-y-9">
            {SECURITY_PILLARS.map((item, idx) => (
              <DraftingMask key={item.title} delayMs={idx * 65} className="max-w-[62ch]">
                <h3 className="text-lg font-medium tracking-[-0.01em] text-[#dfa042] sm:text-xl">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm font-light leading-relaxed text-[#b8b8b8] sm:text-[15px]">
                  {item.body}
                </p>
              </DraftingMask>
            ))}
          </div>
        </section>

        {/* VERIFY / PROOF FOOTER */}
        <section className="relative mx-auto max-w-3xl pt-14 pb-8 sm:pt-20">
          <DraftingMask>
            <h2 className="text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-white sm:text-6xl">
              Verify It
              <br />
              On-Chain.
            </h2>
          </DraftingMask>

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

            <div className="relative border border-[#d4d4d4] bg-[#141414] p-4 shadow-2xl">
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
