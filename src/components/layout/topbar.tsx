"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, LogOut, Menu, Moon, Plus, Search, Settings, Sun } from "lucide-react";
import { useMarkNotificationsRead, useMe, useMembers, useNotifications, useProjects, useSignOut, useTasks } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { Avatar } from "@/components/ui/avatar";
import { AccessBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, daysUntil, dueLabel } from "@/lib/utils";
import { t, timeAgo } from "@/lib/i18n";
import { LanguageSwitch } from "@/components/layout/language-switch";

function Notifications() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"updates" | "due">("updates");
  const ref = useRef<HTMLDivElement>(null);
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const { data: inbox } = useNotifications();
  const markRead = useMarkNotificationsRead();
  const { me, isAdmin } = useMe();
  const unread = inbox?.unread ?? 0;

  // Admins watch the whole team's deadlines; employees their own.
  const alerts = tasks
    .filter((x) => x.dueDate && x.status !== "done" && daysUntil(x.dueDate) <= 1 && (isAdmin || x.assigneeId === me?.id))
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));

  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const tabClass = (on: boolean) => cn("flex-1 border-b-2 px-3 py-2.5 text-sm font-medium", on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground");

  return (
    <div ref={ref} className="relative">
      <Button variant="ghost" size="icon" className="relative" onClick={() => setOpen((o) => !o)} aria-label={t("topbar.notifications", { n: unread })} aria-expanded={open}>
        <Bell className="!h-[18px] !w-[18px]" />
        {unread > 0 ? (
          <span className="absolute -end-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular">{unread > 9 ? "9+" : unread}</span>
        ) : (
          alerts.length > 0 && <span className="absolute end-2 top-2 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-surface" />
        )}
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute end-0 top-11 z-40 w-[22rem] max-w-[calc(100vw-2rem)] origin-top-right rtl:origin-top-left rounded-xl border bg-surface shadow-xl"
          >
            <div className="flex border-b" role="tablist">
              <button role="tab" aria-selected={tab === "updates"} onClick={() => setTab("updates")} className={tabClass(tab === "updates")}>
                {t("notif.updates")} {unread > 0 && <span className="ms-1 rounded-full bg-destructive px-1.5 text-[10px] font-bold text-white tabular">{unread}</span>}
              </button>
              <button role="tab" aria-selected={tab === "due"} onClick={() => setTab("due")} className={tabClass(tab === "due")}>
                {t("notif.due")} {alerts.length > 0 && <span className="ms-1 text-xs text-muted-foreground tabular">{alerts.length}</span>}
              </button>
            </div>

            {tab === "updates" ? (
              <>
                {!inbox?.items.length ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("notif.empty")}</p>
                ) : (
                  <ul className="max-h-80 overflow-y-auto py-1">
                    {inbox.items.map((n) => {
                      const actor = members.find((m) => m.id === n.actorId);
                      return (
                        <li key={n.id}>
                          <Link
                            href={n.taskId ? `/projects/${n.projectId}?task=${n.taskId}` : "/"}
                            onClick={() => { setOpen(false); if (!n.read) markRead.mutate([n.id]); }}
                            className={cn("flex gap-3 px-4 py-2.5 hover:bg-secondary", !n.read && "bg-accent/40")}
                          >
                            <Avatar member={actor} size="sm" />
                            <span className="min-w-0 flex-1 text-sm">
                              <span className="text-muted-foreground">{t(`notif.${n.type}`, { actor: actor?.name ?? t("common.someone") })}</span>{" "}
                              <span className="font-medium"><bdi>{n.text}</bdi></span>
                              <span className="block text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                            </span>
                            {!n.read && <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-primary" aria-hidden />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {unread > 0 && (
                  <button onClick={() => markRead.mutate(undefined)} className="block w-full border-t px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-secondary">
                    {t("notif.markAll")}
                  </button>
                )}
              </>
            ) : alerts.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("topbar.nothingDue")}</p>
            ) : (
              <ul className="max-h-80 overflow-y-auto py-1">
                {alerts.map((x) => {
                  const p = projects.find((pr) => pr.id === x.projectId);
                  const late = daysUntil(x.dueDate!) < 0;
                  return (
                    <li key={x.id}>
                      <Link href={`/projects/${x.projectId}?task=${x.id}`} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-2.5 hover:bg-secondary">
                        <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: p?.color }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium"><bdi>{x.title}</bdi></span>
                          <span className={cn("text-xs", late ? "text-destructive" : "text-muted-foreground")}>{dueLabel(x.dueDate!)} · {p?.name}</span>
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

function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { me } = useMe();
  const signOut = useSignOut();

  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative ms-1">
      <button onClick={() => setOpen((o) => !o)} aria-label={t("topbar.account")} aria-expanded={open} className="block rounded-full">
        <Avatar member={me} size="md" />
      </button>
      <AnimatePresence>
        {open && me && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute end-0 top-12 z-40 w-64 origin-top-right rtl:origin-top-left rounded-xl border bg-surface py-1 shadow-xl"
          >
            <div className="border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">{me.name}</p>
                <AccessBadge access={me.access} />
              </div>
              <p className="truncate text-xs text-muted-foreground">{me.email}</p>
            </div>
            <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-secondary">
              <Settings className="h-4 w-4 text-muted-foreground" /> {t("nav.settings")}
            </Link>
            <button onClick={signOut} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm hover:bg-secondary">
              <LogOut className="h-4 w-4 text-muted-foreground rtl:-scale-x-100" /> {t("topbar.signOut")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const theme = useUI((s) => s.theme);
  const toggleTheme = useUI((s) => s.toggleTheme);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const openNewTask = useUI((s) => s.openNewTask);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label={t("nav.openMenu")}><Menu /></Button>

      <button
        onClick={() => setPaletteOpen(true)}
        className="flex h-9 w-full min-w-0 max-w-md items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground hover:border-input"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 truncate text-start">{t("topbar.search")}</span>
        <kbd className="hidden rounded border bg-surface px-1.5 font-mono text-[11px] sm:inline">Ctrl K</kbd>
      </button>

      <div className="ms-auto flex items-center gap-1">
        <Button size="sm" className="hidden h-9 sm:inline-flex" onClick={() => openNewTask(null)}>
          <Plus /> {t("common.newTask")}
        </Button>
        <LanguageSwitch />
        <Notifications />
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={t(theme === "dark" ? "topbar.toLight" : "topbar.toDark")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
              {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </motion.span>
          </AnimatePresence>
        </Button>
        <ProfileMenu />
      </div>
    </header>
  );
}
