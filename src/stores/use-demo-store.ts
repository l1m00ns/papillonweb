import { create } from "zustand";
import { persist } from "zustand/middleware";

interface DemoState {
  enabled: boolean;
  homeworkOverrides: Record<string, boolean>;
  readNews: string[];
  startDemo: () => void;
  exitDemo: () => void;
  setHomeworkDone: (id: string, done: boolean) => void;
  markRead: (id: string) => void;
}

/** Mode démo : tout est simulé côté navigateur, persistance locale des cases cochées. */
export const useDemoStore = create<DemoState>()(
  persist(
    (set) => ({
      enabled: false,
      homeworkOverrides: {},
      readNews: [],
      startDemo: () =>
        set({
          enabled: true,
          homeworkOverrides: {},
          readNews: [],
        }),
      exitDemo: () => set({ enabled: false }),
      setHomeworkDone: (id, done) =>
        set((state) => ({ homeworkOverrides: { ...state.homeworkOverrides, [id]: done } })),
      markRead: (id) =>
        set((state) => (state.readNews.includes(id) ? state : { readNews: [...state.readNews, id] })),
    }),
    { name: "papillon-demo-v1" },
  ),
);
