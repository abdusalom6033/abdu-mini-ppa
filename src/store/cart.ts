// Savat. Telefonda saqlanadi, shuning uchun ilova yopilib ochilsa ham yo'qolmaydi.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { cafe } from "@/data/config";
import { lineKey } from "@/lib/pricing";
import { safeStorage } from "@/lib/storage";
import type { CartLineInput } from "@/lib/types";

export interface CartLine extends CartLineInput {
  key: string;
}

export type CartResult = "ok" | "limit";

interface CartState {
  lines: CartLine[];
  /** Qator qo'shadi yoki bir xil qatorning sonini oshiradi */
  add: (input: Omit<CartLineInput, "qty">, qty?: number) => CartResult;
  setQty: (key: string, qty: number) => CartResult;
  remove: (key: string) => void;
  clear: () => void;
  /** Buyurtmani takrorlash: savatni berilgan qatorlar bilan almashtiradi */
  replaceAll: (inputs: CartLineInput[]) => void;
  /** Menyuda endi yo'q yoki yaroqsiz qatorlarni olib tashlaydi, nechta o'chganini qaytaradi */
  prune: (isValid: (line: CartLine) => boolean) => number;
}

const { maxLines, maxQtyPerLine, maxTotalQty } = cafe.limits;
const totalQty = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],

      add: (input, qty = 1) => {
        const key = lineKey(input);
        const lines = get().lines;
        const existing = lines.find((l) => l.key === key);
        if (!existing && lines.length >= maxLines) return "limit";
        const nextQty = Math.min((existing?.qty ?? 0) + qty, maxQtyPerLine);
        const delta = nextQty - (existing?.qty ?? 0);
        if (delta <= 0 || totalQty(lines) + delta > maxTotalQty) return "limit";
        set({
          lines: existing
            ? lines.map((l) => (l.key === key ? { ...l, qty: nextQty } : l))
            : [...lines, { ...input, key, qty: nextQty }],
        });
        return "ok";
      },

      setQty: (key, qty) => {
        const lines = get().lines;
        const line = lines.find((l) => l.key === key);
        if (!line) return "ok";
        if (qty <= 0) {
          set({ lines: lines.filter((l) => l.key !== key) });
          return "ok";
        }
        const next = Math.min(qty, maxQtyPerLine);
        if (next > line.qty && totalQty(lines) + (next - line.qty) > maxTotalQty) return "limit";
        if (next === line.qty) return qty > maxQtyPerLine ? "limit" : "ok";
        set({ lines: lines.map((l) => (l.key === key ? { ...l, qty: next } : l)) });
        return "ok";
      },

      remove: (key) => set({ lines: get().lines.filter((l) => l.key !== key) }),

      clear: () => set({ lines: [] }),

      replaceAll: (inputs) => {
        const lines: CartLine[] = [];
        for (const input of inputs) {
          const key = lineKey(input);
          const dup = lines.find((l) => l.key === key);
          if (dup) dup.qty = Math.min(dup.qty + input.qty, maxQtyPerLine);
          else if (lines.length < maxLines) lines.push({ ...input, key, qty: Math.min(input.qty, maxQtyPerLine) });
        }
        set({ lines });
      },

      prune: (isValid) => {
        const before = get().lines;
        const after = before.filter(isValid);
        if (after.length !== before.length) set({ lines: after });
        return before.length - after.length;
      },
    }),
    {
      name: "abdu-cart-v1",
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ lines: s.lines }),
    },
  ),
);
