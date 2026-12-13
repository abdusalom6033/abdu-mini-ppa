// Buyurtma shaklini tekshirish: qaysi maydonda xato bor va nima deyish kerak.
import type { Schedule } from "./api-types";
import { quoteDelivery } from "./geo";
import { formatSom } from "./money";
import { normalizeUzPhone } from "./phone";
import type { CafeConfig, LatLng, OrderMode } from "./types";

/** Tartib sahifadagi ketma-ketlikka mos: birinchi xatoga o'tiladi */
export type FieldKey = "location" | "address" | "min" | "time" | "name" | "phone";

export interface CheckoutInput {
  mode: OrderMode;
  name: string;
  phone: string;
  addressText: string;
  location: LatLng | null;
  subtotal: number;
  schedule: Schedule | null;
}

export type FieldErrors = Partial<Record<FieldKey, string>>;

export function validateCheckout(cafe: CafeConfig, input: CheckoutInput): FieldErrors {
  const errors: FieldErrors = {};

  if (input.mode === "delivery") {
    if (!input.location) {
      errors.location = "Xaritadan yetkazish joyini belgilang";
    } else {
      const quote = quoteDelivery(cafe, input.location);
      if (!quote.deliverable) {
        errors.location = `Bu manzilga yetkazib bera olmaymiz. Eng uzoq masofa: ${quote.maxKm} km. Boshqa joyni belgilang yoki olib ketishni tanlang.`;
      }
    }
    if (input.addressText.trim().length < 3) errors.address = "Manzilni yozing: ko'cha va uy raqami";
    if (input.subtotal < cafe.delivery.minOrder) {
      errors.min = `Yetkazib berish uchun minimal buyurtma: ${formatSom(cafe.delivery.minOrder)}. Yoki olib ketishni tanlang.`;
    }
  }

  if (!input.schedule) errors.time = "Buyurtma vaqtini tanlang";
  if (input.name.trim().length < 2) errors.name = "Ismingizni yozing";
  if (!normalizeUzPhone(input.phone)) errors.phone = "Telefon raqamni to'liq kiriting. Masalan: +998 90 123 45 67";
  return errors;
}

export function firstErrorKey(errors: FieldErrors): FieldKey | null {
  const order: FieldKey[] = ["location", "address", "min", "time", "name", "phone"];
  return order.find((k) => errors[k]) ?? null;
}
