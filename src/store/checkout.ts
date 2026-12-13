// Buyurtma shakli. Ism, telefon, manzil va tanlovlar keyingi buyurtma uchun eslab qolinadi.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { cafe } from "@/data/config";
import type { Schedule } from "@/lib/api-types";
import { safeStorage } from "@/lib/storage";
import type { LatLng, OrderMode, PayMethod } from "@/lib/types";

export interface CheckoutForm {
  name: string;
  phone: string;
  mode: OrderMode;
  payment: PayMethod;
  addressText: string;
  entrance: string;
  landmark: string;
  location: LatLng | null;
  /** null = hali tanlanmagan (ekran o'zi mosini tanlaydi). Saqlanmaydi. */
  schedule: Schedule | null;
  comment: string;
}

interface CheckoutState extends CheckoutForm {
  patch: (p: Partial<CheckoutForm>) => void;
  /** Buyurtma yuborilgach: faqat bir martalik maydonlar tozalanadi */
  resetOneOff: () => void;
}

const defaultMode: OrderMode = cafe.delivery.enabled ? "delivery" : "pickup";

export const useCheckout = create<CheckoutState>()(
  persist(
    (set) => ({
      name: "",
      phone: "",
      mode: defaultMode,
      payment: "cash",
      addressText: "",
      entrance: "",
      landmark: "",
      location: null,
      schedule: null,
      comment: "",
      patch: (p) => set(p),
      resetOneOff: () => set({ schedule: null, comment: "" }),
    }),
    {
      name: "abdu-checkout-v1",
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({
        name: s.name,
        phone: s.phone,
        mode: s.mode,
        payment: s.payment,
        addressText: s.addressText,
        entrance: s.entrance,
        landmark: s.landmark,
        location: s.location,
      }),
    },
  ),
);
