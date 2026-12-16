"use client";

import { Fragment, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { useUI } from "@/store/ui";
import { UNAUTHORIZED_EVENT } from "@/lib/api";
import { setSignedIn } from "@/lib/queries";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } } }));
  const theme = useUI((s) => s.theme);
  const lang = useUI((s) => s.lang);
  // The UI settings live in localStorage, so render the app only in the browser to avoid hydration mismatches.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // The session ended (expired, signed out in another tab, removed from the team): show the login page.
  useEffect(() => {
    const onUnauthorized = () => setSignedIn(client, null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [client]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        {/* Keyed by language: switching remounts the app, so every t() call and date re-renders. */}
        {mounted ? <Fragment key={lang}>{children}</Fragment> : <div className="h-screen" />}
        <Toaster position={lang === "ar" ? "bottom-left" : "bottom-right"} dir={lang === "ar" ? "rtl" : "ltr"} theme={theme} richColors closeButton />
      </MotionConfig>
    </QueryClientProvider>
  );
}
