// Savatdagi qatorlar menyuga qarab narxlanadi. Menyuda yo'q bo'lib qolgan taom "yaroqsiz" bo'ladi.
import { useMemo } from "react";
import { cafe } from "@/data/config";
import { menuIndex } from "@/data/menu-index";
import { resolveLine, type ResolvedLine } from "@/lib/pricing";
import type { MenuItem } from "@/lib/types";
import { useCart, type CartLine } from "@/store/cart";

export interface CartRow {
  line: CartLine;
  item: MenuItem | undefined;
  resolved: ResolvedLine | null;
}

export interface CartPricing {
  rows: CartRow[];
  valid: ResolvedLine[];
  subtotal: number;
  /** Jami dona */
  count: number;
  /** Oldindan buyurtma talab qiladigan eng uzun vaqt (daqiqa) */
  leadMinutes: number;
  hasInvalid: boolean;
}

export function priceRows(lines: CartLine[]): CartPricing {
  const rows: CartRow[] = lines.map((line) => {
    const r = resolveLine(menuIndex, line, cafe.limits.maxQtyPerLine);
    return { line, item: menuIndex.items.get(line.itemId), resolved: r.ok ? r.line : null };
  });
  const valid = rows.flatMap((r) => (r.resolved ? [r.resolved] : []));
  return {
    rows,
    valid,
    subtotal: valid.reduce((n, l) => n + l.total, 0),
    count: valid.reduce((n, l) => n + l.qty, 0),
    leadMinutes: valid.reduce((n, l) => Math.max(n, l.leadMinutes), 0),
    hasInvalid: valid.length !== rows.length,
  };
}

export function useCartPricing(): CartPricing {
  const lines = useCart((s) => s.lines);
  return useMemo(() => priceRows(lines), [lines]);
}
