// `npm run build` oxirida Vercel production build'ida ishlaydi: botni ilova manziliga ulaydi.
// Hech qachon build'ni buzmaydi (xato bo'lsa faqat ogohlantiradi).
import { cafe } from "../src/data/config";
import { runTelegramSetup } from "../src/server/setup";
import { createBot } from "../src/server/telegram";

async function main(): Promise<void> {
  if (process.env.VERCEL_ENV !== "production") {
    console.log("[telegram-setup] production build emas: o'tkazib yuborildi");
    return;
  }
  const token = (process.env.BOT_TOKEN ?? "").trim();
  if (!token) {
    console.warn("[telegram-setup] BOT_TOKEN kiritilmagan: bot ulanmadi. Tokenni Vercel'ga qo'shib, qayta deploy qiling.");
    return;
  }
  const explicit = (process.env.APP_URL ?? "").trim();
  const vercelHost = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").trim();
  const baseUrl = (explicit || (vercelHost ? `https://${vercelHost}` : "")).replace(/\/+$/, "");
  if (!baseUrl) {
    console.warn("[telegram-setup] ilova manzili topilmadi: bot ulanmadi");
    return;
  }

  // TELEGRAM_API_BASE faqat testlar uchun (soxta Telegram serveri); production'da bo'sh.
  const apiBase = (process.env.TELEGRAM_API_BASE ?? "").trim() || undefined;
  const steps = await runTelegramSetup({ bot: createBot({ token, apiBase }), botToken: token, baseUrl, cafe });
  for (const s of steps) {
    console.log(`[telegram-setup] ${s.ok ? "OK  " : "XATO"} ${s.step}${s.detail ? `: ${s.detail}` : ""}`);
  }
}

main()
  .catch(() => console.warn("[telegram-setup] kutilmagan xato (build davom etadi)"))
  .finally(() => process.exit(0));
