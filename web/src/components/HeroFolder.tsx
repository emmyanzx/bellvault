"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ExternalLink } from "lucide-react";

interface HeroFolderProps {
  releasePqUrl: string;
}

export default function HeroFolder({ releasePqUrl }: HeroFolderProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, pocketY: 0, active: false });

  function handlePointerEnter() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (boxRef.current) {
      rectRef.current = boxRef.current.getBoundingClientRect();
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const rect = rectRef.current;
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5..0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 5.2).toFixed(2)),
      ry: Number((nx * 6.4).toFixed(2)),
      pocketY: -4,
      active: true,
    });
  }

  function handlePointerLeave() {
    rectRef.current = null;
    setTilt({ rx: 0, ry: 0, pocketY: 0, active: false });
  }

  return (
    <div
      ref={boxRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="hero-enter relative w-full max-w-[660px]"
      style={{
        transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: tilt.active
          ? "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)"
          : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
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
            <ArrowDownRight
              className="h-4 w-4 text-[#a8a8a8] transition-transform duration-200"
              style={{
                transform: tilt.active ? "translate(2px, 2px)" : "translate(0, 0)",
              }}
            />
            <span className="font-mono-code text-[11px] text-[#38b885]">
              LIVE ON TESTNET
            </span>
          </div>

          {/* Front matte folder pocket with layered depth lift */}
          <div
            className="hero-pocket-enter relative"
            style={{
              transform: `translateY(${tilt.pocketY}px)`,
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div className="flex justify-end pr-8 sm:pr-14">
              <div className="h-5 w-44 rounded-t-lg border-x border-t border-[#3f3f3f] bg-[#141414] sm:w-56" />
            </div>

            <div className="vault-folder-front -mt-px rounded-xl p-6 sm:p-10">
              <p className="text-xs font-normal tracking-wide text-[#a8a8a8] sm:text-sm">
                Client Escrow <span className="mx-1.5 text-[#525252]">|</span> Unique
                Invoice Addresses <span className="mx-1.5 text-[#525252]">|</span>{" "}
                Quantum-Safe Payouts
              </p>

              <h1 className="mt-2 text-5xl font-bold tracking-[-0.04em] text-[#ececec] sm:text-7xl">
                BellVault
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#b0b0b0] sm:text-base">
                One shared vault. A unique{" "}
                <code className="font-mono-code text-[#ececec]">W...</code> deposit
                address for every client invoice. Extra quantum-safe approval before
                large payouts leave.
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
                    See Live Proof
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
