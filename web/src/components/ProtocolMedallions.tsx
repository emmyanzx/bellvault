"use client";

import { useEffect, useRef, useState } from "react";

const PROTOCOL_MEDALLIONS = [
  { glyph: "P30", label: "Stellar Upgrade", sub: "Protocol 30 (Bell)" },
  { glyph: "W…", label: "Unique Addresses", sub: "1 vault, unlimited IDs" },
  { glyph: "PQ", label: "Quantum Lock", sub: "ML-DSA-44 approval" },
  { glyph: "24h", label: "Daily Limit", sub: "Blocks split bypass" },
  { glyph: "PAY", label: "XLM & USDC", sub: "Rules per currency" },
];

export default function ProtocolMedallions() {
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDrawn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setDrawn(true);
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
          style={{ transitionDelay: `${idx * 70}ms` }}
          className={`group flex flex-col items-center text-center transition-[opacity,transform] duration-300 ease-out ${
            drawn ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
        >
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#121212] transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105">
            <svg
              viewBox="0 0 80 80"
              className="absolute inset-0 h-full w-full -rotate-90 transition-transform duration-500 ease-out group-hover:rotate-[-55deg]"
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
                strokeDashoffset={drawn ? 0 : 165}
                strokeLinecap="round"
                style={{
                  transition: `stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 85}ms`,
                }}
              />
              <circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke="#c43d25"
                strokeWidth="3.5"
                strokeDasharray="48 226"
                strokeDashoffset={drawn ? -168 : -120}
                strokeLinecap="round"
                style={{
                  opacity: drawn ? 1 : 0,
                  transition: `stroke-dashoffset 520ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 85 + 220}ms, opacity 240ms ease ${idx * 85 + 220}ms`,
                }}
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
