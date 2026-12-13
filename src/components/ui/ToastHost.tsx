"use client";

import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { useToasts } from "@/store/toast";

const ICONS = { info: Info, success: CheckCircle2, error: AlertCircle } as const;

/** Qisqa xabarlar (toast). Tugmalar panelidan yuqorida chiqadi. */
export function ToastHost() {
  const items = useToasts((s) => s.items);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-[calc(96px+var(--safe-b))] z-[60] flex flex-col items-center gap-2 px-4"
    >
      {items.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            className={cn(
              "toast pointer-events-auto flex max-w-[420px] items-start gap-2.5 rounded-2xl px-4 py-3 text-[14px] font-semibold leading-5 shadow-card",
              t.kind === "error" ? "bg-bad text-white dark:text-[#2a0a06]" : "bg-ink text-bg",
            )}
          >
            <Icon className="mt-0.5 size-[18px] flex-none" aria-hidden />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}
