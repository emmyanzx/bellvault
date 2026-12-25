import Link from "next/link";
import { ArrowDownRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <div className="max-w-md border border-[#2b2b2b] bg-[#141414] p-8">
        <p className="font-mono-code text-xs text-[#dfa042]">404</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
          Route not found
        </h1>
        <p className="mt-2 text-sm text-[#a8a8a8]">
          That page doesn’t exist in BellVault. Head back to the overview or open
          the live Testnet vault.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded border border-[#3a3a3a] px-4 py-2 text-xs font-medium text-[#ececec] hover:border-white"
          >
            Overview
          </Link>
          <Link
            href="/vault"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded bg-[#e4572e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#cf4821]"
          >
            Open Live Vault
            <ArrowDownRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
