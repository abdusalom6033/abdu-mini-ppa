// Ilovada ko'p joyda takrorlanadigan o'zbekcha yozuvlar.
import type { Badge, OrderMode, PayMethod } from "@/lib/types";

export const BADGE_LABEL: Record<Badge, string> = {
  hit: "🔥 Hit",
  new: "✨ Yangi",
  spicy: "🌶 Achchiq",
  veg: "🌱 Vegetarian",
  sweet: "🍯 Shirin",
};

export const MODE_LABEL: Record<OrderMode, string> = {
  delivery: "Yetkazib berish",
  pickup: "Olib ketish",
};

export const PAY_LABEL: Record<PayMethod, string> = {
  cash: "Naqd pul",
  payme: "Payme",
  click: "Click",
};

export const CART_LIMIT_MSG = "Savatga bundan ko'p sig'maydi. Buyurtmani ikkiga bo'lib bering.";
