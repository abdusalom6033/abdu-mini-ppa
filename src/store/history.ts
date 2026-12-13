// Mijozning o'z telefonidagi buyurtmalar tarixi (serverda saqlanmaydi).
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "@/lib/storage";
import type { CartLineInput, OrderMode, PayMethod } from "@/lib/types";

export interface SavedOrderLine {
  input: CartLineInput;
  name: string;
  details: string[];
  qty: number;
  total: number;
}

export interface SavedOrder {
  no: string;
  at: number;
  mode: OrderMode;
  payment: PayMethod;
  paid: boolean;
  total: number;
  /** "Imkon qadar tez" yoki "Ertaga, 14:00" */
  when: string;
  lines: SavedOrderLine[];
}

const MAX_SAVED = 20;

interface HistoryState {
  orders: SavedOrder[];
  add: (order: SavedOrder) => void;
}

export const useHistory = create<HistoryState>()(
  persist(
    (set) => ({
      orders: [],
      add: (order) => set((s) => ({ orders: [order, ...s.orders.filter((o) => o.no !== order.no)].slice(0, MAX_SAVED) })),
    }),
    { name: "abdu-orders-v1", version: 1, storage: createJSONStorage(() => safeStorage) },
  ),
);
