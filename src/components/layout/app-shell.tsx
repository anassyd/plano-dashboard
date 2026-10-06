"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { CommandPalette } from "@/components/layout/command-palette";
import { NewTaskDialog } from "@/components/tasks/new-task-dialog";
import { SignIn } from "@/components/auth/sign-in";
import { keys, useMe } from "@/lib/queries";
import { api, UNAUTHORIZED_EVENT } from "@/lib/api";
import { useUI } from "@/store/ui";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const openNewTask = useUI((s) => s.openNewTask);
  const { me, isLoading } = useMe();
  const qc = useQueryClient();

  useEffect(() => setMobileOpen(false), [pathname]);

  // Remember the chosen language on the server, so emails arrive in it.
  const locale = useUI((s) => s.locale);
  useEffect(() => {
    if (me && me.locale !== locale) api.updateMember(me.id, { locale }).then(() => qc.invalidateQueries({ queryKey: keys.me })).catch(() => {});
  }, [me, locale, qc]);

  // The session ended (expired, password changed elsewhere, member removed): ask the server who we are again.
  useEffect(() => {
    const onUnauthorized = () => qc.invalidateQueries({ queryKey: keys.me });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc]);

  // Global shortcuts: Ctrl/⌘+K opens search, "N" creates a task (when not typing).
  useEffect(() => {
    if (!me) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input, textarea, select, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (!typing && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openNewTask(pathname.startsWith("/projects/") ? pathname.split("/")[2] : null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [me, setPaletteOpen, openNewTask, pathname]);

  // Pages that work without signing in.
  if (pathname.startsWith("/reset-password")) return <>{children}</>;
  if (isLoading) return <div className="h-screen" />;
  if (!me) return <SignIn />;

  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
      <CommandPalette />
      <NewTaskDialog />
    </div>
  );
}
