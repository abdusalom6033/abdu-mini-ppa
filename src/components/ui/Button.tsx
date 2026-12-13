import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "soft" | "ghost" | "danger";
type Size = "lg" | "md" | "sm";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  full?: boolean;
  loading?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink shadow-float",
  soft: "bg-accent-soft text-accent",
  ghost: "bg-fill text-ink",
  danger: "bg-bad-soft text-bad",
};

const SIZES: Record<Size, string> = {
  lg: "h-[54px] rounded-2xl px-4 text-[16px] min-[400px]:px-5 max-[339px]:text-[14px]",
  md: "h-11 rounded-[14px] px-4 text-[15px]",
  sm: "h-9 rounded-xl px-3 text-[14px]",
};

export function Button({ variant = "primary", size = "lg", full, loading, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-bold transition-[transform,opacity,background-color] duration-150 active:scale-[0.98] disabled:opacity-55 disabled:shadow-none",
        VARIANTS[variant],
        SIZES[size],
        full && "w-full",
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
