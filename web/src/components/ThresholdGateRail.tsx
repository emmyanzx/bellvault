"use client";

import { useEffect, useState } from "react";
import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";

const PRESETS = [20, 45, 50, 120];
const TARGET_HASH = "268dfa96b28ba768bbc9842f80a19cbe";
const HEX_CHARS = "0123456789abcdef";

/**
 * Interactive mechanical payout detent rail built specifically for BellVault's
 * 50 XLM Ed25519 -> ML-DSA-44 threshold and 80 XLM 24h splitting guard.
 */
export default function ThresholdGateRail() {
  const [amount, setAmount] = useState(50);
  const [sealPreview, setSealPreview] = useState(TARGET_HASH);

  const requiresPq = amount >= 50;
  const exceedsCap = amount + 20 > 80; // Live Testnet already has 20/80 XLM spent in 24h window

  useEffect(() => {
    if (!requiresPq) {
      setSealPreview("ed25519-admin-signature");
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSealPreview(TARGET_HASH);
      return;
    }

    // Crisp one-shot cryptographic resolve over 10 frames (~240ms) when PQ engages
    let step = 0;
    const total = 10;
    const timer = window.setInterval(() => {
      step += 1;
      const lockedChars = Math.floor((step / total) * TARGET_HASH.length);
      let next = TARGET_HASH.slice(0, lockedChars);
      for (let i = lockedChars; i < TARGET_HASH.length; i++) {
        next += HEX_CHARS[(i * 7 + step * 5 + amount) % HEX_CHARS.length];
      }
      setSealPreview(next);
      if (step >= total) {
        window.clearInterval(timer);
      }
    }, 24);

    return () => window.clearInterval(timer);
  }, [requiresPq, amount]);

  const pct = Math.min(100, Math.max(0, ((amount - 10) / 140) * 100));
  const notchPct = ((50 - 10) / 140) * 100; // exact 50 XLM detent marker

  return (
    <div className="relative mt-12 border border-[#2d2d2d] bg-[#121212] p-5 sm:p-6">
      {/* Subtle architectural drafting crosshairs on corners */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -left-1.5 font-mono-code text-xs text-[#4a4a4a]"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1.5 -bottom-2.5 font-mono-code text-xs text-[#4a4a4a]"
      >
        +
      </span>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-code text-[11px] text-[#8e8e8e]">
            INTERACTIVE POLICY DETENT (LIVE XLM RULES)
          </div>
          <div className="mt-0.5 text-sm font-medium text-[#ececec]">
            Slide across the <span className="font-mono-code text-[#dfa042]">50 XLM</span>{" "}
            boundary to watch contract auth switch
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAmount(v)}
              className={`cursor-pointer border px-2.5 py-1 font-mono-code text-xs transition-colors ${
                amount === v
                  ? v >= 50
                    ? "border-[#e4572e] bg-[#2a140e] text-[#f7b19b]"
                    : "border-[#38b885] bg-[#0f241c] text-[#38b885]"
                  : "border-[#2a2a2a] bg-[#171717] text-[#9e9e9e] hover:border-[#555] hover:text-white"
              }`}
            >
              {v} XLM
            </button>
          ))}
        </div>
      </div>

      {/* Mechanical Rail + 50 XLM Detent Notch */}
      <div className="relative mt-6 pt-3 pb-2">
        <div className="relative h-2 w-full bg-[#222222]">
          <div
            className="h-full transition-[width,background-color] duration-150"
            style={{
              width: `${pct}%`,
              backgroundColor: requiresPq ? "#e4572e" : "#38b885",
            }}
          />
          {/* 50 XLM mechanical detent tick */}
          <div
            className="absolute -top-2 h-6 w-0.5 bg-[#dfa042]"
            style={{ left: `${notchPct}%` }}
            title="50 XLM PQ Threshold"
          />
          <span
            className="font-mono-code absolute -top-6 -translate-x-1/2 text-[10px] text-[#dfa042]"
            style={{ left: `${notchPct}%` }}
          >
            50 XLM
          </span>
        </div>

        <input
          type="range"
          aria-label="Simulate payout amount in XLM"
          min={10}
          max={150}
          step={1}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="mt-2 w-full cursor-pointer accent-[#e4572e]"
        />
      </div>

      {/* Live Gate Verdict Strip */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div
          className={`border p-3.5 transition-colors duration-200 ${
            !requiresPq
              ? "border-[#2a6f54] bg-[#0f241c]"
              : "border-[#3a2523] bg-[#181111]"
          }`}
        >
          <div className="flex items-center justify-between font-mono-code text-xs">
            <span className={!requiresPq ? "text-[#38b885]" : "text-[#8e8e8e]"}>
              ED25519 CHANNEL
            </span>
            {!requiresPq ? (
              <Lock className="h-3.5 w-3.5 text-[#38b885]" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 text-[#f0655d]" />
            )}
          </div>
          <div className="mt-1.5 text-xs text-[#cfcfcf]">
            {!requiresPq ? (
              <>
                <strong className="text-white">{amount} XLM</strong> passes Ed25519
                admin auth (24h cap:{" "}
                <span className="font-mono-code">{20 + amount}/80 XLM</span>).
              </>
            ) : (
              <>
                <strong className="text-[#f0655d]">Blocked (Error #10)</strong> —{" "}
                {amount} XLM meets/exceeds 50 XLM PQ threshold
                {exceedsCap ? " & 80 XLM 24h cap." : "."}
              </>
            )}
          </div>
        </div>

        <div
          className={`border p-3.5 transition-colors duration-200 ${
            requiresPq
              ? "border-[#dfa042] bg-[#21180b]"
              : "border-[#262626] bg-[#151515]"
          }`}
        >
          <div className="flex items-center justify-between font-mono-code text-xs">
            <span className={requiresPq ? "text-[#dfa042]" : "text-[#8e8e8e]"}>
              CAP-87 ML-DSA-44 LATCH
            </span>
            <ShieldCheck
              className={`h-3.5 w-3.5 ${requiresPq ? "text-[#dfa042]" : "text-[#555]"}`}
            />
          </div>
          <div className="mt-1.5 font-mono-code truncate text-[11px] text-[#e6e6e6]">
            {requiresPq ? `verify(${sealPreview}…)` : "standby (optional for < 50 XLM)"}
          </div>
        </div>
      </div>
    </div>
  );
}
