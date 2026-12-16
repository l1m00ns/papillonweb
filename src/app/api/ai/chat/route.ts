import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, noStore, parseBody } from "@/lib/api";
import { aiConfigured } from "@/lib/ai-local";
import { ASSISTANT_TOOLS, actionFromToolCall, type AssistantAction } from "@/lib/assistant-tools";
import { localAssistantReply } from "@/lib/assistant-local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(20),
  context: z.string().max(8000).optional(),
});

interface RemoteResult {
  reply: string;
  actions: AssistantAction[];
}

async function remoteChat(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  context: string,
): Promise<RemoteResult | null> {
  const openrouterKey = process.env.OPENROUTER_API_KEY;
  const apiKey = openrouterKey || process.env.BASETEN_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_API_KEY;
  if (!apiKey) return null;

  let endpoint: string;
  let model: string;
  const extraHeaders: Record<string, string> = {};
  if (openrouterKey) {
    endpoint = process.env.OPENROUTER_API_URL || "https://openrouter.ai/api/v1/chat/completions";
    model = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
    extraHeaders["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    extraHeaders["X-Title"] = "PapillonWeb Client";
  } else {
    const rawBase = process.env.BASETEN_API_URL || process.env.AI_BASE_URL || "https://api.openai.com/v1";
    endpoint = rawBase.includes("/chat/completions") ? rawBase : `${rawBase.replace(/\/+$/, "")}/chat/completions`;
    model = process.env.BASETEN_MODEL_ID || process.env.AI_MODEL || "gpt-4o-mini";
  }

  const now = new Date();
  const system = [
    "Tu es l'assistant intégré de PapillonWeb Client, un client scolaire non officiel en français.",
    "Réponds toujours en français, de façon brève, claire et utile.",
    "Tu disposes d'outils MCP pour exécuter des actions dans l'application de l'élève : navigation, pense-bêtes, rappels, agenda, devoirs, renommage de matières, thème, accent, arrière-plan, navigation (sidebar ou topbar flottante), disposition, widgets, flashcards et lecture des données.",
    "Utilise un ou plusieurs outils dès que l'élève demande une action ou une modification. Pour une question sur ses données, utilise get_summary ou réponds à partir du contexte fourni.",
    "N'invente jamais de note, de cours ou de devoir : base-toi uniquement sur le contexte.",
    `Date et heure actuelles : ${now.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}.`,
    context ? `Contexte de l'élève :\n${context}` : "Aucun contexte supplémentaire.",
  ].join("\n");

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: "system", content: system },
          ...messages.slice(-12).map((message) => ({ role: message.role, content: message.content })),
        ],
        tools: ASSISTANT_TOOLS.map((tool) => ({
          type: "function",
          function: { name: tool.name, description: tool.description, parameters: tool.parameters },
        })),
        tool_choice: "auto",
      }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{ function?: { name?: string; arguments?: string } }>;
        };
      }>;
    };
    const message = payload.choices?.[0]?.message;
    if (!message) return null;
    const actions: AssistantAction[] = [];
    for (const call of message.tool_calls ?? []) {
      const name = call.function?.name;
      if (!name) continue;
      let args: unknown = {};
      try {
        args = JSON.parse(call.function?.arguments || "{}");
      } catch {
        args = {};
      }
      const action = actionFromToolCall(name, args);
      if (action) actions.push(action);
      if (actions.length >= 6) break;
    }
    const content = typeof message.content === "string" ? message.content.trim() : "";
    if (actions.length > 0) {
      return { reply: content || "C'est fait !", actions };
    }
    if (content) return { reply: content, actions: [] };
    return null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, chatSchema);
    const lastUser = [...body.messages].reverse().find((message) => message.role === "user")?.content ?? "";
    const remote = await remoteChat(body.messages, body.context ?? "");
    if (remote) {
      return noStore(
        NextResponse.json({
          reply: remote.reply,
          actions: remote.actions,
          provider: "ai",
          aiConfigured: aiConfigured(),
        }),
      );
    }
    const local = localAssistantReply(lastUser, new Date());
    return noStore(
      NextResponse.json({
        reply: local.reply,
        actions: local.actions,
        provider: "local",
        aiConfigured: aiConfigured(),
      }),
    );
  } catch {
    return NextResponse.json(
      { error: { code: "ai_chat_error", message: "L'assistant n'a pas pu répondre. Réessaie dans un instant." } },
      { status: 500 },
    );
  }
}
