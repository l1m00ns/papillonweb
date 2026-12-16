"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import type { Metadata } from "next";
import {
  AlertTriangle,
  Archive,
  CheckCircle,
  Clock,
  Eye,
  InfoBox,
} from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { LogoLoader } from "@/components/ui/logo-loader";
import { getJson, ClientApiError } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { VieScolaireData, VieScolaireItem } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

type VieKind = VieScolaireItem["kind"];

const KIND_META: Record<
  VieKind,
  { label: string; icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>; tint: string; dot: string }
> = {
  absence: { label: "Absence", icon: AlertTriangle, tint: "bg-rose-500/12 text-rose-600 dark:text-rose-300", dot: "bg-rose-500" },
  delay: { label: "Retard", icon: Clock, tint: "bg-amber-500/12 text-amber-700 dark:text-amber-300", dot: "bg-amber-500" },
  observation: { label: "Observation", icon: InfoBox, tint: "bg-blue-500/12 text-blue-600 dark:text-blue-300", dot: "bg-blue-500" },
  punishment: { label: "Punition", icon: Archive, tint: "bg-violet-500/12 text-violet-600 dark:text-violet-300", dot: "bg-violet-500" },
  precaution: { label: "Précaution", icon: Eye, tint: "bg-slate-500/12 text-slate-600 dark:text-slate-300", dot: "bg-slate-500" },
};

const FILTERS: Array<{ id: VieKind | "all"; label: string }> = [
  { id: "all", label: "Tout" },
  { id: "absence", label: "Absences" },
  { id: "delay", label: "Retards" },
  { id: "observation", label: "Observations" },
  { id: "punishment", label: "Punitions" },
  { id: "precaution", label: "Précautions" },
];

