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

  const botName = cafe.botName?.trim().slice(0, 64);
  if (botName) {
    await run(steps, "Bot nomi", async () => {
      const current = await bot.call<{ name?: string } | undefined>("getMyName");
      if (current?.name === botName) return "o'zgarishsiz";
      await bot.call("setMyName", { name: botName });
      return `o'rnatildi: ${botName}`;
    });
  }

  await run(steps, "Bot tavsifi", async () => {
    // Egasi BotFather'da o'zi yozgan tavsifni bosib ketmaymiz: bo'sh bo'lsa yoki avval o'zimiz yozgan
    // (lekin eskirgan, masalan kafe nomi o'zgargan) bo'lsagina yozamiz.
    const written: string[] = [];
    const wantShort = autoShortDescription(cafe);
    const short = (await bot.call<{ short_description?: string } | undefined>("getMyShortDescription"))?.short_description ?? "";
    if (!short || (isAutoShortDescription(short) && short !== wantShort)) {
      await bot.call("setMyShortDescription", { short_description: wantShort });
      written.push("qisqa tavsif");
    }
    const wantLong = autoDescription(cafe);
    const long = (await bot.call<{ description?: string } | undefined>("getMyDescription"))?.description ?? "";
    if (!long || (isAutoDescription(long) && long !== wantLong)) {
      await bot.call("setMyDescription", { description: wantLong });
      written.push("tavsif");
    }
    return written.length > 0 ? `yozildi: ${written.join(", ")}` : "mavjud tavsif saqlandi";
  });

  return steps;
}

const SHORT_SUFFIX = ". Buyurtma bering!";
const LONG_MIDDLE = "Menyuni ko'ring, taom tanlang va buyurtmani bir necha bosishda bering.";
const LONG_SUFFIX = "Boshlash uchun «Start» tugmasini bosing.";

export function autoShortDescription(cafe: CafeConfig): string {
  return `${cafe.name}: ${cafe.tagline}${SHORT_SUFFIX}`.slice(0, 120);
}

export function autoDescription(cafe: CafeConfig): string {
  return `${cafe.name}: ${cafe.tagline}.\n\n${LONG_MIDDLE} Yetkazib berish va olib ketish mavjud.\n\n${LONG_SUFFIX}`;
}

/** Bu qisqa tavsifni avval shu skript yozganmi (egasi yozgan bo'lsa false) */
export function isAutoShortDescription(text: string): boolean {
  return text.endsWith(SHORT_SUFFIX);
}

export function isAutoDescription(text: string): boolean {
  return text.includes(LONG_MIDDLE) && text.endsWith(LONG_SUFFIX);
}
