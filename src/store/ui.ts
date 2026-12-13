// Ekranlar (view) va pastdan chiqadigan oynalar (sheet) holati.
// Telegram'ning "Orqaga" tugmasi shu qatlamlarga bog'langan.
import { create } from "zustand";
import type { SavedOrder } from "./history";

export type View = "menu" | "cart" | "checkout" | "success" | "orders";

export type Sheet =
  | { type: "product"; itemId: string }
  | { type: "info" }
  | { type: "map" }
  | { type: "slots" };

export interface StackEntry {
  id: View;
  /** Yopilish animatsiyasi ketmoqda */
  leaving: boolean;
}

export const EXIT_MS = 220;

/** Buyurtma yuborilgach ko'rsatiladigan ekran uchun ma'lumot */
export interface SuccessInfo {
  order: SavedOrder;
  /** Bot mijozga xabar yubora oladimi */
  dmAllowed: boolean;
}

interface UiState {
  stack: StackEntry[];
  sheet: Sheet | null;
  sheetClosing: boolean;
  success: SuccessInfo | null;
  setSuccess: (info: SuccessInfo | null) => void;
  push: (id: View) => void;
  pop: () => void;
  replaceStack: (ids: View[]) => void;
  openSheet: (sheet: Sheet) => void;
  closeSheet: () => void;
}

let sheetTimer: ReturnType<typeof setTimeout> | undefined;

const live = (stack: StackEntry[]) => stack.filter((e) => !e.leaving);

export const useUi = create<UiState>((set, get) => ({
  stack: [{ id: "menu", leaving: false }],
  sheet: null,
  sheetClosing: false,
  success: null,
  setSuccess: (info) => set({ success: info }),

  push: (id) => {
    const current = live(get().stack);
    if (current.at(-1)?.id === id) return;
    set({ stack: [...current, { id, leaving: false }] });
  },

  pop: () => {
    const current = live(get().stack);
    const top = current.at(-1);
    if (!top || current.length <= 1) return;
    const leaving: StackEntry = { ...top, leaving: true };
    set((s) => ({ stack: s.stack.map((e) => (e === top ? leaving : e)) }));
    setTimeout(() => set((s) => ({ stack: s.stack.filter((e) => e !== leaving) })), EXIT_MS);
  },

  replaceStack: (ids) => set({ stack: ids.map((id) => ({ id, leaving: false })) }),

  openSheet: (sheet) => {
    clearTimeout(sheetTimer);
    set({ sheet, sheetClosing: false });
  },

  closeSheet: () => {
    if (!get().sheet || get().sheetClosing) return;
    set({ sheetClosing: true });
    sheetTimer = setTimeout(() => set({ sheet: null, sheetClosing: false }), EXIT_MS);
  },
}));

/** Hozir ko'rinib turgan (eng yuqoridagi) ekran */
export function activeView(stack: StackEntry[]): View {
  return live(stack).at(-1)?.id ?? "menu";
}

export function canGoBack(state: Pick<UiState, "stack" | "sheet" | "sheetClosing">): boolean {
  return (state.sheet !== null && !state.sheetClosing) || live(state.stack).length > 1;
}

/** "Orqaga": avval ochiq oyna yopiladi, keyin ekran */
export function goBack(): void {
  const s = useUi.getState();
  if (s.sheet && !s.sheetClosing) s.closeSheet();
  else s.pop();
}
