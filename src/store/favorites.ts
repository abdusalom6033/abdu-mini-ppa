import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "@/lib/storage";

interface FavoritesState {
  ids: string[];
  toggle: (id: string) => boolean;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      /** Yangi holatni qaytaradi: true = sevimlilarda */
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [...get().ids, id] });
        return !has;
      },
    }),
    { name: "abdu-favorites-v1", version: 1, storage: createJSONStorage(() => safeStorage) },
  ),
);
