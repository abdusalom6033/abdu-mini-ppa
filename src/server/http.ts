// API yo'llari uchun umumiy yordamchilar.
import { cafe } from "@/data/config";
import { menu } from "@/data/menu";
import { indexMenu } from "@/lib/pricing";
import { verifyInitData, type TgWebUser } from "./auth";
import { serverEnv } from "./env";
import type { OrderDeps } from "./place-order";
import type { Bot } from "./telegram";
import type { WebhookDeps } from "./webhook";

export const menuIndex = indexMenu(menu);

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function fail(status: number, code: string, message: string): Response {
  return json({ ok: false, code, message }, status);
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Tana hajmi cheklangan JSON o'qish */
export async function readJson(req: Request, maxChars = 32_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxChars) throw new HttpError(413, "too_large", "So'rov juda katta.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "bad_json", "So'rov noto'g'ri.");
  }
}

export function httpErrorResponse(e: unknown): Response {
  if (e instanceof HttpError) return fail(e.status, e.code, e.message);
  return fail(500, "server_error", "Kutilmagan xatolik yuz berdi. Iltimos, qayta urinib ko'ring.");
}

const AUTH_MESSAGES: Record<string, string> = {
  missing: "Buyurtma berish uchun ilovani Telegram ichidan oching.",
  malformed: "Ilovani Telegram ichidan qayta oching.",
  bad_hash: "Ilovani Telegram ichidan qayta oching.",
  expired: "Sessiya eskirgan. Iltimos, ilovani yopib, Telegram'dan qayta oching.",
};

/** `Authorization: tma <initData>` sarlavhasi orqali foydalanuvchini tasdiqlaydi */
export function authenticate(
  req: Request,
): { ok: true; user: TgWebUser; token: string } | { ok: false; response: Response } {
  const token = serverEnv.botToken();
  if (!token) {
    return {
      ok: false,
      response: fail(503, "not_configured", `Buyurtma qabul qilish hozircha sozlanmagan. Kafe bilan bog'laning: ${cafe.phone}`),
    };
  }
  const header = req.headers.get("authorization") ?? "";
  const initData = header.startsWith("tma ") ? header.slice(4) : "";
  const result = verifyInitData(initData, token, Date.now());
  if (!result.ok) {
    return { ok: false, response: fail(401, `auth_${result.reason}`, AUTH_MESSAGES[result.reason] ?? "Ruxsat yo'q.") };
  }
  return { ok: true, user: result.user, token };
}

function providerTokens() {
  return { payme: serverEnv.providerToken("payme"), click: serverEnv.providerToken("click") };
}

export function orderDeps(bot: Bot, botToken: string): OrderDeps {
  return {
    bot,
    cafe,
    menu: menuIndex,
    adminChatId: serverEnv.adminChatId(),
    botToken,
    providerTokens: providerTokens(),
    now: () => Date.now(),
  };
}

export function webhookDeps(bot: Bot): WebhookDeps {
  return { bot, cafe, adminChatId: serverEnv.adminChatId(), providerTokens: providerTokens(), appUrl: serverEnv.appUrl() };
}
