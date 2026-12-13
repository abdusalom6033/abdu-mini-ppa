import { createHmac, timingSafeEqual } from "node:crypto";

export interface TgWebUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  allows_write_to_pm?: boolean;
}

export type InitDataResult =
  | { ok: true; user: TgWebUser; authDate: number; startParam?: string }
  | { ok: false; reason: "missing" | "malformed" | "bad_hash" | "expired" };

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/**
 * Telegram Mini App `initData` imzosini tekshiradi:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Faqat shu tekshiruvdan o'tgan foydalanuvchi ma'lumotiga ishonish mumkin.
 */
export function verifyInitData(
  initData: string,
  botToken: string,
  nowMs: number,
  maxAgeSec = 48 * 3600,
): InitDataResult {
  if (!initData || !botToken) return { ok: false, reason: "missing" };

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "malformed" };
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  if (!safeEqualHex(expected, hash.toLowerCase())) return { ok: false, reason: "bad_hash" };

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: "malformed" };
  const ageSec = nowMs / 1000 - authDate;
  if (ageSec > maxAgeSec) return { ok: false, reason: "expired" };
  if (ageSec < -300) return { ok: false, reason: "malformed" };

  let user: unknown;
  try {
    user = JSON.parse(params.get("user") ?? "");
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (
    typeof user !== "object" ||
    user === null ||
    typeof (user as TgWebUser).id !== "number" ||
    typeof (user as TgWebUser).first_name !== "string"
  ) {
    return { ok: false, reason: "malformed" };
  }

  return {
    ok: true,
    user: user as TgWebUser,
    authDate,
    startParam: params.get("start_param") ?? undefined,
  };
}

/** Webhook uchun maxfiy kalit (Telegram har so'rovda yuboradi). Bot tokendan olinadi: qo'shimcha sozlama kerak emas. */
export function webhookSecret(botToken: string): string {
  return createHmac("sha256", "webhook-secret").update(botToken).digest("base64url");
}

export function secretMatches(received: string | null | undefined, expected: string): boolean {
  if (!received || !expected) return false;
  return safeEqualHex(received, expected);
}

/** Karta to'lovi bekor qilinganda kafe xabarini belgilash uchun imzo (holatsiz) */
export function signCancel(botToken: string, orderNo: string, userId: number, adminMsgId: number): string {
  return createHmac("sha256", `cancel:${botToken}`)
    .update(`${orderNo}|${userId}|${adminMsgId}`)
    .digest("base64url")
    .slice(0, 24);
}

export function verifyCancel(
  botToken: string,
  orderNo: string,
  userId: number,
  adminMsgId: number,
  token: string,
): boolean {
  return secretMatches(token, signCancel(botToken, orderNo, userId, adminMsgId));
}
