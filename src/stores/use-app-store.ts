import { create } from "zustand";
import type { Course, Homework, NewsItem, SchoolData, WeekData } from "@/lib/types";
import { buildDemoData, getDemoWeek } from "@/lib/demo-data";
import { weekKey } from "@/lib/utils";
import { useDemoStore } from "@/stores/use-demo-store";

export type AppStatus = "idle" | "loading" | "ready" | "error" | "unauthenticated";

export class ApiRequestError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.status = status;
  }
}

async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      credentials: "same-origin",
      cache: "no-store",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiRequestError("Connexion impossible. Vérifie ton réseau puis réessaie.", "network_error", 0);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // réponse non JSON
  }

  if (!response.ok) {
    const payload = body as { error?: { code?: string; message?: string } } | null;
    throw new ApiRequestError(
      payload?.error?.message ?? "Une erreur est survenue. Réessaie dans un instant.",
      payload?.error?.code ?? "unknown_error",
      response.status,
    );
  }
  return body as T;
}

/* -------------------------------------------------------------------------- */
/*                                 Mode démo                                  */
/* -------------------------------------------------------------------------- */

function applyDemoHomework(homework: Homework[]): Homework[] {
  const overrides = useDemoStore.getState().homeworkOverrides;
  return homework.map((item) => (item.id in overrides ? { ...item, done: overrides[item.id] } : item));
}

function applyDemoNews(news: NewsItem[]): NewsItem[] {
  const read = new Set(useDemoStore.getState().readNews);
  return news.map((item) => (read.has(item.id) ? { ...item, read: true } : item));
}

