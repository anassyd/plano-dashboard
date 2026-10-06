"use client";

import { Languages } from "lucide-react";
import { useUI } from "@/store/ui";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Toggles between English and Arabic. Shows the language you'd switch to, written in that language. */
export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useUI((s) => s.locale);
  const setLocale = useUI((s) => s.setLocale);
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("h-9 gap-1.5 px-2.5", className)}
      onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
      aria-label={t("topbar.switchLanguageLabel")}
      title={t("topbar.switchLanguageLabel")}
    >
      <Languages />
      <span lang={locale === "ar" ? "en" : "ar"}>{t("topbar.switchLanguage")}</span>
    </Button>
  );
}
