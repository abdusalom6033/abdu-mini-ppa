// Server muhit o'zgaruvchilari. Qiymatlar hech qachon logga yoki javobga chiqarilmaydi.
import type { PayMethod } from "@/lib/types";

const clean = (v: string | undefined): string => (v ?? "").trim();

export const serverEnv = {
  botToken: (): string => clean(process.env.BOT_TOKEN),

  /** Buyurtmalar keladigan chat: shaxsiy ID yoki guruh ID (manfiy son bo'lishi mumkin) */
  adminChatId: (): string => {
    const v = clean(process.env.ADMIN_CHAT_ID);
    return /^-?\d{3,}$/.test(v) ? v : "";
  },

  /** /api/health diagnostikasi uchun kalit (o'zimiz yaratamiz) */
  setupKey: (): string => clean(process.env.SETUP_KEY),

  providerToken: (method: Exclude<PayMethod, "cash">): string =>
    clean(method === "payme" ? process.env.PAYME_PROVIDER_TOKEN : process.env.CLICK_PROVIDER_TOKEN),

  /** Faqat testlarda: haqiqiy Telegram o'rniga soxta server */
  apiBase: (): string => clean(process.env.TELEGRAM_API_BASE) || "https://api.telegram.org",

  /** Bir foydalanuvchi 10 daqiqada nechta buyurtma yubora oladi (0 = cheklov yo'q). Standart: 8 */
  orderRateLimit: (): number => {
    const raw = clean(process.env.ORDER_RATE_LIMIT);
    const n = Number(raw);
    return raw !== "" && Number.isInteger(n) && n >= 0 && n <= 10_000 ? n : 8;
  },

  /** Ilovaning production manzili (https://...), oxirida slashsiz */
  appUrl: (): string => {
    const explicit = clean(process.env.APP_URL);
    const vercel = clean(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    const raw = explicit || (vercel ? `https://${vercel}` : "");
    return raw.replace(/\/+$/, "");
  },
};

export function paymentMethods(): { cash: true; payme: boolean; click: boolean } {
  return {
    cash: true,
    payme: serverEnv.providerToken("payme") !== "",
    click: serverEnv.providerToken("click") !== "",
  };
}

/** Buyurtma qabul qilish uchun bot token va admin chat ID ikkalasi kerak */
export function ordersEnabled(): boolean {
  return serverEnv.botToken() !== "" && serverEnv.adminChatId() !== "";
}
