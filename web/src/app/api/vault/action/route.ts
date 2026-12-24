import { NextRequest, NextResponse } from "next/server";
import { runSandboxAction } from "@/lib/soroban-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await runSandboxAction(body);
    return NextResponse.json(result);
  } catch (err) {
    const error = err as Error & { code?: string };
    const isExpectedPolicyBlock =
      error.code === "RequiresPostQuantum" || error.code === "StandardWindowCapExceeded";
    return NextResponse.json(
      {
        ok: false,
        code: error.code || "ActionFailed",
        error: error.message || "On-chain action failed",
        policyBlocked: isExpectedPolicyBlock,
      },
      { status: isExpectedPolicyBlock ? 403 : 400 },
    );
  }
}
