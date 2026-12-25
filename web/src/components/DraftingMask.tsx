"use client";

import { useEffect, useRef, useState } from "react";

interface DraftingMaskProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

/**
 * Unmasks headings and architectural blocks with a crisp drafting-sheet wipe
 * (clip-path inset) instead of generic float/fade-up reveals.
 */
export default function DraftingMask({
  children,
  delayMs = 0,
  className = "",
}: DraftingMaskProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -28px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`drafting-mask ${shown ? "is-unmasked" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
