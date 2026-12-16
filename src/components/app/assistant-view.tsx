"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import {
  ArrowRight,
  Bookmark,
  Check,
  Download,
  GraduationHat,
  Lightbulb,
  Sparkles,
  Tasks,
  TextBubble,
  Trash,
} from "@getpapillon/papicons";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { postJson, ClientApiError } from "@/lib/client-api";
import { downloadBlob } from "@/lib/convert";
import { cn, stripHtml } from "@/lib/utils";
import type { AiStudyResult } from "@/lib/ai-local";
import { ASSISTANT_TOOLS, type AssistantAction } from "@/lib/assistant-tools";
import { executeAssistantActions } from "@/lib/assistant-executor";
import { coursesForDay, formatDecimal, formatDueLabel, getPeriodById, sortHomework } from "@/lib/stats";
import { useAppStore } from "@/stores/use-app-store";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { useUiStore } from "@/stores/use-ui-store";

type AiMode = "chat" | "plan" | "lesson" | "flashcards";

const MODES: Array<{ id: AiMode; label: string; description: string; icon: typeof Tasks }> = [
  { id: "chat", label: "Chat & actions", description: "Un chatbot qui exécute tes actions dans PapillonWeb", icon: TextBubble },
  { id: "plan", label: "Plan d'organisation", description: "Un planning simple pour tes devoirs et rappels", icon: Tasks },
  { id: "lesson", label: "Fiche de révision", description: "L'essentiel d'un cours en points clairs", icon: GraduationHat },
  { id: "flashcards", label: "Flashcards", description: "Des cartes question / réponse pour t'entraîner", icon: Bookmark },
];

interface GenerateResponse {
  provider: "ai" | "local";
  result: AiStudyResult;
  aiConfigured: boolean;
}

interface ChatResponse {
  reply: string;
  actions: AssistantAction[];
  provider: "ai" | "local";
  aiConfigured: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: string[];
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Salut ! Je suis ton assistant MCP. Je peux ouvrir une page, créer un pense-bête, un rappel ou un événement, cocher un devoir, changer le thème ou les widgets, créer des flashcards et résumer tes données. Que veux-tu faire ?",
};

const CHAT_SUGGESTIONS = [
  "Quels devoirs pour demain ?",
  "Ajoute un pense-bête : réviser le contrôle de maths",
  "Passe en mode Top",
  "Ouvre l'emploi du temps",
];

const SAMPLE_LESSON = `La dérivée d'une fonction mesure la vitesse à laquelle cette fonction varie. Pour une fonction f définie sur un intervalle, le nombre dérivé en a est la limite du taux d'accroissement lorsque h tend vers 0.
Une fonction est dérivable sur un intervalle si elle admet une dérivée en chaque point de cet intervalle. La dérivée d'une somme est la somme des dérivées. Pour un produit, (uv)' = u'v + uv'. Pour un quotient, (u/v)' = (u'v - uv') / v².
La dérivée permet d'étudier les variations d'une fonction : si f' est positive sur un intervalle, alors f est croissante. Si f' est négative, alors f est décroissante. La tangente à la courbe au point d'abscisse a a pour équation y = f'(a)(x - a) + f(a).`;

function buildPlanContext(
  homework: Array<{ subject: string; description: string; dueDate: string }>,
  reminders: Array<{ title: string; dueAt: string; done: boolean }>,
  events: Array<{ title: string; date: string; time?: string }>,
): string {
  const lines: string[] = [];
  const fmt = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(date);
  };
  const pending = homework
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 12);
  for (const item of pending) {
    lines.push(`${stripHtml(item.description).slice(0, 110)} (${item.subject}, pour ${fmt(item.dueDate)})`);
  }
  for (const reminder of reminders.filter((entry) => !entry.done).slice(0, 6)) {
    lines.push(`${reminder.title} (rappel ${fmt(reminder.dueAt)})`);
  }
  const today = new Date().toISOString().slice(0, 10);
  for (const event of events.filter((entry) => entry.date >= today).slice(0, 6)) {
    lines.push(`${event.title} (agenda ${fmt(`${event.date}T${event.time ?? "09:00"}:00`)})`);
  }
  return lines.join("\n");
}

