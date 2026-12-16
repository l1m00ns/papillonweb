"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Mail,
  Pen,
  TextBubble,
  Users,
} from "@getpapillon/papicons";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { LogoLoader } from "@/components/ui/logo-loader";
import { Button } from "@/components/ui/button";
import { ClientApiError, getJson, postJson } from "@/lib/client-api";
import { cn, stripHtml } from "@/lib/utils";
import type { DiscussionDetail, DiscussionSummary } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

interface DemoThread {
  id: string;
  subject: string;
  with: string;
  closed: boolean;
  messages: Array<{ id: string; author: string; isMe: boolean; content: string; date: string }>;
}

const DEMO_THREADS_INIT: DemoThread[] = [
  {
    id: "demo-thread-1",
    subject: "Sortie pédagogique au musée d'Orsay",
    with: "Mme Dubois · Histoire-Géographie",
    closed: false,
    messages: [
      {
        id: "m1",
        author: "Mme Dubois",
        isMe: false,
        content:
          "<p>Bonjour à toutes et à tous, la sortie au musée d'Orsay aura lieu jeudi prochain. Pensez à apporter votre autorisation signée ainsi qu'un pique-nique.</p>",
        date: new Date(Date.now() - 3600_000 * 5).toISOString(),
      },
      {
        id: "m2",
        author: "Mme Dubois",
        isMe: false,
        content: "<p>Le rendez-vous est fixé à 8 h 15 devant le lycée. N'oubliez pas votre carnet de notes !</p>",
        date: new Date(Date.now() - 3600_000 * 4).toISOString(),
      },
    ],
  },
  {
    id: "demo-thread-2",
    subject: "Devoir maison de mathématiques",
    with: "M. Bernard · Mathématiques",
    closed: false,
    messages: [
      {
        id: "m3",
        author: "Moi",
        isMe: true,
        content: "<p>Bonjour Monsieur, pour l'exercice 3, faut-il rédiger la démonstration complète ou seulement donner le résultat ?</p>",
        date: new Date(Date.now() - 86400_000 * 2).toISOString(),
      },
      {
        id: "m4",
        author: "M. Bernard",
        isMe: false,
        content: "<p>Bonjour, rédige la démonstration complète : c'est la méthode qui compte. Bon courage !</p>",
        date: new Date(Date.now() - 86400_000 * 2 + 3600_000).toISOString(),
      },
    ],
  },
];

function formatDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  if (sameDay) {
    return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function initials(name: string): string {
  const parts = name.replace(/^(Mme|M\.|Mlle)\s+/i, "").split(/\s+/);
  return (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
}

export function MessagerieView() {
  const data = useAppStore((state) => state.data);
  const isDemo = Boolean(data?.demo);
  const isPronote = data?.provider === "pronote";

  const [threads, setThreads] = useState<DemoThread[]>(DEMO_THREADS_INIT);
  const [items, setItems] = useState<DiscussionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DiscussionDetail | null>(null);
  const [loading, setLoading] = useState(!isDemo);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (isDemo) {
      setLoading(false);
      return;
    }
    if (!isPronote) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    getJson<{ items: DiscussionSummary[] }>("/api/school/discussions")
      .then((response) => {
        if (!cancelled) setItems(response.items);
      })
      .catch((caught) => {
        if (cancelled) return;
        if (caught instanceof ClientApiError && caught.status === 401) {
          useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
          return;
        }
        setError(caught instanceof Error ? caught.message : "Impossible de charger la messagerie.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isPronote]);

  async function openRealDiscussion(id: string) {
    setSelectedId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const response = await getJson<{ detail: DiscussionDetail }>(`/api/school/discussions?id=${encodeURIComponent(id)}`);
      setDetail(response.detail);
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.status === 401) {
        useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
        return;
      }
      toast.error("Impossible d'ouvrir la discussion", { description: caught instanceof Error ? caught.message : undefined });
      setSelectedId(null);
    } finally {
      setDetailLoading(false);
    }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    const content = reply.trim();
    if (!content || !selectedId || sending) return;
    setSending(true);
    if (isDemo) {
      setThreads((current) =>
        current.map((thread) =>
          thread.id === selectedId
            ? {
                ...thread,
                messages: [
                  ...thread.messages,
                  {
                    id: `local-${Date.now()}`,
                    author: "Moi",
                    isMe: true,
                    content: `<p>${content.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`,
                    date: new Date().toISOString(),
                  },
                ],
              }
            : thread,
        ),
      );
      setReply("");
      setSending(false);
      toast.success("Message envoyé (démo)");
      return;
    }
    try {
      await postJson<{ status: string }>("/api/school/discussions", { discussionId: selectedId, content });
      setReply("");
      toast.success("Message envoyé");
      const response = await getJson<{ detail: DiscussionDetail }>(`/api/school/discussions?id=${encodeURIComponent(selectedId)}`);
      setDetail(response.detail);
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.status === 401) {
        useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
        return;
      }
      toast.error("Message non envoyé", { description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setSending(false);
    }
  }

  const activeDemo = isDemo ? threads.find((thread) => thread.id === selectedId) ?? null : null;

  return (
    <div>
      <PageHeader
        eyebrow="Messagerie"
        title="Mes discussions"
        description={
          <>
            Échange avec tes professeurs et la vie scolaire, directement depuis PapillonWeb.
            {isDemo ? " · conversations de démonstration" : ""}
          </>
        }
      />

      {loading ? (
        <div className="grid min-h-[320px] place-items-center">
          <LogoLoader label="On ouvre ta messagerie…" />
        </div>
      ) : error ? (
        <div className="rounded-[1.75rem] border border-rose-500/20 bg-surface p-6 text-center shadow-soft">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>
        </div>
      ) : !isDemo && !isPronote ? (
        <EmptyState
          icon={Mail}
          title="Messagerie disponible avec PRONOTE"
          description="La messagerie (discussions et réponses aux professeurs) est prise en charge pour les comptes PRONOTE."
        />
      ) : (
        <div className="grid min-h-[540px] grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
          {/* Liste */}
          <aside
            className={cn(
              "flex flex-col overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-soft",
              selectedId && "hidden lg:flex",
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
              <p className="text-[0.82rem] font-semibold tracking-tight">
                {isDemo ? threads.length : items.length} conversation{(isDemo ? threads.length : items.length) > 1 ? "s" : ""}
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.68rem] font-medium text-muted">
                <Users aria-hidden className="size-3.5" />
                {isDemo ? "Démo" : "PRONOTE"}
              </span>
            </div>
            {isDemo ? (
              <ul className="flex flex-col gap-1 p-2">
                {threads.map((thread) => {
                  const active = thread.id === selectedId;
                  const last = thread.messages[thread.messages.length - 1];
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(thread.id);
                          setReply("");
                        }}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors",
                          active ? "bg-primary-soft" : "hover:bg-surface-2",
                        )}
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-[0.78rem] font-semibold text-on-primary">
                          {initials(thread.with)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[0.86rem] font-semibold">{thread.subject}</span>
                            <span className="shrink-0 text-[0.68rem] text-muted">{last ? formatDay(last.date) : ""}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-[0.74rem] text-muted">{thread.with}</span>
                          <span className="mt-0.5 line-clamp-1 block text-[0.76rem] text-muted/90">
                            {last ? stripHtml(last.content) : ""}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : items.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  compact
                  icon={TextBubble}
                  title="Aucune discussion"
                  description="Tes échanges avec les professeurs apparaîtront ici."
                />
              </div>
            ) : (
              <ul className="flex flex-col gap-1 p-2">
                {items.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void openRealDiscussion(item.id)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors",
                          active ? "bg-primary-soft" : "hover:bg-surface-2",
                        )}
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-[0.78rem] font-semibold text-on-primary">
                          {initials(item.creator || "Discussion")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[0.86rem] font-semibold">{item.subject}</span>
                            <span className="shrink-0 text-[0.68rem] text-muted">{formatDay(item.date)}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-[0.74rem] text-muted">{item.preview}</span>
                          {item.unread > 0 && (
                            <span className="mt-1 inline-flex rounded-full bg-primary px-2 py-0.5 text-[0.64rem] font-semibold text-on-primary">
                              {item.unread} non lu{item.unread > 1 ? "s" : ""}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Fil de discussion */}
          <section
            className={cn(
              "flex min-h-[540px] flex-col overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-soft",
              !selectedId && "hidden lg:flex",
            )}
          >
            {isDemo && activeDemo ? (
              <>
                <header className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Retour aux discussions"
                    className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft aria-hidden className="size-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.96rem] font-semibold tracking-tight">{activeDemo.subject}</p>
                    <p className="truncate text-[0.76rem] text-muted">{activeDemo.with}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[0.68rem] font-semibold text-primary-ink">
                    <Check aria-hidden className="size-3" />
                    Ouverte
                  </span>
                </header>
                <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-5 sm:px-6">
                  {activeDemo.messages.map((message) => (
                    <div key={message.id} className={cn("flex", message.isMe ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-4 py-3 shadow-soft sm:max-w-[72%]",
                          message.isMe
                            ? "rounded-br-md bg-primary text-on-primary"
                            : "rounded-bl-md border border-border bg-background/60 text-foreground",
                        )}
                      >
                        {!message.isMe && (
                          <p className="mb-1 text-[0.7rem] font-semibold text-primary">{message.author}</p>
                        )}
                        <p className="text-[0.88rem]/relaxed">{stripHtml(message.content)}</p>
                        <p
                          className={cn(
                            "mt-1.5 text-right text-[0.64rem]",
                            message.isMe ? "text-white/65" : "text-muted",
                          )}
                        >
                          {formatTime(message.date)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendReply} className="border-t border-border p-3.5 sm:p-4">
                  <div className="flex items-end gap-2 rounded-2xl border border-border bg-background/50 p-2 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]">
                    <textarea
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      rows={1}
                      placeholder="Écris ta réponse…"
                      aria-label="Ta réponse"
                      className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[0.88rem] outline-none placeholder:text-muted/60"
                    />
                    <Button type="submit" size="sm" loading={sending} disabled={!reply.trim()}>
                      <Pen aria-hidden className="size-4" />
                      Envoyer
                    </Button>
                  </div>
                </form>
              </>
            ) : isDemo ? (
              <div className="grid flex-1 place-items-center p-6">
                <EmptyState
                  icon={TextBubble}
                  title="Choisis une conversation"
                  description="Sélectionne une discussion à gauche pour lire les messages et répondre."
                  className="border-0 bg-transparent"
                />
              </div>
            ) : detailLoading ? (
              <div className="grid flex-1 place-items-center p-6">
                <LogoLoader label="On charge les messages…" />
              </div>
            ) : detail && selectedId ? (
              <>
                <header className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Retour aux discussions"
                    className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft aria-hidden className="size-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.96rem] font-semibold tracking-tight">{detail.subject}</p>
                    <p className="truncate text-[0.76rem] text-muted">{detail.preview}</p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold",
                      detail.closed
                        ? "bg-surface-2 text-muted"
                        : "bg-primary-soft text-primary-ink",
                    )}
                  >
                    <Clock aria-hidden className="size-3" />
                    {detail.closed ? "Fermée" : "Ouverte"}
                  </span>
                </header>
                <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-5 sm:px-6">
                  {detail.messages.length === 0 ? (
                    <p className="py-8 text-center text-[0.84rem] text-muted">Aucun message dans cette discussion.</p>
                  ) : (
                    detail.messages.map((message) => (
                      <div key={message.id} className={cn("flex", message.isMe ? "justify-end" : "justify-start")}>
                        <div
                          className={cn(
                            "max-w-[85%] rounded-2xl px-4 py-3 shadow-soft sm:max-w-[72%]",
                            message.isMe
                              ? "rounded-br-md bg-primary text-on-primary"
                              : "rounded-bl-md border border-border bg-background/60 text-foreground",
                          )}
                        >
                          {!message.isMe && (
                            <p className="mb-1 text-[0.7rem] font-semibold text-primary">{message.author}</p>
                          )}
                          <div
                            className="rich-content text-[0.88rem]/relaxed"
                            dangerouslySetInnerHTML={{ __html: message.content }}
                          />
                          <p
                            className={cn(
                              "mt-1.5 text-right text-[0.64rem]",
                              message.isMe ? "text-white/65" : "text-muted",
                            )}
                          >
                            {formatTime(message.date)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                {detail.canReply ? (
                  <form onSubmit={sendReply} className="border-t border-border p-3.5 sm:p-4">
                    <div className="flex items-end gap-2 rounded-2xl border border-border bg-background/50 p-2 transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]">
                      <textarea
                        value={reply}
                        onChange={(event) => setReply(event.target.value)}
                        rows={1}
                        placeholder="Écris ta réponse…"
                        aria-label="Ta réponse"
                        className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[0.88rem] outline-none placeholder:text-muted/60"
                      />
                      <Button type="submit" size="sm" loading={sending} disabled={!reply.trim()}>
                        <Pen aria-hidden className="size-4" />
                        Envoyer
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="border-t border-border px-5 py-3.5 text-center text-[0.78rem] text-muted">
                    Cette discussion est fermée : tu ne peux plus y répondre.
                  </p>
                )}
              </>
            ) : (
              <div className="grid flex-1 place-items-center p-6">
                <EmptyState
                  icon={Mail}
                  title="Choisis une conversation"
                  description="Sélectionne une discussion à gauche pour lire les messages et répondre."
                  className="border-0 bg-transparent"
                />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
