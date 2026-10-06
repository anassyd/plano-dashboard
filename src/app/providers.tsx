"use client";

import { Fragment, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { useUI } from "@/store/ui";
import { t } from "@/lib/i18n";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: (n, e) => n < 2 && !(e as { status?: number }).status } } }));
  const theme = useUI((s) => s.theme);
  const locale = useUI((s) => s.locale);
  const rtl = locale === "ar";
  // Data lives in localStorage, so render the app only in the browser to avoid hydration mismatches.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.title = t("app.title");
  }, [locale, rtl]);

  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        {/* Keyed by language: switching remounts the app so every label re-reads the dictionary. Cached data is kept. */}
        {mounted ? <Fragment key={locale}>{children}</Fragment> : <div className="h-screen" />}
        <Toaster position={rtl ? "bottom-left" : "bottom-right"} dir={rtl ? "rtl" : "ltr"} theme={theme} richColors closeButton />
      </MotionConfig>
    </QueryClientProvider>
  );
}