export function AssistantView() {
  const router = useRouter();
  const data = useAppStore((state) => state.data);
  const reminders = useCustomizationStore((state) => state.reminders);
  const events = useCustomizationStore((state) => state.events);
  const decks = useCustomizationStore((state) => state.decks);
  const addDeck = useCustomizationStore((state) => state.addDeck);
  const deleteDeck = useCustomizationStore((state) => state.deleteDeck);

  const [mode, setMode] = useState<AiMode>("chat");
  const [subject, setSubject] = useState("");
  const [lessonText, setLessonText] = useState("");
  const [planContext, setPlanContext] = useState("");
  const [result, setResult] = useState<AiStudyResult | null>(null);
  const [provider, setProvider] = useState<"ai" | "local" | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatMountedRef = useRef(false);

  useEffect(() => {
    if (!chatMountedRef.current) {
      chatMountedRef.current = true;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, chatLoading]);

  // Pré-remplit le plan avec les devoirs, rappels et événements de l'utilisateur.
  useEffect(() => {
    if (mode !== "plan") return;
    const generated = buildPlanContext(data?.homework ?? [], reminders, events);
    setPlanContext(generated || "");
  }, [mode, data?.homework, reminders, events]);

  function switchMode(next: AiMode) {
    if (loading || chatLoading) return;
    setMode(next);
    setError(null);
    setChatError(null);
  }

  function buildChatContext(): string {
    const current = useAppStore.getState().data;
    const custom = useCustomizationStore.getState();
    const ui = useUiStore.getState();
    const lines: string[] = [];
    if (current) {
      lines.push(`Service scolaire : ${current.provider}${current.demo ? " (démo)" : ""}`);
      lines.push(`Profil affiché : ${custom.profile.displayName.trim() || "profil personnalisé"}`);
      const period = getPeriodById(current, useAppStore.getState().activePeriodId);
      if (period) {
        lines.push(`Période : ${period.name} · moyenne ${formatDecimal(period.average)}/20${period.classAverage !== null ? ` · classe ${formatDecimal(period.classAverage)}/20` : ""}`);
      }
      const pending = sortHomework(current.homework.filter((item) => !item.done));
      lines.push(`Devoirs en attente (${pending.length}) : ${pending.slice(0, 6).map((item) => `${item.subject} — ${stripHtml(item.description).slice(0, 70)} (${formatDueLabel(item.dueDate)})`).join(" | ") || "aucun"}`);
      const today = coursesForDay(current.timetable, new Date());
      lines.push(`Cours aujourd'hui : ${today.slice(0, 6).map((course) => `${new Date(course.from).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} ${course.subject}${course.room ? ` (${course.room})` : ""}`).join(" | ") || "aucun"}`);
      lines.push(`Actualités : ${current.news.slice(0, 3).map((item) => item.title).join(" | ") || "aucune"}`);
    }
    lines.push(`Navigation : ${custom.navMode} · Disposition : ${custom.layoutMode} · Widgets : ${custom.widgets.join(", ")} · Thème : ${ui.theme} · Accent : ${ui.accent}`);
    return lines.join("\n");
  }

  async function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chatLoading) return;
    const userMessage: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const history = [...messages.filter((message) => message.id !== "welcome"), userMessage].map((message) => ({
      role: message.role,
      content: message.content,
    }));
    setMessages((current) => [...current, userMessage]);
    setChatInput("");
    setChatError(null);
    setChatLoading(true);
    try {
      const response = await postJson<ChatResponse>("/api/ai/chat", {
        messages: history.slice(-12),
        context: buildChatContext(),
      });
      setAiConfigured(response.aiConfigured);
      const executed = await executeAssistantActions(response.actions, {
        navigate: (path) => router.push(path as Route),
      });
      const parts = [response.reply.trim()];
      if (executed.summary) parts.push(executed.summary);
      const content = parts.filter(Boolean).join("\n\n") || "C'est fait !";
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: "assistant", content, actions: executed.results },
      ]);
    } catch (caught) {
      const message = caught instanceof ClientApiError ? caught.message : "L'assistant n'a pas pu répondre. Réessaie dans un instant.";
      setChatError(message);
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: "assistant", content: "Je n'ai pas réussi à répondre. Réessaie dans un instant." },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  function handleChatKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendChat(chatInput);
    }
  }

  function clearChat() {
    setMessages([WELCOME_MESSAGE]);
    setChatError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    const payload =
      mode === "plan"
        ? { mode, subject: subject.trim() || undefined, context: planContext.trim() }
        : { mode, subject: subject.trim() || undefined, text: lessonText.trim() };
    if (mode === "plan" && !planContext.trim()) {
      setError("Ajoute au moins un devoir, un rappel ou un événement à organiser.");
      return;
    }
    if (mode !== "plan" && lessonText.trim().length < 30) {
      setError("Colle un texte de cours (au moins quelques phrases) ou choisis une actualité.");
      return;
    }
    setLoading(true);
    setResult(null);
    setFlipped({});
    try {
      const response = await postJson<GenerateResponse>("/api/ai/generate", payload);
      setResult(response.result);
      setProvider(response.provider);
      setAiConfigured(response.aiConfigured);
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught.message : "L'assistant n'a pas pu répondre. Réessaie dans un instant.");
    } finally {
      setLoading(false);
    }
  }

  function saveDeck() {
    if (!result || result.cards.length === 0) return;
    addDeck({ title: result.title, subject: subject.trim() || undefined, cards: result.cards });
    toast.success("Jeu de flashcards enregistré", { description: `${result.cards.length} cartes disponibles hors ligne.` });
  }

  function downloadLesson() {
    if (!result) return;
    const md = [
      `# ${result.title}`,
      "",
      result.summary,
      "",
      ...result.sections.flatMap((section) => [`## ${section.heading}`, "", ...section.bullets.map((bullet) => `- ${bullet}`), ""]),
      ...(result.cards.length > 0
        ? ["## Questions d'entraînement", "", ...result.cards.flatMap((card) => [`### ${card.front}`, "", card.back, ""])]
        : []),
    ].join("\n");
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), "fiche-revision.md");
    toast.success("Fiche téléchargée", { description: "fiche-revision.md" });
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        eyebrow="Assistant IA"
        title="Ton copilote d'organisation et de révision"
        description="Un chatbot qui exécute tes actions dans PapillonWeb (pense-bêtes, rappels, agenda, devoirs, thème, widgets…), un plan de travail, une fiche ou des flashcards. Tes cours et tes réponses ne sont jamais conservés."
      />

      {/* Modes */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((item) => {
          const active = mode === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => switchMode(item.id)}
              className={cn(
                "choice-3d flex items-center gap-3 rounded-2xl border p-3.5 text-left",
                active
                  ? "border-primary bg-primary-soft/60"
                  : "border-border bg-surface hover:border-foreground/15 hover:bg-surface-2/60",
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                  active ? "bg-primary text-on-primary" : "bg-surface-2 text-muted",
                )}
              >
                <Icon aria-hidden className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9rem] leading-tight font-semibold">{item.label}</span>
                <span className="mt-0.5 block text-[0.74rem]/snug text-muted">{item.description}</span>
              </span>
              {active && <Check aria-hidden className="size-4 shrink-0 text-primary" />}
            </button>
          );
        })}
      </div>

      {mode === "chat" ? (
        <div className="mt-4 flex flex-col overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/40 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="relative grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary shadow-soft">
                <TextBubble aria-hidden className="size-5" />
                <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-surface bg-emerald-400" aria-hidden />
              </span>
              <div>
                <p className="flex flex-wrap items-center gap-2 text-[0.95rem] font-semibold tracking-tight">
                  Assistant MCP
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.6rem] font-semibold tracking-wide text-primary-ink uppercase">
                    Actions en direct
                  </span>
                </p>
                <p className="mt-0.5 text-[0.76rem] text-muted">
                  Pose une question ou demande une action : il l&apos;exécute dans PapillonWeb.
                </p>
              </div>
            </div>
            {messages.length > 1 && (
              <button
                type="button"
                onClick={clearChat}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[0.74rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                <Trash aria-hidden className="size-3.5" />
                Effacer
              </button>
            )}
          </div>

          <div className="flex max-h-[440px] min-h-[280px] flex-col gap-3 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn("flex gap-2.5", message.role === "user" ? "justify-end" : "justify-start")}
              >
                {message.role === "assistant" && (
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Sparkles aria-hidden className="size-4" />
                  </span>
                )}
                <div
                  className={cn(
                    "max-w-[86%] rounded-2xl px-4 py-3 text-[0.86rem]/relaxed whitespace-pre-line",
                    message.role === "user"
                      ? "rounded-br-md bg-primary text-on-primary shadow-[0_10px_24px_-14px_var(--primary)]"
                      : "rounded-bl-md border border-border bg-surface-2/60 text-foreground",
                  )}
                >
                  {message.content}
                  {message.actions && message.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {message.actions.map((action, index) => (
                        <span
                          key={`${action}-${index}`}
                          className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-[0.7rem] font-medium text-primary-ink"
                        >
                          <Check aria-hidden className="size-3" />
                          {action}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex gap-2.5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Sparkles aria-hidden className="size-4" />
                </span>
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-border bg-surface-2/60 px-4 py-3.5">
                  <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.2s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.1s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-border/70 px-4 py-3 sm:px-6">
              {CHAT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void sendChat(suggestion)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/40 px-3 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/50 hover:text-foreground disabled:opacity-50"
                >
                  {suggestion}
                  <ArrowRight aria-hidden className="size-3 shrink-0" />
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendChat(chatInput);
            }}
            className="border-t border-border p-3 sm:p-4"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-background/40 p-2 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]">
              <textarea
                value={chatInput}
                onChange={(event) => {
                  setChatInput(event.target.value.slice(0, 1200));
                  if (chatError) setChatError(null);
                }}
                onKeyDown={handleChatKeyDown}
                rows={1}
                placeholder="Demande une action ou pose une question…"
                aria-label="Message à l'assistant"
                disabled={chatLoading}
                className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[0.88rem] outline-none placeholder:text-muted/60"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Envoyer le message"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-soft transition-transform hover:scale-105 disabled:opacity-40"
              >
                <ArrowRight aria-hidden className="size-4.5" />
              </button>
            </div>
            {chatError && (
              <p role="alert" className="mt-2 px-1 text-[0.8rem] text-rose-600 dark:text-rose-300">
                {chatError}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[0.72rem] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles aria-hidden className="size-3.5 text-primary" />
                {aiConfigured === false
                  ? "Mode local · ajoute OPENROUTER_API_KEY dans .env.local pour l'IA conversationnelle"
                  : "Aucune donnée conservée sur le serveur"}
              </span>
              <span>{ASSISTANT_TOOLS.length} actions MCP disponibles</span>
            </div>
          </form>

          <details className="border-t border-border px-4 py-3 sm:px-6">
            <summary className="cursor-pointer text-[0.78rem] font-medium text-muted transition-colors hover:text-foreground">
              Voir les actions MCP disponibles
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ASSISTANT_TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  className="flex items-start gap-2 rounded-xl border border-border/70 bg-background/40 px-3 py-2"
                >
                  <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-[0.78rem] font-medium">{tool.label}</p>
                    <p className="text-[0.7rem]/snug text-muted">{tool.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </details>
        </div>
      ) : (
        <>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4 rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-6">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ai-subject" className="px-1 text-[0.8rem] font-medium">
            Matière <span className="font-normal text-muted">(facultatif)</span>
          </label>
          <input
            id="ai-subject"
            type="text"
            value={subject}
            onChange={(event) => setSubject(event.target.value.slice(0, 80))}
            placeholder="Ex. Mathématiques, Histoire-Géographie…"
            className="h-11 w-full rounded-2xl border border-border bg-background/40 px-4 text-[0.88rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
            disabled={loading}
          />
        </div>

        {mode === "plan" ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <label htmlFor="ai-plan" className="text-[0.8rem] font-medium">
                Ce que tu as à faire
              </label>
              <span className="inline-flex items-center gap-1.5 text-[0.72rem] text-muted">
                <Lightbulb aria-hidden className="size-3.5 text-amber-500" />
                Rempli automatiquement depuis tes devoirs, rappels et agenda
              </span>
            </div>
            <textarea
              id="ai-plan"
              value={planContext}
              onChange={(event) => setPlanContext(event.target.value)}
              rows={6}
              placeholder="Ex. Réviser le contrôle de maths pour jeudi&#10;Finir l'exercice 4 de SVT"
              className="w-full resize-y rounded-2xl border border-border bg-background/40 px-4 py-3 text-[0.86rem]/relaxed outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
              disabled={loading}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <label htmlFor="ai-text" className="text-[0.8rem] font-medium">
                {mode === "lesson" ? "Ton cours ou document" : "Le contenu à transformer en flashcards"}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLessonText(SAMPLE_LESSON);
                    if (!subject.trim()) setSubject("Mathématiques");
                    setError(null);
                  }}
                  disabled={loading}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-background/40 px-2.5 text-[0.72rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                >
                  <Sparkles aria-hidden className="size-3" />
                  Exemple de cours
                </button>
              </div>
            </div>
            <textarea
              id="ai-text"
              value={lessonText}
              onChange={(event) => {
                setLessonText(event.target.value);
                if (error) setError(null);
              }}
              rows={8}
              placeholder="Colle ici ton cours, une leçon, un extrait de document…"
              className="w-full resize-y rounded-2xl border border-border bg-background/40 px-4 py-3 text-[0.86rem]/relaxed outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
              disabled={loading}
            />
            {(data?.news.length ?? 0) > 0 && (
              <div className="mt-1.5 flex flex-col gap-1.5">
                <p className="px-1 text-[0.72rem] font-semibold tracking-[0.1em] text-muted uppercase">
                  Ou partir d&apos;une actualité
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {data!.news.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setLessonText(`${item.title}\n\n${stripHtml(item.content || item.excerpt)}`);
                        if (error) setError(null);
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-background/40 px-3 py-1.5 text-[0.76rem] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/50 hover:text-foreground"
                    >
                      <span className="max-w-[220px] truncate">{item.title}</span>
                      <ArrowRight aria-hidden className="size-3 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.07] px-3.5 py-3 text-[0.84rem]/relaxed text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="inline-flex items-center gap-1.5 text-[0.74rem] text-muted">
            <Sparkles aria-hidden className="size-3.5 text-primary" />
            {aiConfigured === false
              ? "Génération locale active · ajoute OPENROUTER_API_KEY dans .env.local pour activer l'IA"
              : "Aucun contenu n'est stocké sur le serveur"}
          </p>
          <Button type="submit" loading={loading} className="min-w-[170px]">
            {!loading && <Sparkles aria-hidden className="size-4" />}
            {mode === "plan" ? "Générer mon plan" : mode === "lesson" ? "Créer ma fiche" : "Créer mes flashcards"}
          </Button>
        </div>
      </form>

      {/* Chargement */}
      {loading && (
        <div className="mt-5 grid min-h-[220px] place-items-center rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft">
          <LogoLoader label="L'assistant réfléchit…" />
        </div>
      )}

      {/* Résultat */}
      {result && !loading && (
        <section className="mt-5 flex flex-col gap-4 rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[0.66rem] font-semibold tracking-wide text-primary-ink uppercase">
                  {provider === "ai" ? "Généré par IA" : "Généré localement"}
                </span>
                {provider === "local" && (
                  <span className="text-[0.72rem] text-muted">Sans clé IA · résultat déterministe à partir de ton texte</span>
                )}
              </div>
              <h2 className="mt-2 text-[1.35rem] leading-tight font-semibold tracking-tight text-balance">{result.title}</h2>
              {result.summary && <p className="mt-1.5 max-w-3xl text-[0.9rem]/relaxed text-muted">{result.summary}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {mode === "lesson" && (
                <Button variant="secondary" size="sm" onClick={downloadLesson}>
                  <Download aria-hidden className="size-4" />
                  Fiche en Markdown
                </Button>
              )}
              {result.cards.length > 0 && (
                <Button variant="secondary" size="sm" onClick={saveDeck}>
                  <Bookmark aria-hidden className="size-4" />
                  Enregistrer le jeu
                </Button>
              )}
            </div>
          </div>

          {result.sections.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.sections.map((section, index) => (
                <div
                  key={`${section.heading}-${index}`}
                  className={cn(
                    "rounded-2xl border border-border/70 bg-background/40 p-4",
                    result.sections.length % 2 === 1 && index === result.sections.length - 1 && "md:col-span-2",
                  )}
                >
                  <p className="text-[0.72rem] font-semibold tracking-[0.1em] text-primary uppercase">{section.heading}</p>
                  <ul className="mt-2.5 flex flex-col gap-2">
                    {section.bullets.map((bullet, bulletIndex) => (
                      <li key={bulletIndex} className="flex items-start gap-2.5 text-[0.86rem]/relaxed">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {result.cards.length > 0 && (
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">
                  {mode === "flashcards" ? "Tes flashcards" : "Questions pour t'entraîner"}
                </p>
                <span className="text-[0.74rem] text-muted">Clique sur une carte pour retourner</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {result.cards.map((card, index) => {
                  const isFlipped = Boolean(flipped[index]);
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setFlipped((current) => ({ ...current, [index]: !current[index] }))}
                      aria-pressed={isFlipped}
                      className={cn(
                        "flex min-h-[108px] flex-col justify-between gap-2 rounded-2xl border p-4 text-left transition-all duration-300",
                        isFlipped
                          ? "border-primary/40 bg-primary-soft/60 shadow-soft"
                          : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/60",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2 text-[0.64rem] font-semibold tracking-[0.1em] text-muted uppercase">
                        {isFlipped ? "Réponse" : `Question ${index + 1}`}
                        <span className={cn("rounded-full px-2 py-0.5", isFlipped ? "bg-primary text-on-primary" : "bg-surface-2 text-muted")}>
                          {isFlipped ? "Retourner" : "Voir"}
                        </span>
                      </span>
                      <span className={cn("text-[0.86rem]/relaxed", isFlipped ? "font-medium" : "font-semibold")}>
                        {isFlipped ? card.back : card.front}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

        </>
      )}

      {/* Jeux enregistrés */}
      {decks.length > 0 && (
        <section className="mt-5 rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
              <Bookmark aria-hidden className="size-4.5" />
            </span>
            <div>
              <h2 className="text-[0.95rem] font-semibold tracking-tight">Mes jeux de flashcards</h2>
              <p className="text-[0.76rem] text-muted">Enregistrés dans ce navigateur, disponibles à tout moment.</p>
            </div>
          </div>
          <ul className="mt-4 flex flex-col gap-2">
            {decks.map((deck) => (
              <li
                key={deck.id}
                className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/40 px-3.5 py-3"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
                  <GraduationHat aria-hidden className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.88rem] font-semibold">{deck.title}</p>
                  <p className="mt-0.5 truncate text-[0.74rem] text-muted">
                    {deck.cards.length} carte{deck.cards.length > 1 ? "s" : ""}
                    {deck.subject ? ` · ${deck.subject}` : ""} ·{" "}
                    {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(deck.createdAt))}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const md = [`# ${deck.title}`, "", ...deck.cards.flatMap((card) => [`## ${card.front}`, "", card.back, ""])].join("\n");
                    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), "flashcards.md");
                    toast.success("Flashcards exportées", { description: "flashcards.md" });
                  }}
                  aria-label={`Exporter ${deck.title}`}
                  title="Exporter en Markdown"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-primary"
                >
                  <Download aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteDeck(deck.id)}
                  aria-label={`Supprimer ${deck.title}`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
                >
                  <Trash aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

