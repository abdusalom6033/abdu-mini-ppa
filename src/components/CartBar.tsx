"use client";

import { ShoppingBag } from "lucide-react";
import { useCartPricing } from "@/hooks/useCartPricing";
import { formatSom } from "@/lib/money";
import { haptic } from "@/lib/tg";
import { useUi } from "@/store/ui";

/** Menyu ustida suzib turadigan "Savat" tugmasi */
export function CartBar() {
  const { count, subtotal } = useCartPricing();
  const push = useUi((s) => s.push);
  if (count === 0) return null;
  return (
    <div className="kb-hide pointer-events-none absolute inset-x-0 bottom-0 z-30 px-4 pb-[calc(14px+var(--safe-b))]">
      <button
        type="button"
        onClick={() => {
          haptic.tap();
          push("cart");
        }}
        className="press rise-in pointer-events-auto flex h-[60px] w-full items-center gap-3 rounded-[22px] bg-accent px-4 text-accent-ink shadow-float"
      >
        <span className="relative grid size-9 place-items-center rounded-full bg-accent-ink/15">
          <ShoppingBag className="size-[19px]" aria-hidden />
        </span>
        <span className="flex-1 text-left text-[16px] font-extrabold">
          Savat <span className="font-semibold opacity-80">· {count} ta</span>
        </span>
        <span key={subtotal} className="bump text-[16px] font-extrabold tabular-nums">
          {formatSom(subtotal)}
        </span>
      </button>
    </div>
  );
}
