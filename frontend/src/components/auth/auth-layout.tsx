"use client";

import { LanguageToggle } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";

/** The frame of the signed-out pages: logo, language switch and a card. */
export function AuthLayout({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-10">
      <LanguageToggle className="absolute end-4 top-4" />
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">P</span>
          <span className="text-xl font-bold tracking-tight">Plano</span>
        </div>
        <Card className="p-6">{children}</Card>
        {footer}
      </div>
    </div>
  );
}
