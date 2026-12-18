"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { CommandPalette } from "@/components/layout/command-palette";
import { NewTaskDialog } from "@/components/tasks/new-task-dialog";
import { useUI } from "@/store/ui";
import { useMe } from "@/lib/queries";

const PUBLIC_PATHS = ["/login", "/reset-password"];

/** Sends signed-out visitors to /login; the login page renders without the sidebar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: me, isPending } = useMe();
  const signedOut = !isPending && !me;
  const isPublic = PUBLIC_PATHS.includes(pathname);

  useEffect(() => {
    if (signedOut && !isPublic) router.replace("/login");
  }, [signedOut, isPublic, router]);

  if (isPublic) return <>{children}</>;
  if (!me) return <div className="h-screen" />;
  return <SignedInShell>{children}</SignedInShell>;
}

function SignedInShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const openNewTask = useUI((s) => s.openNewTask);

  useEffect(() => setMobileOpen(false), [pathname]);

  // Global shortcuts: Ctrl/⌘+K opens search, "N" creates a task (when not typing).
  useEffect(() => {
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
  }, [setPaletteOpen, openNewTask, pathname]);

  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        {/* Enter animation only. An exit animation (AnimatePresence) kept the old <main> on screen, but Next had
            already put the new page in it, so every page mounted twice and a task panel opened twice. */}
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </motion.main>
      </div>
      <CommandPalette />
      <NewTaskDialog />
    </div>
  );
}
