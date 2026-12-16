import { NextResponse } from "next/server";
import { assertTrustedOrigin, noStore, parseBody } from "@/lib/api";
import { aiConfigured, aiInputSchema, generateStudy } from "@/lib/ai-local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, aiInputSchema);
    const generated = await generateStudy(body);
    return noStore(
      NextResponse.json({
        provider: generated.provider,
        result: generated.result,
        aiConfigured: aiConfigured(),
      }),
    );
  } catch {
    return NextResponse.json(
      { error: { code: "ai_error", message: "L'assistant n'a pas pu générer de réponse. Réessaie dans un instant." } },
      { status: 500 },
    );
  }
}
