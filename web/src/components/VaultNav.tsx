"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface VaultNavProps {
  contractId: string;
}

export default function VaultNav({ contractId }: VaultNavProps) {
  const pathname = usePathname();
  const isVault = pathname === "/vault";

  return (
    <header className="relative z-20 pt-7 pb-3">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2 px-4 text-[13px] font-normal sm:gap-5 sm:text-sm"
      >
        <Link
          href="/"
          aria-current={!isVault ? "page" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-colors ${
            !isVault
              ? "nav-pill-active font-medium"
              : "text-[#8e8e8e] hover:text-[#ececec]"
          }`}
        >
          Overview
        </Link>

        <Link
          href="/#about"
          className="rounded-md px-3 py-1.5 text-[#8e8e8e] transition-colors hover:text-[#ececec]"
        >
          Architecture
        </Link>

        <Link
          href="/#why"
          className="rounded-md px-3 py-1.5 text-[#8e8e8e] transition-colors hover:text-[#ececec]"
        >
          Security
        </Link>

        <Link
          href="/vault"
          aria-current={isVault ? "page" : undefined}
          className={`rounded-md px-3.5 py-1.5 transition-colors ${
            isVault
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
          className="rounded-md px-3 py-1.5 text-[#8e8e8e] transition-colors hover:text-[#ececec]"
        >
          Contract
        </a>
      </nav>
    </header>
  );
}
