"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface VaultNavProps {
  contractId: string;
}

type ActiveSection = "overview" | "about" | "why" | "vault";

export default function VaultNav({ contractId }: VaultNavProps) {
  const pathname = usePathname();
  const isVault = pathname === "/vault";
  const [section, setSection] = useState<ActiveSection>(isVault ? "vault" : "overview");

  useEffect(() => {
    if (isVault) {
      setSection("vault");
      return;
    }

    const targets = [
      { id: "hero", key: "overview" as const },
      { id: "about", key: "about" as const },
      { id: "why", key: "why" as const },
    ];

    const elements = targets
      .map((t) => ({ el: document.getElementById(t.id), key: t.key }))
      .filter((t): t is { el: HTMLElement; key: "overview" | "about" | "why" } => Boolean(t.el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const match = elements.find((item) => item.el === entry.target);
            if (match) setSection(match.key);
          }
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: 0.05 },
    );

    elements.forEach((item) => observer.observe(item.el));
    return () => observer.disconnect();
  }, [isVault]);

  return (
    <header className="sticky top-0 z-30 bg-[#0c0c0c]/75 pt-4 pb-3 backdrop-blur-sm">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2 px-4 text-[13px] font-normal sm:gap-5 sm:text-sm"
      >
        <Link
          href={isVault ? "/" : "#hero"}
          aria-current={section === "overview" ? "page" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-[color,background-color,border-color] duration-200 ${
            section === "overview"
              ? "nav-pill-active font-medium"
              : "text-[#8e8e8e] hover:text-[#ececec]"
          }`}
        >
          Overview
        </Link>

        <Link
          href="/#about"
          aria-current={section === "about" ? "true" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-[color,background-color,border-color] duration-200 ${
            section === "about"
              ? "nav-pill-active font-medium"
              : "text-[#8e8e8e] hover:text-[#ececec]"
          }`}
        >
          Architecture
        </Link>

        <Link
          href="/#why"
          aria-current={section === "why" ? "true" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-[color,background-color,border-color] duration-200 ${
            section === "why"
              ? "nav-pill-active font-medium"
              : "text-[#8e8e8e] hover:text-[#ececec]"
          }`}
        >
          Security
        </Link>

        <Link
          href="/vault"
          aria-current={section === "vault" ? "page" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-[color,background-color,border-color] duration-200 ${
            section === "vault"
              ? "nav-pill-active font-medium"
              : "text-[#8e8e8e] hover:text-[#ececec]"
          }`}
        >
          Live Vault
        </Link>

        <a
          href={`https://lab.stellar.org/r/testnet/contract/${contractId}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-md px-3 py-1.5 text-[#8e8e8e] transition-colors duration-200 hover:text-[#ececec]"
        >
          Contract
        </a>
      </nav>
    </header>
  );
}