function buildDemoVieScolaire(): VieScolaireData {
  const today = new Date();
  const day = (offset: number, hours = 8, minutes = 0) => {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    date.setHours(hours, minutes, 0, 0);
    return date.toISOString();
  };
  const items: VieScolaireItem[] = [
    {
      id: "demo-absence-1",
      kind: "absence",
      title: "Maladie",
      detail: "Justifiée · 4 h manquées",
      date: day(3),
      endDate: day(3, 12),
      justified: true,
    },
    {
      id: "demo-delay-1",
      kind: "delay",
      title: "Transports en retard",
      detail: "Justifié · 12 min",
      date: day(2, 8, 12),
      justified: true,
      durationMinutes: 12,
    },
    {
      id: "demo-observation-1",
      kind: "observation",
      title: "Très bonne participation",
      detail: "Élève sérieuse et impliquée en cours · Mathématiques",
      date: day(5, 10),
      subject: "Mathématiques",
      positive: true,
    },
    {
      id: "demo-delay-2",
      kind: "delay",
      title: "Retard en cours",
      detail: "Non justifié · 5 min",
      date: day(9, 13, 5),
      justified: false,
      durationMinutes: 5,
    },
    {
      id: "demo-observation-2",
      kind: "observation",
      title: "Bavardages",
      detail: "Quelques bavardages en fin d'heure · Histoire-Géographie",
      date: day(12, 15),
      subject: "Histoire-Géographie",
    },
    {
      id: "demo-punishment-1",
      kind: "punishment",
      title: "Travail supplémentaire",
      detail: "Exercices de révision à rendre · 30 min",
      date: day(12, 16),
      by: "M. Bernard",
    },
  ];
  const counts = {
    absences: items.filter((item) => item.kind === "absence").length,
    delays: items.filter((item) => item.kind === "delay").length,
    observations: items.filter((item) => item.kind === "observation").length,
    punishments: items.filter((item) => item.kind === "punishment").length,
    precautions: items.filter((item) => item.kind === "precaution").length,
    unjustified: items.filter((item) => (item.kind === "absence" || item.kind === "delay") && item.justified === false).length,
  };
  return { items, counts, periodName: "Trimestre 2" };
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function VieScolaireView() {
  const data = useAppStore((state) => state.data);
  const isDemo = Boolean(data?.demo);
  const isPronote = data?.provider === "pronote";
  const [vie, setVie] = useState<VieScolaireData | null>(isDemo ? buildDemoVieScolaire() : null);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<VieKind | "all">("all");

  useEffect(() => {
    if (isDemo) {
      setVie(buildDemoVieScolaire());
      setLoading(false);
      return;
    }
    if (!isPronote) {
      setVie({ items: [], counts: { absences: 0, delays: 0, observations: 0, punishments: 0, precautions: 0, unjustified: 0 } });
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getJson<{ data: VieScolaireData }>("/api/school/vie-scolaire")
      .then((response) => {
        if (!cancelled) setVie(response.data);
      })
      .catch((caught) => {
        if (cancelled) return;
        if (caught instanceof ClientApiError && caught.status === 401) {
          useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
          return;
        }
        setError(caught instanceof Error ? caught.message : "Impossible de charger la vie scolaire.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isPronote]);

  const items = vie?.items ?? [];
  const filtered = useMemo(() => (filter === "all" ? items : items.filter((item) => item.kind === filter)), [items, filter]);
  const counts = vie?.counts;

  const stats: Array<{ label: string; value: number; tint: string; icon: ComponentType<{ className?: string }> }> = [
    { label: "Absences", value: counts?.absences ?? 0, tint: "bg-rose-500/12 text-rose-600 dark:text-rose-300", icon: AlertTriangle },
    { label: "Retards", value: counts?.delays ?? 0, tint: "bg-amber-500/12 text-amber-700 dark:text-amber-300", icon: Clock },
    { label: "Observations", value: counts?.observations ?? 0, tint: "bg-blue-500/12 text-blue-600 dark:text-blue-300", icon: InfoBox },
    { label: "Punitions", value: counts?.punishments ?? 0, tint: "bg-violet-500/12 text-violet-600 dark:text-violet-300", icon: Archive },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Vie scolaire"
        title="Carnet de correspondance"
        description={
          <>
            Absences, retards, observations et punitions{vie?.periodName ? ` · ${vie.periodName}` : ""}.
            {isDemo ? " · données de démonstration" : ""}
          </>
        }
      />

      {loading ? (
        <div className="grid min-h-[320px] place-items-center">
          <LogoLoader label="On ouvre ton carnet…" />
        </div>
      ) : error ? (
        <div className="rounded-[1.75rem] border border-rose-500/20 bg-surface p-6 text-center shadow-soft">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>
        </div>
      ) : !isDemo && !isPronote ? (
        <EmptyState
          icon={InfoBox}
          title="Carnet disponible avec PRONOTE"
          description="La vie scolaire (absences, retards, observations, punitions) est récupérée depuis PRONOTE. ÉcoleDirecte et Skolengo ne sont pas encore pris en charge pour cette section."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:gap-3.5">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-soft"
                >
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", stat.tint)}>
                    <Icon aria-hidden className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[1.45rem] leading-none font-semibold tracking-tight tabular-nums">{stat.value}</p>
                    <p className="mt-1 truncate text-[0.76rem] font-medium text-muted">{stat.label}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {(counts?.unjustified ?? 0) > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-[0.84rem]/relaxed text-amber-800 dark:text-amber-200">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                {counts?.unjustified} absence{ (counts?.unjustified ?? 0) > 1 ? "s ou retard" : " ou retard"} sans
                justification. Pense à faire signer un billet ou à justifier depuis PRONOTE.
              </span>
            </div>
          )}

          <div className="no-scrollbar mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              const count =
                item.id === "all"
                  ? items.length
                  : items.filter((entry) => entry.kind === item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={cn(
                    "pill-3d inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.82rem] font-medium",
                    active && "pill-3d-active",
                  )}
                >
                  <span className="relative z-10">{item.label}</span>
                  <span
                    className={cn(
                      "relative z-10 rounded-full px-1.5 py-0.5 text-[0.66rem] leading-none tabular-nums",
                      active ? "bg-black/10" : "bg-surface-2 text-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={CheckCircle}
              title={filter === "all" ? "Ton carnet est tout propre" : "Rien dans cette catégorie"}
              description={
                filter === "all"
                  ? "Aucune absence, aucun retard et aucune observation pour cette période."
                  : "Aucune entrée ne correspond à ce filtre pour le moment."
              }
              className="mt-5"
            />
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {filtered.map((item) => {
                const meta = KIND_META[item.kind];
                const Icon = meta.icon;
                const unjustified = (item.kind === "absence" || item.kind === "delay") && item.justified === false;
                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-soft sm:items-center sm:gap-4"
                  >
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", meta.tint)}>
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[0.68rem] font-semibold tracking-[0.1em] text-muted uppercase">
                          {meta.label}
                        </span>
                        {item.justified === true && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.66rem] font-semibold text-primary-ink">
                            <CheckCircle aria-hidden className="size-3" />
                            Justifié
                          </span>
                        )}
                        {unjustified && (
                          <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[0.66rem] font-semibold text-rose-600 dark:text-rose-300">
                            Non justifié
                          </span>
                        )}
                        {item.positive && (
                          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.66rem] font-semibold text-primary-ink">
                            Positif
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[0.95rem] leading-snug font-semibold tracking-tight">{item.title}</p>
                      {item.detail && <p className="mt-0.5 line-clamp-2 text-[0.82rem]/snug text-muted">{item.detail}</p>}
                    </div>
                    <div className="hidden shrink-0 text-right sm:block">
                      <p className="text-[0.78rem] font-medium first-letter:uppercase">{formatDate(item.date)}</p>
                      <p className="mt-0.5 text-[0.72rem] text-muted tabular-nums">{formatTime(item.date)}</p>
                      {item.by && <p className="mt-0.5 text-[0.7rem] text-muted">Par {item.by}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
