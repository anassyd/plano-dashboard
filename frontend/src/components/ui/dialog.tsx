"use client";

import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isRTL, t } from "@/lib/i18n";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  side?: "center" | "right";
};

/** Modal (center) or slide-over sheet (right). Closes on Escape and backdrop click. */
export function Dialog({ open, onClose, title, description, children, className, side = "center" }: Props) {
  const id = useId();
  // The sheet sits at the end edge (right in English, left in Arabic) and slides in from there.
  const offscreen = isRTL() ? "-100%" : "100%";
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <div className={cn("pointer-events-none absolute inset-0 flex", side === "center" ? "justify-center px-4 pt-[8vh]" : "justify-end")}>
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-title`}
              className={cn(
                "pointer-events-auto flex flex-col bg-surface shadow-2xl",
                side === "center" ? "h-fit max-h-[84vh] w-full max-w-lg rounded-2xl border" : "h-full w-full max-w-xl border-s",
                className
              )}
              initial={side === "center" ? { opacity: 0, y: 16, scale: 0.98 } : { x: offscreen }}
              animate={side === "center" ? { opacity: 1, y: 0, scale: 1 } : { x: 0 }}
              exit={side === "center" ? { opacity: 0, y: 16, scale: 0.98 } : { x: offscreen }}
              transition={side === "center" ? { duration: 0.18 } : { type: "spring", stiffness: 340, damping: 36 }}
            >
              <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
                <div>
                  <h2 id={`${id}-title`} className="text-lg font-semibold">{title}</h2>
                  {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
                </div>
                <button onClick={onClose} aria-label={t("common.close")} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
