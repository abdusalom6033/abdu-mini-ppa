import type { CafeConfig, DayHours, Weekday } from "@/lib/types";

/** Haftaning hamma kuni bir xil ish vaqti */
function everyDay(hours: DayHours | null): Record<Weekday, DayHours | null> {
  return { 0: hours, 1: hours, 2: hours, 3: hours, 4: hours, 5: hours, 6: hours };
}

/**
 * Kafe sozlamalari. Kafe egasi o'zgartirmoqchi bo'lsa (ish vaqti, narxlar, telefon...),
 * Claude'ga yozadi va shu fayl yangilanadi.
 *
 * Nom, telefon, manzil va ijtimoiy tarmoqlar Gilos restoranining ochiq sahifasidan (Instagram @gilos.cafe).
 * DIQQAT: koordinata (location), ish vaqti va yetkazish hali NAMUNA (egasi yuborgach almashtiriladi).
 */
export const cafe: CafeConfig = {
  name: "Gilos",
  tagline: "Milliy va Yevropa taomlari",
  emoji: "🍒",
  phone: "+998976116644",
  address: "Samarqand sh., Navro'zi ko'chasi, 187B (mo'ljal: Vokzal, Kishmishka)",
  location: { lat: 41.311081, lng: 69.240562 },
  botUsername: "sweet_cakesdd_bot",
  utcOffsetMinutes: 300, // Toshkent: UTC+5, yozgi/qishki vaqt yo'q
  hours: everyDay({ open: "09:00", close: "22:00" }),
  delivery: {
    enabled: true,
    // Masofa kafedan mijozgacha (yo'l koeffitsienti bilan). Oxirgi pog'onadan uzoq joyga yetkazilmaydi.
    tiers: [
      { upToKm: 2, fee: 8_000 },
      { upToKm: 4, fee: 12_000 },
      { upToKm: 6, fee: 18_000 },
    ],
    roadFactor: 1.3,
    freeFrom: 250_000,
    minOrder: 50_000,
    etaMinutes: [40, 60],
  },
  pickup: { enabled: true, prepMinutes: 20 },
  scheduling: {
    enabled: true,
    stepMinutes: 15,
    maxAdvanceDays: 3,
    minLeadMinutes: 30,
    closeBufferMinutes: 30,
  },
  limits: { maxLines: 30, maxQtyPerLine: 20, maxTotalQty: 60 },
  social: { instagram: "@gilos.cafe", telegram: "@gilos_cafe" },
};
