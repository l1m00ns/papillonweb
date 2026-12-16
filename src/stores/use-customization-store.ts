import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_WIDGETS,
  DEFAULT_WIDGET_SPANS,
  type NavMode,
  type WidgetId,
  type WidgetSpan,
} from "@/lib/customization";

export interface CustomProfile {
  displayName: string;
  username: string;
  bio: string;
  avatarDataUrl?: string;
  avatarEmoji: string;
  banner: number;
  status: string;
}

export interface Memo {
  id: string;
  text: string;
  color: string;
  createdAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  dueAt: string;
  done: boolean;
  notified?: boolean;
}

export interface PersonalEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  color: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject?: string;
  cards: Array<{ front: string; back: string }>;
  createdAt: string;
}

interface CustomizationState {
  onboardingDone: boolean;
  profile: CustomProfile;
  backgroundId: string;
  backgroundImage?: string;
  backgroundOpacity: number;
  sidebarCollapsed: boolean;
  navMode: NavMode;
  layoutMode: "grid" | "list";
  widgets: WidgetId[];
  widgetSpans: Partial<Record<WidgetId, WidgetSpan>>;
  subjectRenames: Record<string, string>;
  favoriteSubjects: string[];
  memos: Memo[];
  reminders: Reminder[];
  events: PersonalEvent[];
  decks: FlashcardDeck[];

  completeOnboarding: (patch?: Partial<CustomProfile>) => void;
  setProfile: (patch: Partial<CustomProfile>) => void;
  setBackgroundId: (id: string) => void;
  setBackgroundImage: (dataUrl?: string) => void;
  setBackgroundOpacity: (value: number) => void;
  setSidebarCollapsed: (value: boolean) => void;
  toggleSidebar: () => void;
  setNavMode: (mode: NavMode) => void;
  setLayoutMode: (mode: "grid" | "list") => void;
  toggleWidget: (id: WidgetId) => void;
  moveWidget: (id: WidgetId, direction: -1 | 1) => void;
  reorderWidgets: (from: WidgetId, to: WidgetId) => void;
  setWidgetSpan: (id: WidgetId, span: WidgetSpan) => void;
  resetWidgets: () => void;
  setSubjectRename: (original: string, custom: string) => void;
  resetSubjectRenames: () => void;
  setFavoriteSubjects: (subjects: string[]) => void;
  addMemo: (text: string, color: string) => void;
  deleteMemo: (id: string) => void;
  addReminder: (title: string, dueAt: string) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  markReminderNotified: (id: string) => void;
  addEvent: (title: string, date: string, time: string | undefined, color: string) => void;
  deleteEvent: (id: string) => void;
  addDeck: (deck: Omit<FlashcardDeck, "id" | "createdAt">) => void;
  deleteDeck: (id: string) => void;
  resetCustomization: () => void;
}

