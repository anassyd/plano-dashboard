import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from "date-fns";
import type { Task } from "@/lib/types";
import { dateLocale, isRTL, t, tn } from "@/lib/i18n";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export const todayKey = () => format(new Date(), "yyyy-MM-dd");

/** Arabic puts the day before the month, uses full names and the Arabic comma: "الأربعاء، 16 ديسمبر". */
const AR_PATTERNS: Record<string, string> = {
  "EEE, MMM d": "EEEE، d MMMM",
  "EEEE, MMMM d": "EEEE، d MMMM",
  "MMM d": "d MMMM",
  "MMM d, yyyy": "d MMMM yyyy",
  "MMMM d, yyyy": "d MMMM yyyy",
};

/** Formats a date in the current language (month and day names, and word order). Patterns are written in English order. */
export const fmt = (date: Date | string, pattern: string) =>
  format(typeof date === "string" ? parseISO(date) : date, (isRTL() && AR_PATTERNS[pattern]) || pattern, { locale: dateLocale() });

/** "3 hours ago" in the current language. */
export const timeAgo = (iso: string) => formatDistanceToNowStrict(parseISO(iso), { addSuffix: true, locale: dateLocale() });

/** "340 KB", "2.4 MB" — sizes of attached files. */
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Days from today until the date (negative = overdue). */
export const daysUntil = (date: string) => differenceInCalendarDays(parseISO(date), new Date());

export const isOverdue = (t: Pick<Task, "dueDate" | "status">) => !!t.dueDate && t.status !== "done" && daysUntil(t.dueDate) < 0;

export function dueLabel(date: string) {
  const n = daysUntil(date);
  if (n === 0) return t("date.today");
  if (n === 1) return t("date.tomorrow");
  if (n === -1) return t("date.yesterday");
  if (n < 0) return tn("n.daysLate", -n);
  if (n < 7) return tn("n.inDays", n);
  return fmt(date, "MMM d");
}

export const progressOf = (tasks: Pick<Task, "status">[]) =>
  tasks.length ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0;

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
