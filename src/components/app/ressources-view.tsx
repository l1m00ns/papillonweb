"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, parseISO } from "date-fns";
import { strToU8, zipSync } from "fflate";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Download,
  Folder,
  Info,
  Lock,
  Upload,
} from "@getpapillon/papicons";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ConvertDialog, type ConvertSource } from "@/components/app/convert-dialog";
import { LogoLoader } from "@/components/ui/logo-loader";
import { Button } from "@/components/ui/button";
import { ClientApiError, getJson } from "@/lib/client-api";
import { downloadBlob, formatCount, safeFileName } from "@/lib/convert";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import { cn, weekKey } from "@/lib/utils";
import type { LockerAssignment, ResourceFile, ResourceItem } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

/* -------------------------------------------------------------------------- */
/*                               Données démo                                 */
/* -------------------------------------------------------------------------- */

function isoAt(weekStart: string, dayOffset: number, hour: number, minute = 0): string {
  const date = addDays(parseISO(weekStart), dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function buildDemoText(subject: string, title: string): string {
  const lower = subject.toLowerCase();
  if (lower.includes("math")) {
    return `${title}\n\nLa dérivée d'une fonction mesure la vitesse à laquelle cette fonction varie. Pour une fonction f définie sur un intervalle, le nombre dérivé en a est la limite du taux d'accroissement lorsque h tend vers 0 : f'(a) = lim (f(a+h) - f(a)) / h.\n\nRègles de calcul essentielles : la dérivée d'une somme est la somme des dérivées ; pour un produit (uv)' = u'v + uv' ; pour un quotient (u/v)' = (u'v - uv') / v².\n\nApplications : la dérivée permet d'étudier les variations d'une fonction, de déterminer ses extremums et de construire sa courbe représentative. Le signe de f' donne le sens de variation de f.\n\nÀ retenir : la tangente à la courbe au point d'abscisse a a pour équation y = f'(a)(x - a) + f(a).`;
  }
  if (lower.includes("vie") || lower.includes("svt") || lower.includes("terre")) {
    return `${title}\n\nL'ADN (acide désoxyribonucléique) est le support moléculaire de l'information génétique. Il est constitué de deux brins complémentaires enroulés en double hélice.\n\nChaque brin est formé d'une succession de nucléotides : adénine (A), thymine (T), guanine (G) et cytosine (C). L'appariement est strict : A avec T, et G avec C.\n\nL'extraction de l'ADN repose sur plusieurs étapes : lyse cellulaire, précipitation des protéines, puis séparation de l'ADN avec de l'alcool froid. On peut ensuite vérifier sa présence par coloration.\n\nÀ retenir : la complémentarité des bases explique la réplication conforme de l'ADN lors de la division cellulaire.`;
  }
  if (lower.includes("fran")) {
    return `${title}\n\nDans ce chapitre de Germinal, Émile Zola décrit l'univers des mines du Nord de la France au XIXe siècle. Étienne Lantier découvre les conditions de travail terribles des mineurs.\n\nLe narrateur montre la solidarité du groupe ouvrier, mais aussi la violence et la misère qui pèsent sur les familles. Les descriptions sont réalistes et souvent symboliques.\n\nPistes d'analyse : repérer les champs lexicaux de la souffrance et de la révolte, étudier les métaphores du monstre et de la mine, et s'interroger sur la dimension sociale du roman.\n\nÀ retenir : Germinal est un roman naturaliste engagé qui transforme un fait social en épopée collective.`;
  }
  if (lower.includes("anglais") || lower.includes("english")) {
    return `${title}\n\nUseful phrases for an oral presentation:\n\n- Introduction: "Today I'd like to talk about…" / "My presentation will focus on…"\n- Structure: "First, I will examine… Then, I will move on to… Finally, I will conclude."\n- Giving examples: "For instance…" / "To illustrate this point…"\n- Concluding: "To sum up…" / "Thank you for your attention. Do you have any questions?"\n\nTips: breathe slowly, look at your audience, and keep your notes short. Practise your 3-minute speech at least twice.`;
  }
  return `${title}\n\nCe document rassemble les points essentiels à connaître pour la séance : définitions, méthodes et exemples.\n\nPremière idée clé : reformule chaque notion avec tes propres mots et vérifie que tu peux l'expliquer à voix haute sans regarder tes notes.\n\nDeuxième idée clé : entraîne-toi sur un exercice d'application, puis corrige-toi en comparant avec la méthode du cours.\n\nPour aller plus loin : prépare deux questions à poser au professeur et note-les dans ton pense-bête.`;
}

function buildDemoResources(weekStart: string): ResourceItem[] {
  return [
    {
      id: "demo-res-1",
      subject: "Mathématiques",
      teacher: "M. Bernard",
      from: isoAt(weekStart, 0, 8),
      to: isoAt(weekStart, 0, 10),
      haveAssignment: true,
      assignmentDeadline: isoAt(weekStart, 4, 18),
      contents: [
        {
          id: "demo-c1",
          title: "Chapitre 5 — Dérivation et applications",
          description:
            "Cours complet : nombre dérivé, fonction dérivée, règles de calcul, tangentes et tableau de variations.",
          category: "Cours",
          files: [{ name: "Chapitre 5 - Derivation (cours).pdf" }, { name: "Fiche methodes derivation.pdf" }],
        },
        {
          id: "demo-c2",
          title: "Exercices d'application",
          description: "Douze exercices progressifs pour s'entraîner avant le contrôle.",
          category: "Exercices",
          files: [{ name: "Exercices derivation.pdf" }],
        },
      ],
    },
    {
      id: "demo-res-2",
      subject: "Sciences de la vie et de la Terre",
      teacher: "Mme Roux",
      from: isoAt(weekStart, 1, 10),
      to: isoAt(weekStart, 1, 12),
      haveAssignment: false,
      contents: [
        {
          id: "demo-c3",
          title: "TP — Extraction et identification de l'ADN",
          description: "Protocole détaillé, matériel nécessaire et questions d'exploitation.",
          category: "TP",
          files: [{ name: "TP ADN - protocole.pdf" }],
        },
      ],
    },
    {
      id: "demo-res-3",
      subject: "Français",
      teacher: "Mme Leroy",
      from: isoAt(weekStart, 2, 14),
      to: isoAt(weekStart, 2, 16),
      haveAssignment: false,
      contents: [
        {
          id: "demo-c4",
          title: "Lecture analytique — Chapitre 7 de Germinal",
          description: "Extrait annoté et pistes de commentaire pour préparer la séance.",
          category: "Lecture",
          files: [{ name: "Germinal chapitre 7 - extrait.pdf" }],
        },
      ],
    },
    {
      id: "demo-res-4",
      subject: "Anglais LVA",
      teacher: "Mr. Clarke",
      from: isoAt(weekStart, 3, 9),
      to: isoAt(weekStart, 3, 10),
      haveAssignment: true,
      assignmentDeadline: isoAt(weekStart, 5, 20),
      contents: [
        {
          id: "demo-c5",
          title: "Oral presentation — useful phrases",
          description: "Expressions utiles et conseils pour réussir ta présentation orale de 3 minutes.",
          category: "Méthodologie",
          files: [{ name: "Useful phrases for oral presentation.txt" }],
        },
      ],
    },
  ];
}

function buildDemoLocker(weekStart: string): LockerAssignment[] {
  return [
    {
      id: "demo-locker-1",
      subject: "Français",
      description: "Rédiger la suite du chapitre 7 de Germinal : 30 lignes, en respectant le point de vue interne.",
      dueDate: isoAt(weekStart, 4, 18),
      canUpload: true,
      attachments: [{ name: "Sujet - Redaction Germinal.pdf" }],
    },
    {
      id: "demo-locker-2",
      subject: "Mathématiques",
      description: "DM n°6 : exercices 1 à 4 sur la dérivation. Rédige les démonstrations complètes.",
      dueDate: isoAt(weekStart, 5, 8),
      canUpload: true,
      uploadedName: "DM6_derivation.pdf",
      attachments: [],
    },
    {
      id: "demo-locker-3",
      subject: "Anglais LVA",
      description: "Déposer le support de ton oral (3 minutes) : plan et exemples d'expressions.",
      dueDate: isoAt(weekStart, 6, 9),
      canUpload: true,
      attachments: [{ name: "Grille evaluation oral.pdf" }],
    },
  ];
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

function formatRange(from: string, to: string): string {
  const start = new Date(from);
  const end = new Date(to);
  const day = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(start);
  const time = (date: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
  return `${day} · ${time(start)} – ${time(end)}`;
}

function formatDue(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function weekLabel(weekStart: string): string {
  const start = parseISO(weekStart);
  const end = addDays(start, 6);
  const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
  return `Semaine du ${fmt.format(start)} au ${fmt.format(end)}`;
}

function nextWeek(weekStart: string, delta: number): string {
  return weekKey(addDays(parseISO(weekStart), delta * 7));
}

function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let index = 2;
  while (used.has(`${base} (${index})${ext}`)) index += 1;
  const result = `${base} (${index})${ext}`;
  used.add(result);
  return result;
}

/* -------------------------------------------------------------------------- */
/*                                   Vue                                      */
/* -------------------------------------------------------------------------- */

type TabId = "resources" | "locker";

export function RessourcesView() {
  const data = useAppStore((state) => state.data);
  const isDemo = Boolean(data?.demo);
  const isPronote = data?.provider === "pronote";
  const [tab, setTab] = useState<TabId>("resources");
  const [weekStart, setWeekStart] = useState(() => data?.weekStart ?? weekKey());

  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const [locker, setLocker] = useState<LockerAssignment[]>([]);
  const [lockerLoading, setLockerLoading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<Record<string, File | null>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const [convertSource, setConvertSource] = useState<ConvertSource | null>(null);

  /* Ressources ------------------------------------------------------------- */
  useEffect(() => {
    if (isDemo) {
      setResources(buildDemoResources(weekStart));
      setLoading(false);
      setError(null);
      return;
    }
    if (!isPronote) {
      setResources([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getJson<{ resources: ResourceItem[] }>(`/api/school/resources?weekStart=${encodeURIComponent(weekStart)}`)
      .then((response) => {
        if (!cancelled) setResources(response.resources);
      })
      .catch((caught) => {
        if (cancelled) return;
        if (caught instanceof ClientApiError && caught.status === 401) {
          useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
          return;
        }
        setError(caught instanceof Error ? caught.message : "Impossible de charger les ressources.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isPronote, weekStart]);

  /* Casier numérique ------------------------------------------------------- */
  const loadLocker = useCallback(async () => {
    if (isDemo) {
      setLocker(buildDemoLocker(weekStart));
      setLockerLoading(false);
      return;
    }
    if (!isPronote) {
      setLocker([]);
      setLockerLoading(false);
      return;
    }
    setLockerLoading(true);
    try {
      const response = await getJson<{ assignments: LockerAssignment[] }>(
        `/api/school/locker?weekStart=${encodeURIComponent(weekStart)}`,
      );
      setLocker(response.assignments);
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.status === 401) {
        useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
        return;
      }
      toast.error("Casier numérique indisponible", {
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setLockerLoading(false);
    }
  }, [isDemo, isPronote, weekStart]);

  useEffect(() => {
    if (tab === "locker") void loadLocker();
  }, [tab, loadLocker]);

  /* Actions ---------------------------------------------------------------- */
  function demoText(resource: ResourceItem, title: string): string {
    return buildDemoText(resource.subject, title);
  }

  function handleDownloadFile(resource: ResourceItem, contentTitle: string, file: ResourceFile) {
    if (isDemo) {
      const base = safeFileName(file.name).replace(/\.[^.]+$/, "");
      const text = demoText(resource, contentTitle);
      downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${base}.txt`);
      toast.success("Fichier de démonstration téléchargé", { description: `${base}.txt` });
      return;
    }
    if (!file.url) {
      toast.error("Fichier indisponible", { description: "PRONOTE n'a pas fourni de lien pour ce document." });
      return;
    }
    const link = document.createElement("a");
    link.href = file.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function handleConvertFile(resource: ResourceItem, contentTitle: string, file: ResourceFile) {
    if (isDemo) {
      setConvertSource({ name: file.name, text: demoText(resource, contentTitle) });
      return;
    }
    if (!file.url) {
      toast.error("Fichier indisponible", { description: "Impossible de récupérer ce document pour le convertir." });
      return;
    }
    setConvertSource({ name: file.name, url: file.url });
  }

  async function handleZipAll() {
    if (zipping) return;
    setZipping(true);
    try {
      const entries: Record<string, Uint8Array> = {};
      const used = new Set<string>();
      for (const resource of resources) {
        for (const content of resource.contents) {
          for (const file of content.files) {
            if (isDemo) {
              const name = uniqueName(`${safeFileName(file.name).replace(/\.[^.]+$/, "")}.txt`, used);
              entries[name] = strToU8(demoText(resource, content.title));
            } else if (file.url) {
              try {
                const response = await fetch(file.url, { credentials: "include" });
                if (response.ok) {
                  const name = uniqueName(safeFileName(file.name), used);
                  entries[name] = new Uint8Array(await response.arrayBuffer());
                }
              } catch {
                // Fichier inaccessible : on continue avec les autres.
              }
            }
          }
        }
      }
      const names = Object.keys(entries);
      if (names.length === 0) {
        toast.error("Aucun fichier à zipper", { description: "Aucun document n'a pu être récupéré pour cette semaine." });
        return;
      }
      const zipped = zipSync(entries);
      downloadBlob(new Blob([zipped as unknown as BlobPart], { type: "application/zip" }), `ressources-${weekStart}.zip`);
      toast.success("Archive ZIP prête", { description: `${names.length} fichier${names.length > 1 ? "s" : ""} téléchargé${names.length > 1 ? "s" : ""}` });
    } catch (caught) {
      toast.error("ZIP impossible", { description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setZipping(false);
    }
  }

  async function handleLockerUpload(assignment: LockerAssignment) {
    const file = pendingFiles[assignment.id];
    if (!file) {
      toast.error("Choisis un fichier", { description: "Sélectionne le document à déposer dans ton casier." });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Fichier trop lourd", { description: "La limite est de 15 Mo par fichier." });
      return;
    }
    setUploadingId(assignment.id);
    if (isDemo) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setLocker((current) =>
        current.map((item) => (item.id === assignment.id ? { ...item, uploadedName: file.name } : item)),
      );
      setPendingFiles((current) => ({ ...current, [assignment.id]: null }));
      toast.success("Fichier déposé dans le casier (démo)", { description: file.name });
      setUploadingId(null);
      return;
    }
    try {
      const form = new FormData();
      form.append("assignmentId", assignment.id);
      form.append("file", file, file.name);
      const response = await fetch("/api/school/locker", { method: "POST", body: form, credentials: "same-origin" });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        if (response.status === 401) {
          useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
          return;
        }
        throw new Error(payload?.error?.message ?? "PRONOTE a refusé le dépôt du fichier.");
      }
      toast.success("Fichier déposé dans PRONOTE", { description: file.name });
      setPendingFiles((current) => ({ ...current, [assignment.id]: null }));
      await loadLocker();
    } catch (caught) {
      toast.error("Dépôt impossible", { description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setUploadingId(null);
    }
  }

  const fileCount = resources.reduce(
    (total, resource) => total + resource.contents.reduce((sum, content) => sum + content.files.length, 0),
    0,
  );

  return (
    <div>
      <PageHeader
        eyebrow="Ressources & casier"
        title="Documents des professeurs"
        description={
          <>
            Télécharge les ressources de la semaine, récupère-les toutes en ZIP, convertis-les dans plus de{" "}
            {formatCount()} formats, ou dépose un devoir dans ton casier numérique.
            {isDemo ? " · données de démonstration" : ""}
          </>
        }
        actions={
          <>
            {tab === "resources" && (
              <Button variant="secondary" size="sm" loading={zipping} disabled={loading || resources.length === 0} onClick={() => void handleZipAll()}>
                <Folder aria-hidden className="size-4" />
                Tout télécharger en ZIP
              </Button>
            )}
          </>
        }
      />

      {/* Onglets */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="segmented-3d inline-flex w-fit items-center gap-1 rounded-full p-1.5" role="tablist" aria-label="Section ressources">
          {(
            [
              { id: "resources", label: "Ressources des profs", count: resources.length },
              { id: "locker", label: "Casier numérique", count: locker.length },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "segmented-tab relative inline-flex h-9 items-center gap-2 rounded-full px-4 text-[0.84rem] font-semibold",
                  active ? "seg-tab-3d-active" : "pill-3d",
                )}
              >
                <span className="relative z-10">{item.label}</span>
                {item.count > 0 && (
                  <span className={cn("relative z-10 rounded-full px-1.5 py-0.5 text-[0.66rem] leading-none tabular-nums", active ? "bg-black/10" : "bg-surface-2 text-muted")}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekStart((current) => nextWeek(current, -1))}
            aria-label="Semaine précédente"
            className="grid size-9 place-items-center rounded-full border border-border bg-surface text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
          </button>
          <span className="min-w-[190px] px-2 text-center text-[0.82rem] font-medium">{weekLabel(weekStart)}</span>
          <button
            type="button"
            onClick={() => setWeekStart((current) => nextWeek(current, 1))}
            aria-label="Semaine suivante"
            className="grid size-9 place-items-center rounded-full border border-border bg-surface text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <ArrowRight aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(data?.weekStart ?? weekKey())}
            className="ml-1 h-9 rounded-full border border-border bg-surface px-3 text-[0.76rem] font-medium text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            Cette semaine
          </button>
        </div>
      </div>

      {tab === "resources" ? (
        loading ? (
          <div className="grid min-h-[320px] place-items-center">
            <LogoLoader label="On récupère les documents de la semaine…" />
          </div>
        ) : error ? (
          <div className="rounded-[1.75rem] border border-rose-500/20 bg-surface p-6 text-center shadow-soft">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>
          </div>
        ) : !isDemo && !isPronote ? (
          <EmptyState
            icon={Folder}
            title="Ressources disponibles avec PRONOTE"
            description="Les documents déposés par tes professeurs et le casier numérique sont récupérés depuis PRONOTE."
          />
        ) : resources.length === 0 ? (
          <EmptyState
            icon={Folder}
            title="Aucune ressource cette semaine"
            description="Tes professeurs n'ont pas déposé de document pour cette semaine. Essaie la semaine précédente ou suivante."
          />
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-muted">
              <span>
                <span className="font-semibold text-foreground">{resources.length}</span> ressource{resources.length > 1 ? "s" : ""}
              </span>
              <span>
                <span className="font-semibold text-foreground">{fileCount}</span> fichier{fileCount > 1 ? "s" : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Info aria-hidden className="size-3.5 text-primary" />
                {formatCount()} formats de conversion disponibles par fichier
              </span>
            </div>

            <ul className="flex flex-col gap-4">
              {resources.map((resource) => {
                const meta = getSubjectMeta(resource.subject);
                const isFuture = new Date(resource.from).getTime() > Date.now();
                return (
                  <li key={resource.id}>
                    <section className="overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-soft">
                      <header className="flex flex-wrap items-center gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
                        <span
                          className="grid size-11 shrink-0 place-items-center rounded-2xl text-xl"
                          style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
                          aria-hidden
                        >
                          {meta.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.98rem] leading-tight font-semibold tracking-tight">{meta.name}</p>
                          <p className="mt-0.5 text-[0.78rem] text-muted">
                            <span className="capitalize">{formatRange(resource.from, resource.to)}</span>
                            {resource.teacher ? ` · ${resource.teacher}` : ""}
                          </p>
                        </div>
                        {isFuture && (
                          <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[0.68rem] font-medium text-muted">
                            À venir
                          </span>
                        )}
                        {resource.haveAssignment && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[0.7rem] font-semibold text-amber-700 dark:text-amber-300">
                            <CheckCircle aria-hidden className="size-3.5" />
                            {resource.assignmentDeadline ? `À rendre · ${formatDue(resource.assignmentDeadline)}` : "Devoir associé"}
                          </span>
                        )}
                      </header>

                      <div className="flex flex-col divide-y divide-border/60">
                        {resource.contents.length === 0 ? (
                          <p className="px-5 py-5 text-[0.84rem] text-muted sm:px-6">
                            Aucun contenu détaillé pour cette ressource.
                          </p>
                        ) : (
                          resource.contents.map((content) => (
                            <div key={content.id} className="px-5 py-4 sm:px-6">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[0.66rem] font-semibold tracking-wide text-primary-ink uppercase">
                                  {content.category}
                                </span>
                                <h3 className="text-[0.92rem] font-semibold tracking-tight">{content.title}</h3>
                              </div>
                              {content.description && (
                                <p className="mt-1.5 line-clamp-2 text-[0.84rem]/relaxed text-muted">{content.description}</p>
                              )}
                              {content.files.length > 0 && (
                                <ul className="mt-3 flex flex-col gap-2">
                                  {content.files.map((file) => (
                                    <li
                                      key={`${content.id}-${file.name}`}
                                      className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/70 bg-background/40 px-3.5 py-2.5"
                                    >
                                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                                        <Folder aria-hidden className="size-4" />
                                      </span>
                                      <span className="min-w-0 flex-1 truncate text-[0.84rem] font-medium">{file.name}</span>
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleConvertFile(resource, content.title, file)}
                                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[0.74rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                                        >
                                          <Upload aria-hidden className="size-3.5" />
                                          Convertir
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDownloadFile(resource, content.title, file)}
                                          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3 text-[0.74rem] font-semibold text-on-primary shadow-soft transition-transform hover:scale-[1.03]"
                                        >
                                          <Download aria-hidden className="size-3.5" />
                                          Télécharger
                                        </button>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </section>
                  </li>
                );
              })}
            </ul>
          </>
        )
      ) : lockerLoading ? (
        <div className="grid min-h-[320px] place-items-center">
          <LogoLoader label="On ouvre ton casier numérique…" />
        </div>
      ) : !isDemo && !isPronote ? (
        <EmptyState
          icon={Lock}
          title="Casier numérique disponible avec PRONOTE"
          description="Dépose tes devoirs en ligne dans le casier numérique PRONOTE directement depuis PapillonWeb."
        />
      ) : locker.length === 0 ? (
        <EmptyState
          icon={Folder}
          title="Aucun devoir à rendre cette semaine"
          description="Les devoirs à déposer dans le casier numérique apparaîtront ici."
        />
      ) : (
        <>
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-border bg-surface/80 px-4 py-3.5 text-[0.84rem]/relaxed text-muted shadow-soft">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Lock aria-hidden className="size-4.5" />
            </span>
            <p>
              <span className="font-semibold text-foreground">Casier numérique :</span> choisis un fichier (15 Mo max) puis
              dépose-le : il sera envoyé directement dans ton espace PRONOTE, comme si tu le rendais depuis le site
              officiel.{isDemo ? " En mode démo, le dépôt est simulé localement." : ""}
            </p>
          </div>

          <ul className="flex flex-col gap-3.5">
            {locker.map((assignment) => {
              const meta = getSubjectMeta(assignment.subject);
              const pending = pendingFiles[assignment.id] ?? null;
              const uploading = uploadingId === assignment.id;
              const overdue = new Date(assignment.dueDate).getTime() < Date.now() && !assignment.uploadedName;
              return (
                <li key={assignment.id}>
                  <section className="rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-6">
                    <div className="flex flex-wrap items-start gap-3">
                      <span
                        className="grid size-11 shrink-0 place-items-center rounded-2xl text-xl"
                        style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
                        aria-hidden
                      >
                        {meta.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[0.94rem] font-semibold tracking-tight">{meta.name}</p>
                          {assignment.uploadedName ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-[0.68rem] font-semibold text-primary-ink">
                              <Check aria-hidden className="size-3" />
                              Rendu
                            </span>
                          ) : (
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[0.68rem] font-semibold",
                                overdue
                                  ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                              )}
                            >
                              {overdue ? "En retard" : "À rendre"}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[0.86rem]/relaxed text-muted">{assignment.description}</p>
                        <p className="mt-1.5 text-[0.74rem] font-medium text-muted">
                          À rendre avant le <span className="capitalize">{formatDue(assignment.dueDate)}</span>
                        </p>
                        {assignment.uploadedName && (
                          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.74rem] font-medium">
                            <CheckCircle aria-hidden className="size-3.5 text-primary" />
                            {assignment.uploadedName}
                          </p>
                        )}
                      </div>
                    </div>

                    {assignment.attachments.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {assignment.attachments.map((attachment) => (
                          <button
                            key={attachment.name}
                            type="button"
                            disabled={!isDemo && !attachment.url}
                            onClick={() => {
                              if (isDemo) {
                                const base = safeFileName(attachment.name).replace(/\.[^.]+$/, "");
                                downloadBlob(new Blob([buildDemoText(assignment.subject, attachment.name)], { type: "text/plain;charset=utf-8" }), `${base}.txt`);
                                toast.success("Sujet de démonstration téléchargé");
                                return;
                              }
                              if (attachment.url) window.open(attachment.url, "_blank", "noopener,noreferrer");
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/40 px-3 text-[0.76rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50"
                          >
                            <Download aria-hidden className="size-3.5" />
                            {attachment.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {assignment.canUpload ? (
                      <div className="mt-4 flex flex-col gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center">
                        <label
                          htmlFor={`locker-file-${assignment.id}`}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-2xl border border-dashed border-border bg-background/40 px-3.5 py-2.5 text-[0.82rem] text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
                        >
                          <Upload aria-hidden className="size-4 shrink-0 text-primary" />
                          <span className="truncate">
                            {pending ? (
                              <span className="font-medium text-foreground">{pending.name}</span>
                            ) : (
                              "Choisir un fichier à déposer (15 Mo max)"
                            )}
                          </span>
                          <input
                            id={`locker-file-${assignment.id}`}
                            type="file"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.target.files?.[0] ?? null;
                              setPendingFiles((current) => ({ ...current, [assignment.id]: file }));
                              event.target.value = "";
                            }}
                            disabled={uploading}
                          />
                        </label>
                        <Button
                          size="sm"
                          loading={uploading}
                          disabled={!pending}
                          onClick={() => void handleLockerUpload(assignment)}
                          className="shrink-0"
                        >
                          <Upload aria-hidden className="size-4" />
                          {isDemo ? "Déposer (démo)" : assignment.uploadedName ? "Remplacer le fichier" : "Déposer dans PRONOTE"}
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-4 border-t border-border/70 pt-3.5 text-[0.78rem] text-muted">
                        Ce devoir ne peut pas être rendu en ligne.
                      </p>
                    )}
                  </section>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConvertDialog open={Boolean(convertSource)} onOpenChange={(open) => { if (!open) setConvertSource(null); }} source={convertSource} />
    </div>
  );
}
