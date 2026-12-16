import { NextResponse } from "next/server";
import { noStore } from "@/lib/api";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await readSession().catch(() => null);
  if (!session) {
    return noStore(NextResponse.json({ authenticated: false }));
  }
  return noStore(
    NextResponse.json({
      authenticated: true,
      provider: session.provider,
      account: session.account,
      createdAt: session.createdAt,
    }),
  );
}
