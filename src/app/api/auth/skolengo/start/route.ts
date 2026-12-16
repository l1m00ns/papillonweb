import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { createSkolengoAuthorization } from "@/lib/providers/skolengo";
import { writeOidcState } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schoolSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  emsCode: z.string().min(1),
  oidcWellKnown: z.string().url(),
  location: z.object({
    city: z.string().catch(""),
    zipCode: z.string().optional(),
    country: z.string().optional(),
    addressLine: z.string().optional(),
  }),
  homepage: z.string().optional(),
});

const schema = z.object({ school: schoolSchema });

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const { school } = await parseBody(request, schema);
    const { loginURL, oidc } = await createSkolengoAuthorization(school);
    const response = NextResponse.json({ status: "redirect", loginURL });
    await writeOidcState(response, oidc);
    return noStore(response);
  } catch (error) {
    return errorResponse(error);
  }
}
