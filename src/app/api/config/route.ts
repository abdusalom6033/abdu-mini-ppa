import type { ConfigResponse } from "@/lib/api-types";
import { ordersEnabled, paymentMethods } from "@/server/env";
import { json } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ilova ochilganda: server vaqti va qaysi to'lov usullari yoqilgani. Maxfiy narsa yo'q. */
export function GET() {
  const body: ConfigResponse = {
    ok: true,
    now: Date.now(),
    payments: paymentMethods(),
    ordersEnabled: ordersEnabled(),
  };
  return json(body);
}
