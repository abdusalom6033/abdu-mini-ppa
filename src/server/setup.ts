// Botni production manziliga ulaydi: webhook, buyruqlar, menyu tugmasi, tavsif.
// Har bir qadam alohida bajariladi va hisobotga yoziladi. Tokenlar hisobotga tushmaydi.
import type { CafeConfig } from "@/lib/types";
import { webhookSecret } from "./auth";
import { TelegramError, type Bot } from "./telegram";

export interface SetupStep {
  step: string;
  ok: boolean;
  detail?: string;
}

interface BotInfo {
  id: number;
  username?: string;
  first_name?: string;
}

async function run(steps: SetupStep[], step: string, fn: () => Promise<string | void>): Promise<boolean> {
  try {
    const detail = await fn();
    steps.push({ step, ok: true, detail: detail || undefined });
    return true;
  } catch (e) {
    const detail = e instanceof TelegramError ? `${e.code} ${e.description}` : "xato";
    steps.push({ step, ok: false, detail });
    return false;
  }
}

export async function runTelegramSetup(opts: {
  bot: Bot;
  botToken: string;
  baseUrl: string;
  cafe: CafeConfig;
}): Promise<SetupStep[]> {
  const { bot, cafe, baseUrl } = opts;
  const steps: SetupStep[] = [];

  const identified = await run(steps, "Bot tokenini tekshirish (getMe)", async () => {
    const me = await bot.call<BotInfo>("getMe");
    return `@${me.username ?? "?"}`;
  });
  if (!identified) return steps; // token noto'g'ri: qolgan qadamlar ma'nosiz

  await run(steps, "Webhook o'rnatish", async () => {
    await bot.call("setWebhook", {
      url: `${baseUrl}/api/telegram`,
      secret_token: webhookSecret(opts.botToken),
      allowed_updates: ["message", "callback_query", "pre_checkout_query"],
      max_connections: 20,
    });
    return `${baseUrl}/api/telegram`;
  });

  await run(steps, "Buyruqlar (/start)", async () => {
    await bot.call("setMyCommands", { commands: [{ command: "start", description: "Menyuni ochish" }] });
  });

  await run(steps, "Menyu tugmasi", async () => {
    await bot.call("setChatMenuButton", {
      menu_button: { type: "web_app", text: "Menyu", web_app: { url: baseUrl } },
    });
  });

  await run(steps, "Bot tavsifi", async () => {
    await bot.call("setMyShortDescription", {
      short_description: `${cafe.name}: ${cafe.tagline}. Buyurtma bering!`.slice(0, 120),
    });
    await bot.call("setMyDescription", {
      description:
        `${cafe.name}: ${cafe.tagline}.\n\nMenyuni ko'ring, taom tanlang va buyurtmani bir necha bosishda bering. ` +
        "Yetkazib berish va olib ketish mavjud.\n\nBoshlash uchun «Start» tugmasini bosing.",
    });
  });

  return steps;
}
