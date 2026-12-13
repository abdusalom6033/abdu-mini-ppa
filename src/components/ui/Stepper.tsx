import { Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/tg";

interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  /** true bo'lsa, 1 dan "-" bosilganda o'chirish belgisi (axlat qutisi) ko'rinadi */
  removable?: boolean;
  min?: number;
  max?: number;
  size?: "md" | "sm";
  /** Rasm ustida turganda: oq fon va soya bilan */
  onSurface?: boolean;
  label: string;
  className?: string;
}

/** Soni o'zgartirgich: [-] 2 [+] */
export function Stepper({ value, onChange, removable, min = 1, max = 99, size = "md", onSurface, label, className }: StepperProps) {
  const small = size === "sm";
  const atMin = value <= min && !removable;
  const btn = cn(
    "grid place-items-center rounded-full text-ink transition-transform active:scale-90 disabled:opacity-35",
    small ? "size-8" : "size-10",
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center rounded-full p-0.5", onSurface ? "bg-surface shadow-card" : "bg-fill", small ? "h-9" : "h-11", className)}
    >
      <button
        type="button"
        aria-label={removable && value <= 1 ? `${label}: o'chirish` : `${label}: kamaytirish`}
        disabled={atMin}
        className={cn(btn, removable && value <= 1 && "text-bad")}
        onClick={() => {
          haptic.tap();
          onChange(value - 1);
        }}
      >
        {removable && value <= 1 ? <Trash2 className="size-[18px]" aria-hidden /> : <Minus className="size-[18px]" aria-hidden />}
      </button>
      <span className={cn("text-center font-extrabold tabular-nums", small ? "min-w-6 text-[15px]" : "min-w-8 text-[16px]")} aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label={`${label}: ko'paytirish`}
        disabled={value >= max}
        className={cn(btn, "bg-accent text-accent-ink")}
        onClick={() => {
          haptic.tap();
          onChange(value + 1);
        }}
      >
        <Plus className="size-[18px]" aria-hidden />
      </button>
    </div>
  );
}
