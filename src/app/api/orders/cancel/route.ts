import { verifyCancel } from "@/server/auth";
import { serverEnv } from "@/server/env";
import { authenticate, fail, httpErrorResponse, json, readJson } from "@/server/http";
import { adminKeyboard, modeCode, payCode } from "@/server/order-message";
import { cancelSchema } from "@/server/schemas";
import { botFromEnv } from "@/server/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mijoz karta to'lovini bekor qildi (invoice oynasini yopdi). Kafe xabaridagi tugmalar
 * "To'lov amalga oshmadi" ga almashtiriladi, shunda kafe bu buyurtmani kutib o'tirmaydi.
 */
export async function POST(request: Request) {
  const auth = authenticate(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJson(request, 2_000);
  } catch (e) {
    return httpErrorResponse(e);
  }
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) return fail(400, "bad_request", "So'rov noto'g'ri.");

  const { orderNo, adminMsgId, token } = parsed.data;
  if (!verifyCancel(auth.token, orderNo, auth.user.id, adminMsgId, token)) {
    return fail(403, "forbidden", "Ruxsat yo'q.");
  }

  const bot = botFromEnv();
  const adminChatId = serverEnv.adminChatId();
  if (!bot || !adminChatId) return fail(503, "not_configured", "Sozlanmagan.");

  try {
    await bot.editReplyMarkup(
      adminChatId,
      adminMsgId,
      adminKeyboard("payfail", { mode: modeCode("pickup"), pay: payCode("payme", false), uid: auth.user.id, no: orderNo }),
    );
  } catch {
    // Xabar allaqachon o'zgargan bo'lishi mumkin: mijozga ahamiyati yo'q
  }
  return json({ ok: true });
}
