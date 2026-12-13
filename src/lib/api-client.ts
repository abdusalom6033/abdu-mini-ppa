// Brauzerdan server (API) bilan aloqa.
import type { ApiFailure, ConfigResponse, OrderRequest, OrderSuccess } from "./api-types";
import { getInitData } from "./tg";

async function request<T extends { ok: true }>(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; timeoutMs: number },
): Promise<T | ApiFailure> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs);
  try {
    const res = await fetch(path, {
      method: init.method,
      headers: {
        ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
        authorization: `tma ${getInitData()}`,
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as T | ApiFailure | null;
    if (data && typeof data === "object" && "ok" in data) return data;
    return { ok: false, code: "bad_response", message: "Server kutilmagan javob qaytardi. Qayta urinib ko'ring." };
  } catch (e) {
    const timeout = e instanceof DOMException && e.name === "AbortError";
    return {
      ok: false,
      code: timeout ? "timeout" : "network",
      message: timeout
        ? "Javob kelmadi. Buyurtma yuborilgan bo'lishi mumkin: Telegram'dagi bot xabarlarini tekshiring yoki kafe bilan bog'laning."
        : "Internet bilan muammo bor. Aloqani tekshirib, qayta urinib ko'ring.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchConfig(): Promise<ConfigResponse | null> {
  const r = await request<ConfigResponse>("/api/config", { method: "GET", timeoutMs: 8_000 });
  return r.ok ? r : null;
}

export function sendOrder(order: OrderRequest): Promise<OrderSuccess | ApiFailure> {
  return request<OrderSuccess>("/api/orders", { method: "POST", body: order, timeoutMs: 30_000 });
}

/** To'lov oynasi yopilganda: kafe xabarida "to'lov amalga oshmadi" deb belgilanadi (xato bo'lsa e'tibor bermaymiz) */
export async function reportPaymentCancelled(p: { orderNo: string; adminMsgId: number; token: string }): Promise<void> {
  await request<{ ok: true }>("/api/orders/cancel", { method: "POST", body: p, timeoutMs: 10_000 });
}
