// Serverdan olinadigan sozlamalar: aniq vaqt va qaysi to'lov usullari yoqilgani.
import { create } from "zustand";
import { fetchConfig } from "@/lib/api-client";

interface ServerState {
  loaded: boolean;
  /** Server vaqti minus telefon vaqti (ms). Telefon soati noto'g'ri bo'lsa ham ish vaqti to'g'ri hisoblanadi. */
  skew: number;
  payments: { cash: true; payme: boolean; click: boolean };
  ordersEnabled: boolean;
  load: () => Promise<void>;
}

export const useServer = create<ServerState>((set) => ({
  loaded: false,
  skew: 0,
  payments: { cash: true, payme: false, click: false },
  ordersEnabled: true,
  load: async () => {
    const before = Date.now();
    const cfg = await fetchConfig();
    if (!cfg) return;
    // So'rov yarim yo'lda o'tdi deb hisoblaymiz
    const mid = (before + Date.now()) / 2;
    set({ loaded: true, skew: Math.round(cfg.now - mid), payments: cfg.payments, ordersEnabled: cfg.ordersEnabled });
  },
}));
