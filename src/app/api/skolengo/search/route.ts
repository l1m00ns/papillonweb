import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { searchSkolengoSchools } from "@/lib/providers/skolengo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ query: z.string().trim().min(1).max(160) });

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const { query } = await parseBody(request, schema);
    const schools = await searchSkolengoSchools(query);
    return noStore(NextResponse.json({ schools }));
  } catch (error) {
    return errorResponse(error);
  }
}
