import { z } from "zod";

export const aiInputSchema = z.object({
  mode: z.enum(["plan", "lesson", "flashcards"]),
  subject: z.string().trim().max(120).optional(),
  text: z.string().trim().max(24_000).optional(),
  context: z.string().trim().max(16_000).optional(),
});

export type AiInput = z.infer<typeof aiInputSchema>;

export interface AiStudyResult {
  title: string;
  summary: string;
  sections: Array<{ heading: string; bullets: string[] }>;
  cards: Array<{ front: string; back: string }>;
}

const STOP_WORDS = new Set([
  "avec", "dans", "pour", "mais", "donc", "cette", "comme", "plus", "sans", "leur", "leurs", "nous", "vous", "elle", "elles", "ils", "tout", "tous", "toute", "toutes", "être", "avoir", "fait", "faire", "sont", "était", "aussi", "entre", "sur", "par", "qui", "que", "quoi", "dont", "où", "les", "des", "une", "aux", "est", "pas", "ces", "ses", "son", "sa", "mon", "mes", "ton", "tes", "nos", "vos", "peut", "doit", "lors", "alors", "ainsi", "très", "bien", "chaque", "autre", "autres", "même", "mêmes", "selon", "depuis", "pendant", "avant", "après", "encore", "toujours", "jamais", "rien",
]);

function cleanText(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter((s) => s.length >= 28);
}

