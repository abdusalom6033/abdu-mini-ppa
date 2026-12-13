// Faqat testlar uchun. Haqiqiy kafe ma'lumoti o'zgarganda testlar buzilmasligi uchun alohida namuna.
import type { CafeConfig, Menu } from "./types";

export const testCafe: CafeConfig = {
  name: "Test Cafe",
  tagline: "Test",
  emoji: "🍰",
  phone: "+998901112233",
  address: "Test manzil",
  location: { lat: 41.311081, lng: 69.240562 },
  botUsername: "test_bot",
  utcOffsetMinutes: 300,
  hours: {
    0: { open: "10:00", close: "20:00" }, // yakshanba
    1: { open: "09:00", close: "22:00" }, // dushanba
    2: { open: "09:00", close: "22:00" },
    3: { open: "09:00", close: "22:00" },
    4: { open: "09:00", close: "22:00" },
    5: { open: "09:00", close: "02:00" }, // juma: ertasi kuni 02:00 gacha
    6: null, // shanba: dam olish
  },
  delivery: {
    enabled: true,
    pricing: {
      kind: "tiers",
      tiers: [
        { upToKm: 2, fee: 8_000 },
        { upToKm: 4, fee: 12_000 },
        { upToKm: 6, fee: 18_000 },
      ],
    },
    roadFactor: 1.3,
    freeFrom: 250_000,
    minOrder: 50_000,
    etaMinutes: [40, 60],
  },
  pickup: { enabled: true, prepMinutes: 20 },
  scheduling: { enabled: true, stepMinutes: 15, maxAdvanceDays: 3, minLeadMinutes: 30, closeBufferMinutes: 30 },
  limits: { maxLines: 5, maxQtyPerLine: 20, maxTotalQty: 30 },
  social: {},
};

export const testMenu: Menu = {
  categories: [
    { id: "cakes", name: "Tortlar", emoji: "🎂" },
    { id: "drinks", name: "Ichimliklar", emoji: "☕" },
  ],
  items: [
    {
      id: "cake",
      categoryId: "cakes",
      name: "Tort",
      price: 100_000,
      emoji: "🎂",
      tone: "cream",
      leadMinutes: 1440,
      options: [
        {
          id: "weight",
          name: "Vazni",
          choices: [
            { id: "1", name: "1 kg", price: 0 },
            { id: "2", name: "2 kg", price: 90_000 },
          ],
        },
      ],
      addons: [{ id: "candles", name: "Shamlar", price: 5_000 }],
    },
    {
      id: "latte",
      categoryId: "drinks",
      name: "Latte",
      price: 20_000,
      emoji: "☕",
      tone: "coffee",
      options: [
        {
          id: "size",
          name: "Hajmi",
          choices: [
            { id: "s", name: "250 ml", price: 0 },
            { id: "m", name: "350 ml", price: 4_000 },
          ],
        },
      ],
      addons: [{ id: "syrup", name: "Sirop", price: 3_000 }],
    },
    { id: "water", categoryId: "drinks", name: "Suv", price: 5_000, emoji: "💧", tone: "mint" },
    { id: "gone", categoryId: "drinks", name: "Tugagan", price: 9_000, emoji: "🚫", tone: "mint", soldOut: true },
  ],
};

/** Toshkent vaqti bo'yicha sana va vaqt -> UTC millisekund */
export function tashkent(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute) - 300 * 60_000;
}
