import { create } from "zustand";

export type ToastKind = "info" | "success" | "error";

export interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
}

interface ToastState {
  items: ToastItem[];
  show: (text: string, kind?: ToastKind) => void;
}

let nextId = 1;

export const useToasts = create<ToastState>((set) => ({
  items: [],
  show: (text, kind = "info") => {
    const id = nextId++;
    // Eng ko'pi bilan ikkita xabar bir vaqtda ko'rinadi
    set((s) => ({ items: [...s.items.slice(-1), { id, text, kind }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), kind === "error" ? 4500 : 2800);
  },
}));

export const toast = {
  info: (text: string) => useToasts.getState().show(text, "info"),
  success: (text: string) => useToasts.getState().show(text, "success"),
  error: (text: string) => useToasts.getState().show(text, "error"),
};
