import { authenticate, fail, httpErrorResponse, json, orderDeps, readJson } from "@/server/http";
import { OrderError, placeOrder } from "@/server/place-order";
import { orderSchema } from "@/server/schemas";
import { botFromEnv } from "@/server/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = authenticate(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await readJson(request);
  } catch (e) {
    return httpErrorResponse(e);
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "bad_request", "Ma'lumotlar noto'g'ri to'ldirilgan. Iltimos, tekshirib, qayta urinib ko'ring.");
  }

  const bot = botFromEnv();
  if (!bot) return fail(503, "not_configured", "Buyurtma qabul qilish hozircha sozlanmagan.");

  try {
    return json(await placeOrder(parsed.data, auth.user, orderDeps(bot, auth.token)));
  } catch (e) {
    if (e instanceof OrderError) return fail(e.status, e.code, e.message);
    console.error("[orders] kutilmagan xato:", e instanceof Error ? e.name : "noma'lum");
    return fail(500, "server_error", "Kutilmagan xatolik yuz berdi. Iltimos, qayta urinib ko'ring.");
  }
}
