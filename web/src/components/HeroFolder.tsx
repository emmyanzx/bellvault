"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ExternalLink, Lock, ShieldCheck } from "lucide-react";

interface HeroFolderProps {
  releasePqUrl: string;
  standardW: string;
  pqW: string;
}

type TierMode = "pq" | "std";

export default function HeroFolder({
  releasePqUrl,
  standardW,
  pqW,
}: HeroFolderProps) {
  const [tier, setTier] = useState<TierMode>("pq");
  const [slipPulled, setSlipPulled] = useState(false);

  const isPq = tier === "pq";
  const activeW = isPq ? pqW : standardW;

  return (
    <div
      className="relative w-full max-w-[680px] pt-8 sm:pt-12"
      onMouseEnter={() => setSlipPulled(true)}
      onMouseLeave={() => setSlipPulled(false)}
    >
      {/* Back folder sheet + top-right mechanical tab */}
      <div className="relative">
        <div className="flex items-end justify-between">
          {/* Interactive spine tier switch tucked along the left edge */}
          <div className="mb-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTier("std");
                setSlipPulled(true);
              }}
              className={`cursor-pointer border px-2.5 py-1 font-mono-code text-[11px] transition-colors ${
                !isPq
                  ? "border-[#8e8e8e] bg-[#1e1e1e] text-white"
                  : "border-[#2a2a2a] bg-[#111111] text-[#7c7c7c] hover:text-[#cccccc]"
              }`}
            >
              20 XLM · Ed25519
            </button>
            <button
              type="button"
              onClick={() => {
                setTier("pq");
                setSlipPulled(true);
              }}
              className={`cursor-pointer border px-2.5 py-1 font-mono-code text-[11px] transition-colors ${
                isPq
                  ? "border-[#dfa042] bg-[#21180b] text-[#dfa042]"
                  : "border-[#2a2a2a] bg-[#111111] text-[#7c7c7c] hover:text-[#cccccc]"
              }`}
            >
              120 XLM · ML-DSA-44
            </button>
          </div>

          <div className="h-7 w-40 rounded-t-xl border-x border-t border-[#595959] bg-[#212121] px-4 pt-1.5 text-right sm:w-48">
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b0b0b0]">
              PROTOCOL 30
            </span>
          </div>
        </div>

        <div className="vault-folder-back relative -mt-px rounded-tl-xl rounded-tr-none rounded-b-xl px-5 pt-4 pb-6 sm:px-8">
          {/* Top back-plate corner arrow + status */}
          <div className="mb-2 flex items-center justify-between text-xs text-[#9c9c9c]">
            <ArrowDownRight className="h-4 w-4 text-[#a8a8a8]" />
            <span className="font-mono-code text-[11px] text-[#38b885]">
              TESTNET LIVE | 8/8 TESTS
            </span>
          </div>

          {/* SLIDING INNER ESCROW SLIP — physically pulls upward out of the matte folder pocket */}
          <div className="relative z-10 mx-2 sm:mx-4">
            <div
              className="dossier-slip border border-[#3e3e3e] bg-[#1a1a1a] px-4 py-3 sm:px-5"
              style={{
                transform: slipPulled ? "translateY(-18px)" : "translateY(14px)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono-code text-[11px]">
                  {isPq ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#dfa042]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[#38b885]" />
                  )}
                  <span className={isPq ? "text-[#dfa042]" : "text-[#38b885]"}>
                    {isPq
                      ? "SLIP #10002 | ML-DSA-44 SEAL (2,420B)"
                      : "SLIP #10001 | ED25519 STANDARD (< 50 XLM)"}
                  </span>
                </div>
                <span className="font-mono-code text-[10px] text-[#8e8e8e]">
                  {isPq ? "ED25519 BLOCKED" : "24H CAP: 20/80 XLM"}
                </span>
              </div>
              <div className="font-mono-code mt-1.5 truncate text-[11px] text-[#d6d6d6]">
                CAP-84: {activeW}
              </div>
            </div>
          </div>

          {/* Front matte folder pocket sitting over the bottom half of the sliding slip */}
          <div className="relative z-20 -mt-5">
            <div className="flex justify-end pr-8 sm:pr-14">
              <div className="h-5 w-44 rounded-t-lg border-x border-t border-[#3f3f3f] bg-[#141414] sm:w-56" />
            </div>

            <div className="vault-folder-front -mt-px rounded-xl p-6 sm:p-10">
              <p className="text-xs font-normal tracking-wide text-[#a8a8a8] sm:text-sm">
                Muxed Escrow <span className="mx-1.5 text-[#525252]">|</span> CAP-84 W…
                Routing <span className="mx-1.5 text-[#525252]">|</span> ML-DSA-44
                Treasury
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
                    className="group inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#e4572e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#cf4821]"
                  >
                    Open Live Vault
                    <ArrowDownRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                  </Link>
                  <a
                    href={releasePqUrl}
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
  );
}
