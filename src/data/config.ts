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
 * Ish vaqti va koordinata (Google Maps, Navro'zi 187B) egasi tomonidan berilgan.
 * Yetkazish: 3 km gacha bepul, keyin har km 2 000 so'm (egasi aytgan).
 * Minimal buyurtma 30 000 so'm, eng uzoq masofa 15 km (egasi aytgan).
 */
export const cafe: CafeConfig = {
  name: "Gilos",
  tagline: "Milliy va Yevropa taomlari",
  emoji: "🍒",
  phone: "+998976116644",
  address: "Samarqand sh., Navro'zi ko'chasi, 187B (mo'ljal: Vokzal, Kishmishka)",
  location: { lat: 39.682322, lng: 66.924203 },
  botUsername: "sweet_cakesdd_bot",
  botName: "Gilos", // Telegram'dagi bot nomi (deploy paytida o'rnatiladi)
  utcOffsetMinutes: 300, // O'zbekiston (Samarqand ham): UTC+5, yozgi/qishki vaqt yo'q
  hours: everyDay({ open: "09:00", close: "22:00" }),
  delivery: {
    enabled: true,
    // Masofa kafedan mijozgacha (to'g'ri chiziq x yo'l koeffitsienti).
    // freeKm gacha bepul, keyin boshlangan har km uchun perKm so'm (3.4 km = 2 000, 4.2 km = 4 000).
    // maxKm dan uzoq joyga yetkazilmaydi.
    pricing: { kind: "perKm", freeKm: 3, perKm: 2_000, maxKm: 15 },
    roadFactor: 1.3,
    // Summaga qarab bepul yetkazish yo'q (faqat masofaga qarab). Kerak bo'lsa: freeFrom: 300_000
    freeFrom: null,
    minOrder: 30_000,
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
