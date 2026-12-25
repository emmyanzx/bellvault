"use client";

import { useEffect, useRef, useState } from "react";

const PROTOCOL_MEDALLIONS = [
  { glyph: "P30", label: "Protocol 30 Bell", sub: "Soroban SDK 30.1" },
  { glyph: "W…", label: "CAP-84 Muxed", sub: "1 contract, ∞ IDs" },
  { glyph: "PQ", label: "CAP-87 ML-DSA", sub: "2,420B host verify" },
  { glyph: "24h", label: "Splitting Cap", sub: "Rolling Ed25519 limit" },
  { glyph: "SAC", label: "XLM + USDC", sub: "Per-token policy" },
];

export default function ProtocolMedallions() {
  const ref = useRef<HTMLDivElement>(null);
  const [lockedIn, setLockedIn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLockedIn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLockedIn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-5 sm:gap-4">
      {PROTOCOL_MEDALLIONS.map((item, idx) => (
        <div
          key={item.glyph}
          className="group flex flex-col items-center text-center"
        >
          {/* Vault-tumbler dial ring: rotates into mechanical detent on reveal and on hover */}
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#121212]">
            <svg
              viewBox="0 0 80 80"
              className="tumbler-ring absolute inset-0 h-full w-full"
              style={{
                transform: lockedIn ? "rotate(-90deg)" : "rotate(-155deg)",
                transitionDelay: `${idx * 65}ms`,
              }}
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
          <div className="mt-3 text-xs font-medium text-[#e0e0e0]">{item.label}</div>
          <div className="mt-0.5 text-[11px] text-[#8a8a8a]">{item.sub}</div>
        </div>
      ))}
    </div>
  );
}
