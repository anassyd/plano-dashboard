import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "ar";

/** First visit: follow the browser's language. Layout's head script uses the same rule. */
const browserLang = (): Lang =>
  typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ar") ? "ar" : "en";

type UI = {
  theme: "light" | "dark";
  lang: Lang;
  sidebarCollapsed: boolean;
  paletteOpen: boolean;
  newTaskFor: string | null | undefined; // undefined = closed, null = no preset project
  toggleTheme: () => void;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  toggleSidebar: () => void;
  setPaletteOpen: (v: boolean) => void;
  openNewTask: (projectId?: string | null) => void;
  closeNewTask: () => void;
};

export const useUI = create<UI>()(
  persist(
    (set) => ({
      theme: "light",
      lang: browserLang(),
      sidebarCollapsed: false,
      paletteOpen: false,
      newTaskFor: undefined,
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      setLang: (lang) => set({ lang }),
      toggleLang: () => set((s) => ({ lang: s.lang === "ar" ? "en" : "ar" })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
      openNewTask: (projectId = null) => set({ newTaskFor: projectId }),
      closeNewTask: () => set({ newTaskFor: undefined }),
    }),
    { name: "plano-ui", partialize: (s) => ({ theme: s.theme, lang: s.lang, sidebarCollapsed: s.sidebarCollapsed }) }
  )
);
