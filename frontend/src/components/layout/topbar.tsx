"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Languages, LogOut, Menu, Moon, Plus, Search, Sun } from "lucide-react";
import { useLogout, useMe, useProjects, useTasks } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { t } from "@/lib/i18n";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn, daysUntil, dueLabel } from "@/lib/utils";

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();

  const alerts = tasks
    .filter((t) => t.dueDate && t.status !== "done" && daysUntil(t.dueDate) <= 1)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));

  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <Button variant="ghost" size="icon" className="relative" onClick={() => setOpen((o) => !o)} aria-label={t("top.notifications", { n: alerts.length })} aria-expanded={open}>
        <Bell className="!h-[18px] !w-[18px]" />
        {alerts.length > 0 && <span className="absolute end-2 top-2 h-2 w-2 rounded-full bg-destructive ring-2 ring-surface" />}
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute end-0 top-11 z-40 w-80 origin-top-right rounded-xl border bg-surface shadow-xl rtl:origin-top-left"
          >
            <p className="border-b px-4 py-3 text-sm font-semibold">{t("top.dueSoon")}</p>
            {alerts.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("top.nothingDue")}</p>
            ) : (
              <ul className="max-h-80 overflow-y-auto py-1">
                {alerts.map((task) => {
                  const p = projects.find((x) => x.id === task.projectId);
                  const late = daysUntil(task.dueDate!) < 0;
                  return (
                    <li key={task.id}>
                      <Link href={`/projects/${task.projectId}?task=${task.id}`} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-2.5 hover:bg-secondary">
                        <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: p?.color }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{task.title}</span>
                          <span className={cn("text-xs", late ? "text-destructive" : "text-muted-foreground")}>{dueLabel(task.dueDate!)} · {p?.name}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Switches between English and Arabic. Also used on the login page. */
export function LanguageToggle({ className }: { className?: string }) {
  const toggleLang = useUI((s) => s.toggleLang);
  return (
    <Button variant="ghost" size="sm" className={cn("h-9 gap-1.5 px-2.5", className)} onClick={toggleLang} aria-label={t("lang.switchLabel")} title={t("lang.switchLabel")}>
      <Languages className="h-[18px] w-[18px]" />
      <span>{t("lang.switch")}</span>
    </Button>
  );
}

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const theme = useUI((s) => s.theme);
  const toggleTheme = useUI((s) => s.toggleTheme);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const openNewTask = useUI((s) => s.openNewTask);
  const { data: me } = useMe();
  const logout = useLogout();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label={t("nav.openMenu")}><Menu /></Button>

      <button
        onClick={() => setPaletteOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground hover:border-input"
      >
        <Search className="h-4 w-4 flex-none" />
        <span className="flex-1 truncate text-start">{t("top.search")}</span>
        <kbd className="hidden rounded border bg-surface px-1.5 font-mono text-[11px] sm:inline" dir="ltr">Ctrl K</kbd>
      </button>

      <div className="ms-auto flex items-center gap-1">
        <Button size="sm" className="hidden h-9 sm:inline-flex" onClick={() => openNewTask(null)}>
          <Plus /> {t("top.newTask")}
        </Button>
        <LanguageToggle className="hidden md:inline-flex" />
        <Notifications />
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={theme === "dark" ? t("top.light") : t("top.dark")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
              {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </motion.span>
          </AnimatePresence>
        </Button>
        <Link href="/settings" className="ms-1" aria-label={t("top.profile")} title={me ? `${me.name} · ${me.email}` : undefined}><Avatar member={me} size="md" /></Link>
        <Button variant="ghost" size="icon" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label={t("top.signOut")} title={t("top.signOut")}>
          <LogOut className="h-[18px] w-[18px] rtl:rotate-180" />
        </Button>
      </div>
    </header>
  );
}
