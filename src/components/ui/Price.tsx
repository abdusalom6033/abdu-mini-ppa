import { cn } from "@/lib/cn";
import { groupDigits } from "@/lib/money";

interface PriceProps {
  value: number;
  /** "dan" (variantlar bor, eng arzoni ko'rsatilgan) */
  from?: boolean;
  className?: string;
  unit?: boolean;
}

export function Price({ value, from, className, unit = true }: PriceProps) {
  return (
    <span className={cn("whitespace-nowrap font-extrabold tabular-nums", className)}>
      {from ? <span className="mr-1 text-[0.72em] font-semibold text-mute">dan</span> : null}
      {groupDigits(value)}
      {unit ? <span className="ml-1 text-[0.72em] font-semibold text-mute">so&apos;m</span> : null}
    </span>
  );
}
