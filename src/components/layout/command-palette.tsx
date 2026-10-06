"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, CornerDownLeft, FolderKanban, Languages, LayoutDashboard, ListChecks, Moon, Plus, Search, Settings, User, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMe, useMembers, useProjects, useTasks } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

type Item = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; color?: string; run: () => void };

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPaletteOpen);
  const toggleTheme = useUI((s) => s.toggleTheme);
  const openNewTask = useUI((s) => s.openNewTask);
  const locale = useUI((s) => s.locale);
  const setLocale = useUI((s) => s.setLocale);
  const router = useRouter();
  const { data: projects = [] } = useProjects();
  const { data: tasks = [] } = useTasks();
  const { data: members = [] } = useMembers();
  const { isAdmin } = useMe();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const close = () => { setOpen(false); setQuery(""); setActive(0); };
  const go = (href: string) => () => { router.push(href); close(); };

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (s: string) => !q || s.toLowerCase().includes(q);
    const pages: Item[] = [
      { id: "nav-overview", group: t("palette.goTo"), label: t("nav.overview"), icon: LayoutDashboard, run: go("/") },
      { id: "nav-projects", group: t("palette.goTo"), label: t("nav.projects"), icon: FolderKanban, run: go("/projects") },
      { id: "nav-tasks", group: t("palette.goTo"), label: t("nav.tasks"), icon: ListChecks, run: go("/tasks") },
      { id: "nav-calendar", group: t("palette.goTo"), label: t("nav.calendar"), icon: CalendarDays, run: go("/calendar") },
      { id: "nav-team", group: t("palette.goTo"), label: t("nav.team"), icon: Users, run: go("/team") },
      { id: "nav-settings", group: t("palette.goTo"), label: t("nav.settings"), icon: Settings, run: go("/settings") },
    ];
    const actions: Item[] = [
      { id: "act-task", group: t("palette.actions"), label: t("palette.createTask"), hint: "N", icon: Plus, run: () => { close(); openNewTask(null); } },
      ...(isAdmin ? [{ id: "act-project", group: t("palette.actions"), label: t("palette.createProject"), icon: Plus, run: go("/projects?new=1") }] : []),
      { id: "act-theme", group: t("palette.actions"), label: t("palette.toggleTheme"), icon: Moon, run: () => { toggleTheme(); close(); } },
      { id: "act-lang", group: t("palette.actions"), label: t("palette.switchLanguage"), icon: Languages, run: () => { close(); setLocale(locale === "ar" ? "en" : "ar"); } },
    ];
    return [
      ...actions.filter((i) => match(i.label)),
      ...pages.filter((i) => match(i.label)),
      ...projects.filter((p) => match(p.name)).slice(0, 5).map<Item>((p) => ({ id: p.id, group: t("palette.projects"), label: p.name, icon: FolderKanban, color: p.color, run: go(`/projects/${p.id}`) })),
      ...(q ? tasks.filter((task) => match(task.title)).slice(0, 6).map<Item>((task) => ({ id: task.id, group: t("palette.tasks"), label: task.title, hint: projects.find((p) => p.id === task.projectId)?.name, icon: ListChecks, run: go(`/projects/${task.projectId}?task=${task.id}`) })) : []),
      ...(q ? members.filter((m) => match(m.name)).slice(0, 4).map<Item>((m) => ({ id: m.id, group: t("palette.people"), label: m.name, hint: m.role, icon: User, run: go(`/team?member=${m.id}`) })) : []),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, projects, tasks, members, isAdmin]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); items[active]?.run(); }
    else if (e.key === "Escape") close();
  };

  let lastGroup = "";
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <div className="pointer-events-none absolute inset-0 flex justify-center px-4 pt-[12vh]">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("common.search")}
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -8 }}
              transition={{ duration: 0.15 }}
              className="pointer-events-auto h-fit w-full max-w-xl overflow-hidden rounded-2xl border bg-surface shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b px-4">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={t("palette.placeholder")}
                  aria-label={t("common.search")}
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="palette-list"
                  aria-activedescendant={items[active] ? `palette-${items[active].id}` : undefined}
                  className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <kbd className="rounded border px-1.5 font-mono text-[11px] text-muted-foreground">Esc</kbd>
              </div>
              <ul id="palette-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
                {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">{t("palette.noResults", { q: query })}</li>}
                {items.map((item, i) => {
                  const header = item.group !== lastGroup ? item.group : null;
                  lastGroup = item.group;
                  return (
                    <li key={`${item.group}-${item.id}`}>
                      {header && <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{header}</p>}
                      <button
                        id={`palette-${item.id}`}
                        role="option"
                        aria-selected={i === active}
                        data-index={i}
                        onMouseMove={() => setActive(i)}
                        onClick={item.run}
                        className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm", i === active && "bg-secondary")}
                      >
                        {item.color ? <span className="h-3 w-3 rounded-[3px]" style={{ background: item.color }} /> : <item.icon className="h-4 w-4 text-muted-foreground" />}
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.hint && <span className="text-xs text-muted-foreground">{item.hint}</span>}
                        {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground rtl:-scale-x-100" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
