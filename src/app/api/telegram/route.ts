import { secretMatches, webhookSecret } from "@/server/auth";
import { serverEnv } from "@/server/env";
import { json, webhookDeps } from "@/server/http";
import { botFromEnv } from "@/server/telegram";
import type { TgUpdate } from "@/server/tg-types";
import { handleUpdate } from "@/server/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Telegram shu manzilga yangiliklarni yuboradi (/start, tugma bosish, to'lov). */
export async function POST(request: Request) {
  const token = serverEnv.botToken();
  const bot = botFromEnv();
  if (!token || !bot) return json({ ok: false }, 503);

  const received = request.headers.get("x-telegram-bot-api-secret-token");
  if (!secretMatches(received, webhookSecret(token))) return json({ ok: false }, 401);

  let update: TgUpdate;
  try {
    update = (await request.json()) as TgUpdate;
  } catch {
    return json({ ok: false }, 400);
  }

  try {
    await handleUpdate(update, webhookDeps(bot));
  } catch (e) {
    console.error("[webhook] xato:", e instanceof Error ? e.message : "noma'lum");
    // To'lov xabari yo'qolmasligi uchun Telegram qayta yuborsin. Qolgan xatolarda qayta yuborish foyda bermaydi.
    if (update.message?.successful_payment) return json({ ok: false }, 500);
  }
  return json({ ok: true });
}
