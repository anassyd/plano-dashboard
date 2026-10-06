import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Locale = "en" | "ar";

type UI = {
  theme: "light" | "dark";
  locale: Locale;
  sidebarCollapsed: boolean;
  paletteOpen: boolean;
  newTaskFor: string | null | undefined; // undefined = closed, null = no preset project
  toggleTheme: () => void;
  setLocale: (locale: Locale) => void;
  toggleSidebar: () => void;
  setPaletteOpen: (v: boolean) => void;
  openNewTask: (projectId?: string | null) => void;
  closeNewTask: () => void;
};

export const useUI = create<UI>()(
  persist(
    (set) => ({
      theme: "light",
      locale: "en",
      sidebarCollapsed: false,
      paletteOpen: false,
      newTaskFor: undefined,
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      setLocale: (locale) => set({ locale }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
      openNewTask: (projectId = null) => set({ newTaskFor: projectId }),
      closeNewTask: () => set({ newTaskFor: undefined }),
    }),
    { name: "plano-ui", partialize: (s) => ({ theme: s.theme, locale: s.locale, sidebarCollapsed: s.sidebarCollapsed }) }
  )
);
