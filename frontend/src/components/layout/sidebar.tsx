"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronsLeft, FolderKanban, LayoutDashboard, ListChecks, Settings, Users, X } from "lucide-react";
import { useProjects } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { isRTL, t, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: Key; icon: typeof LayoutDashboard }[] = [
  { href: "/", label: "nav.overview", icon: LayoutDashboard },
  { href: "/projects", label: "nav.projects", icon: FolderKanban },
  { href: "/tasks", label: "nav.tasks", icon: ListChecks },
  { href: "/calendar", label: "nav.calendar", icon: CalendarDays },
  { href: "/team", label: "nav.team", icon: Users },
  { href: "/settings", label: "nav.settings", icon: Settings },
];

function NavContent({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const { data: projects = [] } = useProjects();
  const active = projects.filter((p) => p.status === "active" || p.status === "planning");
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <nav className="space-y-0.5 px-3" aria-label={t("nav.main")}>
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            title={collapsed ? t(label) : undefined}
            className={cn(
              "relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors",
              // No sliding highlight between items: Next resets the page scroll while it would be measured,
              // so after a scrolled page it flew in from far below, across the other items.
              isActive(href) ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Icon className="relative h-[18px] w-[18px] flex-none" />
            {!collapsed && <span className="relative truncate">{t(label)}</span>}
          </Link>
        ))}
      </nav>

      {!collapsed && active.length > 0 && (
        <div className="mt-8 px-3">
          <p className="px-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("nav.projects")}</p>
          <ul className="mt-2 space-y-0.5">
            {active.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className={cn(
                    "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-secondary",
                    pathname === `/projects/${p.id}` ? "bg-secondary font-medium" : "text-muted-foreground"
                  )}
                >
                  <span className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: p.color }} />
                  <span className="truncate">{p.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-5">
      <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">P</span>
      {!collapsed && <span className="text-lg font-bold tracking-tight">Plano</span>}
    </Link>
  );
}

export function Sidebar({ mobileOpen, onCloseMobile }: { mobileOpen: boolean; onCloseMobile: () => void }) {
  const collapsed = useUI((s) => s.sidebarCollapsed);
  const toggle = useUI((s) => s.toggleSidebar);
  // The chevron points toward the edge the sidebar folds into: left in English, right in Arabic.
  const flipChevron = collapsed !== isRTL();
  // The mobile drawer slides in from the start edge.
  const offscreen = isRTL() ? "100%" : "-100%";

  return (
    <>
      {/* initial={false}: appear at the right width on load; only the collapse button animates it. */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 248 }}
        transition={{ type: "spring", stiffness: 380, damping: 38 }}
        className="sticky top-0 hidden h-screen flex-none flex-col border-e bg-surface py-4 lg:flex"
      >
        <Logo collapsed={collapsed} />
        <div className="mt-6 flex-1 overflow-y-auto overflow-x-hidden">
          <NavContent collapsed={collapsed} />
        </div>
        <button
          onClick={toggle}
          className="mx-3 flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
        >
          <ChevronsLeft className={cn("h-[18px] w-[18px] flex-none transition-transform", flipChevron && "rotate-180")} />
          {!collapsed && t("nav.collapseShort")}
        </button>
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCloseMobile} />
            <motion.aside
              className="absolute inset-y-0 start-0 flex w-72 flex-col bg-surface py-4 shadow-xl"
              initial={{ x: offscreen }}
              animate={{ x: 0 }}
              exit={{ x: offscreen }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <div className="flex items-center justify-between pe-3">
                <Logo collapsed={false} />
                <button onClick={onCloseMobile} aria-label={t("nav.closeMenu")} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-secondary"><X className="h-4 w-4" /></button>
              </div>
              <div className="mt-6 flex-1 overflow-y-auto"><NavContent collapsed={false} /></div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
