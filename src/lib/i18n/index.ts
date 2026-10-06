import { format, formatDistanceToNowStrict, parseISO } from "date-fns";
import { ar as arDates, enUS } from "date-fns/locale";
import { useUI, type Locale } from "@/store/ui";
import { en, type Messages } from "./en";
import { ar } from "./ar";

export type { Locale };
export type Key = keyof Messages;
type Vars = Record<string, string | number>;

const dictionaries: Record<Locale, Messages> = { en, ar };
const dateLocales = { en: enUS, ar: arDates };

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية" },
];

export const getLocale = (): Locale => useUI.getState().locale;
export const isRTL = (locale: Locale = getLocale()) => locale === "ar";

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text);

/**
 * Translates a key for the current language. Works outside React too (API errors, toasts).
 * The app remounts when the language changes (see Providers), so components don't need to subscribe.
 */
export function t(key: Key, vars?: Vars) {
  return fill(dictionaries[getLocale()][key] ?? en[key] ?? key, vars);
}

/** Like t(), but for text that may be a key or plain text (e.g. validation messages). */
export function tr(text: string | undefined) {
  if (!text) return text;
  return text in en ? t(text as Key, undefined) : text;
}

/**
 * Plural-aware translation. Looks up `${base}_${category}` using the language's plural rules
 * (Arabic has zero / one / two / few / many / other), falling back to `${base}_other`.
 * {n} is filled with the count.
 */
export function tn(base: string, n: number, vars?: Vars) {
  const dict = dictionaries[getLocale()] as Record<string, string>;
  const cat = new Intl.PluralRules(getLocale()).select(n);
  const text = dict[`${base}_${cat}`] ?? dict[`${base}_other`] ?? (en as Record<string, string>)[`${base}_other`] ?? base;
  return fill(text, { n, ...vars });
}

type DateStyle = "short" | "medium" | "long" | "weekdayShort" | "weekday" | "monthYear" | "dayNumber" | "weekdayName" | "weekdayLong";

/** Formats a date with a named, per-language pattern (word order differs between English and Arabic). */
export function fmt(date: Date | string, style: DateStyle) {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, t(`date.${style}`), { locale: dateLocales[getLocale()] });
}

export const timeAgo = (iso: string) => formatDistanceToNowStrict(parseISO(iso), { addSuffix: true, locale: dateLocales[getLocale()] });

/** Re-renders when the language changes; returns the current language. */
export const useLocale = () => useUI((s) => s.locale);
