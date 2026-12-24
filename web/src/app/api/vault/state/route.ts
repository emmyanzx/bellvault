import { NextResponse } from "next/server";
import { fetchLiveVaultState } from "@/lib/soroban-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await fetchLiveVaultState();
    return NextResponse.json(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to query Stellar Testnet RPC";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
