import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AccentId, ThemeMode } from "@/lib/types";

interface UiState {
  theme: ThemeMode;
  accent: AccentId;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "system",
      accent: "violet",
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
    }),
    {
      name: "papillon-ui-v1",
      version: 1,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<UiState>;
        if (version < 1 && (!state.accent || state.accent === "green")) state.accent = "violet";
        return state as UiState;
      },
    },
  ),
);