export const DEFAULT_PROFILE: CustomProfile = {
  displayName: "",
  username: "",
  bio: "",
  avatarDataUrl: "/avatars/a1.jpg",
  avatarEmoji: "🦋",
  banner: 0,
  status: "",
};

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useCustomizationStore = create<CustomizationState>()(
  persist(
    (set, get) => ({
      onboardingDone: false,
      profile: DEFAULT_PROFILE,
      backgroundId: "violet",
      backgroundImage: undefined,
      backgroundOpacity: 0.55,
      sidebarCollapsed: false,
      navMode: "sidebar",
      layoutMode: "grid",
      widgets: DEFAULT_WIDGETS,
      widgetSpans: DEFAULT_WIDGET_SPANS,
      subjectRenames: {},
      favoriteSubjects: [],
      memos: [],
      reminders: [],
      events: [],
      decks: [],

      completeOnboarding: (patch) => set({ onboardingDone: true, profile: { ...get().profile, ...patch } }),
      setProfile: (patch) => set({ profile: { ...get().profile, ...patch } }),
      setBackgroundId: (id) => set({ backgroundId: id }),
      setBackgroundImage: (dataUrl) => set({ backgroundImage: dataUrl }),
      setBackgroundOpacity: (value) => set({ backgroundOpacity: Math.max(0.1, Math.min(1, value)) }),
      setSidebarCollapsed: (value) => set({ sidebarCollapsed: value }),
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setNavMode: (mode) => set({ navMode: mode }),
      setLayoutMode: (mode) => set({ layoutMode: mode }),
      toggleWidget: (id) =>
        set((state) => {
          const exists = state.widgets.includes(id);
          if (exists) {
            const next = state.widgets.filter((widget) => widget !== id);
            return { widgets: next.length > 0 ? next : state.widgets };
          }
          return { widgets: [...state.widgets, id] };
        }),
      moveWidget: (id, direction) =>
        set((state) => {
          const index = state.widgets.indexOf(id);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= state.widgets.length) return {};
          const next = [...state.widgets];
          [next[index], next[target]] = [next[target], next[index]];
          return { widgets: next };
        }),
      reorderWidgets: (from, to) =>
        set((state) => {
          if (from === to) return {};
          const fromIndex = state.widgets.indexOf(from);
          const toIndex = state.widgets.indexOf(to);
          if (fromIndex < 0 || toIndex < 0) return {};
          const next = [...state.widgets];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { widgets: next };
        }),
      setWidgetSpan: (id, span) =>
        set((state) => ({ widgetSpans: { ...state.widgetSpans, [id]: span } })),
      resetWidgets: () => set({ widgets: DEFAULT_WIDGETS, widgetSpans: DEFAULT_WIDGET_SPANS, layoutMode: "grid" }),
      setSubjectRename: (original, custom) =>
        set((state) => {
          const next = { ...state.subjectRenames };
          const trimmed = custom.trim();
          if (!trimmed || trimmed === original) delete next[original];
          else next[original] = trimmed;
          return { subjectRenames: next };
        }),
      resetSubjectRenames: () => set({ subjectRenames: {} }),
      setFavoriteSubjects: (subjects) => set({ favoriteSubjects: subjects }),
      addMemo: (text, color) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        set((state) => ({
          memos: [{ id: uid(), text: trimmed, color, createdAt: new Date().toISOString() }, ...state.memos].slice(0, 30),
        }));
      },
      deleteMemo: (id) => set((state) => ({ memos: state.memos.filter((memo) => memo.id !== id) })),
      addReminder: (title, dueAt) => {
        const trimmed = title.trim();
        if (!trimmed || !dueAt) return;
        set((state) => ({
          reminders: [...state.reminders, { id: uid(), title: trimmed, dueAt, done: false }].sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
        }));
      },
      toggleReminder: (id) =>
        set((state) => ({
          reminders: state.reminders.map((reminder) => (reminder.id === id ? { ...reminder, done: !reminder.done } : reminder)),
        })),
      deleteReminder: (id) => set((state) => ({ reminders: state.reminders.filter((reminder) => reminder.id !== id) })),
      markReminderNotified: (id) =>
        set((state) => ({
          reminders: state.reminders.map((reminder) => (reminder.id === id ? { ...reminder, notified: true } : reminder)),
        })),
      addEvent: (title, date, time, color) => {
        const trimmed = title.trim();
        if (!trimmed || !date) return;
        set((state) => ({
          events: [...state.events, { id: uid(), title: trimmed, date, time: time || undefined, color }].sort((a, b) =>
            `${a.date}T${a.time ?? "00:00"}`.localeCompare(`${b.date}T${b.time ?? "00:00"}`),
          ),
        }));
      },
      deleteEvent: (id) => set((state) => ({ events: state.events.filter((event) => event.id !== id) })),
      addDeck: (deck) =>
        set((state) => ({
          decks: [{ ...deck, id: uid(), createdAt: new Date().toISOString() }, ...state.decks].slice(0, 40),
        })),
      deleteDeck: (id) => set((state) => ({ decks: state.decks.filter((deck) => deck.id !== id) })),
      resetCustomization: () =>
        set({
          profile: DEFAULT_PROFILE,
          backgroundId: "violet",
          backgroundImage: undefined,
          backgroundOpacity: 0.55,
          layoutMode: "grid",
          widgets: DEFAULT_WIDGETS,
          widgetSpans: DEFAULT_WIDGET_SPANS,
          subjectRenames: {},
          favoriteSubjects: [],
          memos: [],
          reminders: [],
          events: [],
        }),
    }),
    {
      name: "papillon-custom-v1",
      version: 3,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<CustomizationState>;
        const validBackgrounds = ["violet", "aurora", "sunset", "ocean", "forest", "rose", "mesh"];
        if (!state.backgroundId || !validBackgrounds.includes(state.backgroundId)) state.backgroundId = "violet";
        if (state.profile) {
          state.profile = { ...DEFAULT_PROFILE, ...state.profile };
          if (!state.profile.avatarDataUrl) state.profile.avatarDataUrl = "/avatars/a1.jpg";
        }
        return state as CustomizationState;
      },
    },
  ),
);
