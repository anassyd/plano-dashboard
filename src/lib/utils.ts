import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import type { Task } from "@/lib/types";
import { fmt, t, tn } from "@/lib/i18n";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export const todayKey = () => format(new Date(), "yyyy-MM-dd");

/** Days from today until the date (negative = overdue). */
export const daysUntil = (date: string) => differenceInCalendarDays(parseISO(date), new Date());

export const isOverdue = (t: Pick<Task, "dueDate" | "status">) => !!t.dueDate && t.status !== "done" && daysUntil(t.dueDate) < 0;

export function dueLabel(date: string) {
  const n = daysUntil(date);
  if (n === 0) return t("due.today");
  if (n === 1) return t("due.tomorrow");
  if (n === -1) return t("due.yesterday");
  if (n < 0) return tn("due.late", -n);
  if (n < 7) return tn("due.in", n);
  return fmt(date, parseISO(date).getFullYear() === new Date().getFullYear() ? "short" : "medium");
}

export const progressOf = (tasks: Pick<Task, "status">[]) =>
  tasks.length ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0;

/** Cells starting with = + - @ (or tab/CR) are run as formulas by Excel; prefix them so they stay text. */
const safeCell = (c: string | number) => {
  const s = String(c);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((c) => `"${safeCell(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  // Firefox only follows links that are in the page, and revoking the URL right away can cancel the download.
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