function prepareDemoData(): SchoolData {
  const raw = buildDemoData();
  return {
    ...raw,
    homework: applyDemoHomework(raw.homework),
    news: applyDemoNews(raw.news),
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Store                                    */
/* -------------------------------------------------------------------------- */

interface AppState {
  status: AppStatus;
  data: SchoolData | null;
  error: string | null;
  errorCode: string | null;
  activePeriodId: string | null;
  weekStart: string | null;
  weekTimetable: Course[];
  weekHomework: Homework[];
  weekLoading: boolean;
  weekError: string | null;
  initialized: boolean;
  sessionExpired: boolean;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  loadWeek: (weekStart: string) => Promise<void>;
  setPeriod: (periodId: string) => void;
  toggleHomework: (id: string, done: boolean) => Promise<void>;
  markNewsRead: (id: string) => void;
  logout: () => Promise<void>;
  reset: () => void;
}

const initialState = {
  status: "idle" as AppStatus,
  data: null,
  error: null,
  errorCode: null,
  activePeriodId: null,
  weekStart: null,
  weekTimetable: [],
  weekHomework: [],
  weekLoading: false,
  weekError: null,
  initialized: false,
  sessionExpired: false,
};

export const useAppStore = create<AppState>((set, get) => ({
  ...initialState,

  init: async () => {
    if (get().status === "loading" || get().status === "ready") return;
    set({ status: "loading", error: null, errorCode: null });

    // 1. Démo locale : aucune requête réseau nécessaire.
    if (useDemoStore.getState().enabled) {
      const data = prepareDemoData();
      set({
        status: "ready",
        data,
        error: null,
        errorCode: null,
        activePeriodId: data.currentPeriodId ?? data.periods[0]?.id ?? null,
        weekStart: data.weekStart,
        weekTimetable: data.timetable,
        weekHomework: data.homework,
        weekLoading: false,
        weekError: null,
        initialized: true,
      });
      return;
    }

    // 2. Session réelle : cookie chiffré côté serveur.
    try {
      const session = await apiFetch<{ authenticated: boolean }>("/api/auth/session");
      if (!session.authenticated) {
        set({ ...initialState, status: "unauthenticated", initialized: true });
        return;
      }
      const { data } = await apiFetch<{ data: SchoolData }>("/api/school/bootstrap");
      set({
        status: "ready",
        data,
        error: null,
        errorCode: null,
        activePeriodId: data.currentPeriodId ?? data.periods[0]?.id ?? null,
        weekStart: data.weekStart,
        weekTimetable: data.timetable,
        weekHomework: data.homework,
        weekLoading: false,
        weekError: null,
        initialized: true,
      });
    } catch (error) {
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "no_session")) {
        set({ ...initialState, status: "unauthenticated", initialized: true, sessionExpired: true });
        return;
      }
      set({
        status: "error",
        data: null,
        error: error instanceof Error ? error.message : "Impossible de charger tes données.",
        errorCode: error instanceof ApiRequestError ? error.code : "unknown_error",
        initialized: true,
      });
    }
  },

  refresh: async () => {
    if (get().status === "loading") return;
    if (useDemoStore.getState().enabled) {
      const data = prepareDemoData();
      set({
        status: "ready",
        data,
        activePeriodId: get().activePeriodId ?? data.currentPeriodId ?? data.periods[0]?.id ?? null,
        weekStart: data.weekStart,
        weekTimetable: data.timetable,
        weekHomework: data.homework,
        weekLoading: false,
        weekError: null,
        error: null,
        errorCode: null,
        initialized: true,
      });
      return;
    }
    set({ status: "loading", error: null, errorCode: null });
    try {
      const { data } = await apiFetch<{ data: SchoolData }>("/api/school/bootstrap");
      set({
        status: "ready",
        data,
        error: null,
        errorCode: null,
        activePeriodId: data.currentPeriodId ?? data.periods[0]?.id ?? null,
        weekStart: data.weekStart,
        weekTimetable: data.timetable,
        weekHomework: data.homework,
        weekLoading: false,
        weekError: null,
        initialized: true,
      });
    } catch (error) {
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "no_session")) {
        set({ ...initialState, status: "unauthenticated", initialized: true });
        return;
      }
      set({
        status: "error",
        error: error instanceof Error ? error.message : "Impossible de charger tes données.",
        errorCode: error instanceof ApiRequestError ? error.code : "unknown_error",
        initialized: true,
      });
    }
  },

  loadWeek: async (requestedWeekStart) => {
    const target = weekKey(requestedWeekStart);
    if (get().weekLoading && get().weekStart === target) return;
    set({ weekStart: target, weekLoading: true, weekError: null });

    if (useDemoStore.getState().enabled) {
      const week: WeekData = getDemoWeek(target);
      if (get().weekStart !== target) return;
      set({
        weekTimetable: week.timetable,
        weekHomework: applyDemoHomework(week.homework),
        weekLoading: false,
        weekError: null,
      });
      return;
    }

    try {
      const { week } = await apiFetch<{ week: WeekData }>(`/api/school/week?weekStart=${encodeURIComponent(target)}`);
      if (get().weekStart !== target) return;
      set({
        weekTimetable: week.timetable,
        weekHomework: week.homework,
        weekLoading: false,
        weekError: null,
      });
    } catch (error) {
      if (get().weekStart !== target) return;
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "session_expired")) {
        set({ ...initialState, status: "unauthenticated", initialized: true, sessionExpired: true });
        return;
      }
      set({
        weekLoading: false,
        weekError: error instanceof Error ? error.message : "Impossible de charger cette semaine.",
      });
    }
  },

  setPeriod: (periodId) => {
    const data = get().data;
    if (!data || !data.periods.some((period) => period.id === periodId)) return;
    set({ activePeriodId: periodId });
  },

  toggleHomework: async (id, done) => {
    const current = get();
    const data = current.data;
    if (!data) return;
    const wasDone = !done;

    const patchList = (list: Homework[], value: boolean) =>
      list.map((item) => (item.id === id ? { ...item, done: value } : item));

    // Mise à jour optimiste.
    set({
      data: { ...data, homework: patchList(data.homework, done) },
      weekHomework: patchList(current.weekHomework, done),
    });

    if (useDemoStore.getState().enabled) {
      useDemoStore.getState().setHomeworkDone(id, done);
      return;
    }

    try {
      await apiFetch<{ status: string }>("/api/school/homework", {
        method: "POST",
        body: JSON.stringify({
          id,
          done,
          weekStart: current.weekStart ?? data.weekStart ?? weekKey(),
        }),
      });
    } catch (error) {
      // Annulation de l'optimisme en cas d'échec.
      const latest = get();
      set({
        data: latest.data ? { ...latest.data, homework: patchList(latest.data.homework, wasDone) } : latest.data,
        weekHomework: patchList(latest.weekHomework, wasDone),
      });
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "session_expired")) {
        set({ ...initialState, status: "unauthenticated", initialized: true, sessionExpired: true });
      }
      throw error;
    }
  },

  markNewsRead: (id) => {
    const current = get();
    if (!current.data) return;
    const target = current.data.news.find((item) => item.id === id);
    if (!target || target.read) return;
    set({
      data: {
        ...current.data,
        news: current.data.news.map((item) => (item.id === id ? { ...item, read: true } : item)),
      },
    });
    if (useDemoStore.getState().enabled) useDemoStore.getState().markRead(id);
  },

  logout: async () => {
    const demo = useDemoStore.getState().enabled;
    if (demo) {
      useDemoStore.getState().exitDemo();
    } else {
      try {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      } catch {
        // On nettoie quand même l'état local.
      }
    }
    set({ ...initialState, status: "unauthenticated", initialized: true });
  },

  reset: () => set({ ...initialState }),
}));
