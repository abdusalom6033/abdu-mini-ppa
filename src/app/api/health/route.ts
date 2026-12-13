import { cafe } from "@/data/config";
import { secretMatches } from "@/server/auth";
import { ordersEnabled, paymentMethods, serverEnv } from "@/server/env";
import { fail, json } from "@/server/http";
import { runTelegramSetup } from "@/server/setup";
import { TelegramError, botFromEnv } from "@/server/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const errText = (e: unknown) => (e instanceof TelegramError ? `${e.code} ${e.description}` : "xato");

/**
 * Ochiq qismi: faqat nima sozlangan (ha/yo'q), qiymatlarsiz.
 * `?key=SETUP_KEY` bilan: Telegram bilan aloqani tekshiradi.
 *   &action=ping     kafe chatiga sinov xabari yuboradi
 *   &action=setup    webhook, menyu tugmasi va buyruqlarni qayta o'rnatadi
 *   &action=invoice&method=payme|click   to'lov tokenini sinab ko'radi
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const payments = paymentMethods();
  const base = {
    ok: true,
    app: "abdu-mini-ppa",
    time: new Date().toISOString(),
    configured: {
      botToken: serverEnv.botToken() !== "",
      adminChatId: serverEnv.adminChatId() !== "",
      setupKey: serverEnv.setupKey() !== "",
      appUrl: serverEnv.appUrl() !== "",
      payme: payments.payme,
      click: payments.click,
      ordersEnabled: ordersEnabled(),
    },
  };

  const key = url.searchParams.get("key");
  if (!key) return json(base);
  if (!secretMatches(key, serverEnv.setupKey())) return fail(401, "unauthorized", "Kalit noto'g'ri.");

  const bot = botFromEnv();
  if (!bot) return json({ ...base, telegram: { error: "BOT_TOKEN kiritilmagan" } });

  const telegram: Record<string, unknown> = {};
  try {
    const me = await bot.call<{ id: number; username?: string }>("getMe");
    telegram.bot = { username: me.username };
  } catch (e) {
    telegram.bot = { error: errText(e) };
    return json({ ...base, telegram });
  }

  try {
    const w = await bot.call<{
      url: string;
      pending_update_count: number;
      last_error_date?: number;
      last_error_message?: string;
    }>("getWebhookInfo");
    telegram.webhook = {
      set: w.url !== "",
      urlMatches: serverEnv.appUrl() !== "" && w.url === `${serverEnv.appUrl()}/api/telegram`,
      pendingUpdates: w.pending_update_count,
      lastError: w.last_error_message ?? null,
    };
  } catch (e) {
    telegram.webhook = { error: errText(e) };
  }

  const adminChatId = serverEnv.adminChatId();
  if (adminChatId) {
    try {
      const chat = await bot.call<{ type: string }>("getChat", { chat_id: adminChatId });
      telegram.adminChat = { reachable: true, type: chat.type };
    } catch (e) {
      telegram.adminChat = { reachable: false, error: errText(e) };
    }
  }

  const action = url.searchParams.get("action");
  if (action === "ping" && adminChatId) {
    try {
      await bot.sendMessage(adminChatId, "✅ <b>Aloqa tekshirildi.</b> Buyurtmalar shu yerga keladi.");
      telegram.ping = { sent: true };
    } catch (e) {
      telegram.ping = { sent: false, error: errText(e) };
    }
  }
  if (action === "setup") {
    const baseUrl = serverEnv.appUrl();
    telegram.setup = baseUrl
      ? await runTelegramSetup({ bot, botToken: serverEnv.botToken(), baseUrl, cafe })
      : { error: "Ilova manzili (APP_URL yoki VERCEL_PROJECT_PRODUCTION_URL) topilmadi" };
  }
  if (action === "invoice") {
    const method = url.searchParams.get("method") === "click" ? "click" : "payme";
    const providerToken = serverEnv.providerToken(method);
    if (!providerToken) {
      telegram.invoice = { method, error: "provider token kiritilmagan" };
    } else {
      try {
        await bot.createInvoiceLink({
          title: "Sinov",
          description: "To'lov tokenini tekshirish",
          payload: "i:TEST:1:1:p:m",
          provider_token: providerToken,
          currency: "UZS",
          prices: [{ label: "Sinov", amount: 5_000_00 }],
        });
        telegram.invoice = { method, ok: true, testMode: providerToken.includes(":TEST:") };
      } catch (e) {
        telegram.invoice = { method, ok: false, error: errText(e) };
      }
    }
  }
  return json({ ...base, telegram });
}
