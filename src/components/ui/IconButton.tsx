import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/tg";

interface IconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  /** Kichik raqamli belgi (masalan, savatdagi soni) */
  badge?: number;
}

/** Yumaloq belgi tugma (44px: bosish uchun qulay hajm) */
export function IconButton({ label, onClick, children, className, badge }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        haptic.tap();
        onClick();
      }}
      className={cn(
        "relative grid size-11 flex-none place-items-center rounded-full bg-surface text-ink shadow-card transition-transform active:scale-90",
        className,
      )}
    >
      {children}
      {badge ? (
        <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-extrabold leading-[18px] text-accent-ink">
          {badge}
        </span>
      ) : null}
    </button>
  );
}