function keywordsFrom(text: string, limit = 8): string[] {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().match(/[a-zà-ÿ]{5,}/g) ?? []) {
    if (STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function truncate(text: string, max = 220): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(0, cut.lastIndexOf(" ")))}…`;
}

/** Générateur local (aucune clé IA requise) : fiches, flashcards et plans à partir du texte fourni. */
export function localGenerate(input: AiInput): AiStudyResult {
  const text = cleanText(input.text ?? input.context ?? "");
  const titleBase = input.subject?.trim();
  if (input.mode === "plan") {
    const lines = (input.context ?? input.text ?? "")
      .split(/\n+/)
      .map((line) => line.replace(/^[-•*\s]+/, "").trim())
      .filter(Boolean);
    const priorities = lines.slice(0, 3);
    const rest = lines.slice(3, 12);
    const today = priorities.length > 0 ? priorities : ["Relire les leçons du jour", "Commencer par le devoir le plus urgent"];
    const half = Math.max(1, Math.ceil(rest.length / 2));
    const tomorrow = rest.slice(0, half);
    const week = rest.slice(half);
    return {
      title: "Mon plan de travail",
      summary: "Un planning simple, découpé en sessions courtes de 25 minutes avec 5 minutes de pause.",
      sections: [
        { heading: "À faire en priorité", bullets: priorities.length > 0 ? priorities : ["Ouvre l'onglet Devoirs pour voir ce qui arrive bientôt."] },
        {
          heading: "Planning conseillé",
          bullets: [
            `Aujourd'hui : ${today.join(" · ")}`,
            tomorrow.length > 0 ? `Demain : ${tomorrow.join(" · ")}` : "Demain : relis les fiches créées aujourd'hui.",
            week.length > 0 ? `Cette semaine : ${week.join(" · ")}` : "Cette semaine : prépare les évaluations à venir.",
          ],
        },
        {
          heading: "Astuce concentration",
          bullets: ["Travaille 25 minutes, puis lève-toi 5 minutes.", "Range ton téléphone dans une autre pièce pendant la session.", "Note sur une feuille ce qui te distrait pour y revenir plus tard."],
        },
      ],
      cards: [],
    };
  }

  const sentences = splitSentences(text);
  if (sentences.length === 0) {
    return {
      title: titleBase ? `Fiche — ${titleBase}` : "Fiche de révision",
      summary: "Ajoute un texte de cours, une actualité ou une description pour générer une fiche.",
      sections: [{ heading: "Commencer", bullets: ["Colle ton cours ou choisis une actualité dans la liste.", "Puis relance la génération."] }],
      cards: [],
    };
  }

  const keywords = keywordsFrom(text);
  const ranked = sentences
    .map((sentence, index) => ({
      sentence,
      score: keywords.reduce((total, word) => total + (sentence.toLowerCase().includes(word) ? 1 : 0), 0) + (index === 0 ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.sentence);
  const keyIdeas = ranked.slice(0, Math.min(6, ranked.length));
  const title = titleBase ? `Fiche — ${titleBase}` : truncate(keyIdeas[0], 70).replace(/[.:;,!?]+$/, "");
  const summary = truncate(sentences.slice(0, 2).join(" "), 360);

  const cards: Array<{ front: string; back: string }> = [];
  const seen = new Set<string>();
  for (const sentence of keyIdeas) {
    const shortKey = sentence.slice(0, 28).toLowerCase();
    if (seen.has(shortKey)) continue;
    seen.add(shortKey);
    const match = /^(.{4,70}?)\s+(est|sont|signifie|désigne|correspond|consiste|permet|définit|sert à)\b/i.exec(sentence);
    const front = match
      ? `Que signifie ou à quoi sert « ${match[1].replace(/^(une|un|des|les|la|le|l')\s*/i, "").trim()} » ?`
      : `Explique : ${truncate(sentence.split(/\s+/).slice(0, 6).join(" "), 60)}…`;
    cards.push({ front, back: sentence });
    if (cards.length >= 8) break;
  }
  if (cards.length === 0) cards.push({ front: "Idée principale du document", back: sentences[0] });

  if (input.mode === "flashcards") {
    return {
      title: titleBase ? `Flashcards — ${titleBase}` : "Flashcards",
      summary: `${cards.length} carte${cards.length > 1 ? "s" : ""} générée${cards.length > 1 ? "s" : ""} à partir de ton texte.`,
      sections: [{ heading: "Mots-clés", bullets: keywords.length > 0 ? keywords : ["Aucun mot-clé détecté"] }],
      cards,
    };
  }

  return {
    title,
    summary,
    sections: [
      { heading: "L'essentiel", bullets: keyIdeas.slice(0, 4) },
      { heading: "Mots-clés à connaître", bullets: keywords.length > 0 ? keywords : ["—"] },
      { heading: "Pour aller plus loin", bullets: ["Explique ce cours à voix haute en 2 minutes sans regarder tes notes.", "Transforme chaque idée clé en question et teste-toi."] },
    ],
    cards,
  };
}

async function remoteGenerate(input: AiInput): Promise<AiStudyResult | null> {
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
  const instructions =
    input.mode === "plan"
      ? "Tu es un coach d'organisation pour un élève. Propose un plan de travail réaliste et bienveillant."
      : input.mode === "flashcards"
        ? "Tu es un professeur. Crée des flashcards efficaces (question claire au recto, réponse précise au verso)."
        : "Tu es un professeur. Rédige une fiche de révision structurée et claire.";
  const user = `Mode: ${input.mode}\nMatière: ${input.subject ?? "non précisée"}\nContenu:\n${cleanText(input.text ?? input.context ?? "")}\n\nRéponds STRICTEMENT en JSON avec la forme: {"title":string,"summary":string,"sections":[{"heading":string,"bullets":[string]}],"cards":[{"front":string,"back":string}]}`;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          { role: "system", content: `${instructions} Réponds uniquement avec un objet JSON valide.` },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const jsonStart = content.indexOf("{");
    const jsonEnd = content.lastIndexOf("}");
    if (jsonStart < 0 || jsonEnd <= jsonStart) return null;
    const parsed = JSON.parse(content.slice(jsonStart, jsonEnd + 1)) as Partial<AiStudyResult>;
    if (!parsed || typeof parsed.title !== "string" || typeof parsed.summary !== "string") return null;
    return {
      title: parsed.title,
      summary: parsed.summary,
      sections: Array.isArray(parsed.sections)
        ? parsed.sections
            .filter((section) => section && typeof section.heading === "string" && Array.isArray(section.bullets))
            .map((section) => ({ heading: section.heading, bullets: section.bullets.map(String) }))
        : [],
      cards: Array.isArray(parsed.cards)
        ? parsed.cards
            .filter((card) => card && typeof card.front === "string" && typeof card.back === "string")
            .map((card) => ({ front: card.front, back: card.back }))
        : [],
    };
  } catch {
    return null;
  }
}

export async function generateStudy(input: AiInput): Promise<{ provider: "ai" | "local"; result: AiStudyResult }> {
  const remote = await remoteGenerate(input);
  return { provider: remote ? "ai" : "local", result: remote ?? localGenerate(input) };
}

export function aiConfigured(): boolean {
  return Boolean(
    process.env.OPENROUTER_API_KEY || process.env.BASETEN_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_API_KEY,
  );
}
