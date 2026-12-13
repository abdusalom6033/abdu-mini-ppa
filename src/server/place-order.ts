import { randomInt } from "node:crypto";
import type { OrderRequest, OrderSuccess } from "@/lib/api-types";
import { computeTotals, isValidLatLng, quoteDelivery, type DeliveryQuote } from "@/lib/geo";
import { asapAllowed, isValidSlot } from "@/lib/hours";
import { formatSom } from "@/lib/money";
import { normalizeUzPhone } from "@/lib/phone";
import { cartErrorMessage, priceCart, type MenuIndex } from "@/lib/pricing";
import type { CafeConfig } from "@/lib/types";
import { signCancel, type TgWebUser } from "./auth";
import {
  adminKeyboard,
  adminOrderText,
  customerReceipt,
  encodeInvoicePayload,
  modeCode,
  payCode,
  type CbCtx,
  type PlacedOrder,
} from "./order-message";
import { TelegramError, type Bot } from "./telegram";
import type { LabeledPrice } from "./tg-types";

export class OrderError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

export interface OrderDeps {
  bot: Bot;
  cafe: CafeConfig;
  menu: MenuIndex;
  adminChatId: string;
  botToken: string;
  providerTokens: { payme: string; click: string };
  now: () => number;
  rand?: (max: number) => number;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Qisqa, o'qish oson buyurtma raqami: K7F2 (0/O va 1/I aralashmaydi) */
export function newOrderNo(rand: (max: number) => number = (n) => randomInt(n)): string {
  let s = "";
  for (let i = 0; i < 4; i++) s += ALPHABET[rand(ALPHABET.length)] ?? "A";
  return s;
}

const som = (n: number) => formatSom(n);

function invoicePrices(order: PlacedOrder): LabeledPrice[] {
  const prices: LabeledPrice[] =
    order.lines.length <= 12
      ? order.lines.map((l) => ({
          label: `${l.qty} × ${l.name}${l.details.length ? ` (${l.details.join(", ")})` : ""}`.slice(0, 64),
          amount: l.total * 100,
        }))
      : [{ label: `Buyurtma (${order.lines.reduce((n, l) => n + l.qty, 0)} ta mahsulot)`, amount: order.totals.subtotal * 100 }];
  if (order.totals.deliveryFee > 0) {
    prices.push({ label: "Yetkazib berish", amount: order.totals.deliveryFee * 100 });
  }
  return prices;
}

export async function placeOrder(req: OrderRequest, user: TgWebUser, deps: OrderDeps): Promise<OrderSuccess> {
  const { cafe, bot } = deps;
  const now = deps.now();

  if (!deps.botToken || !deps.adminChatId) {
    throw new OrderError(
      "not_configured",
      `Buyurtma qabul qilish hozircha sozlanmagan. Iltimos, kafe bilan bog'laning: ${cafe.phone}`,
      503,
    );
  }
  if (req.mode === "delivery" && !cafe.delivery.enabled) {
    throw new OrderError("mode_disabled", "Yetkazib berish hozir mavjud emas.", 422);
  }
  if (req.mode === "pickup" && !cafe.pickup.enabled) {
    throw new OrderError("mode_disabled", "Olib ketish hozir mavjud emas.", 422);
  }

  const cart = priceCart(deps.menu, req.lines, cafe.limits);
  if (!cart.ok) throw new OrderError(cart.code, cartErrorMessage(cart.code), 422);

  const phone = normalizeUzPhone(req.phone);
  if (!phone) {
    throw new OrderError("bad_phone", "Telefon raqamni to'liq kiriting. Masalan: +998 90 123 45 67", 422);
  }

  let quote: DeliveryQuote | null = null;
  if (req.mode === "delivery") {
    if (!req.address?.text) throw new OrderError("no_address", "Manzilni yozing.", 422);
    if (!req.location || !isValidLatLng(req.location)) {
      throw new OrderError("no_location", "Xaritadan yetkazish joyini belgilang.", 422);
    }
    quote = quoteDelivery(cafe, req.location);
    if (!quote.deliverable) {
      throw new OrderError(
        "out_of_zone",
        `Afsuski, bu manzilga yetkazib bera olmaymiz (${quote.distanceKm} km). Eng uzoq masofa: ${quote.maxKm} km. Olib ketishni tanlashingiz mumkin.`,
        422,
      );
    }
    if (cart.subtotal < cafe.delivery.minOrder) {
      throw new OrderError(
        "min_order",
        `Yetkazib berish uchun minimal buyurtma ${som(cafe.delivery.minOrder)}.`,
        422,
      );
    }
  }

  if (req.schedule.type === "asap") {
    if (!asapAllowed(cafe, now, cart.leadMinutes)) {
      throw new OrderError(
        cart.leadMinutes > 0 ? "needs_lead" : "closed",
        cart.leadMinutes > 0
          ? "Bu taomlar oldindan buyurtma qilinadi. Iltimos, vaqtni tanlang."
          : "Kafe hozir buyurtma qabul qilmaydi. Iltimos, buyurtma uchun vaqtni tanlang.",
        422,
      );
    }
  } else if (!isValidSlot(cafe, req.schedule.at, now, cart.leadMinutes)) {
    throw new OrderError("bad_time", "Tanlangan vaqt mavjud emas. Iltimos, boshqa vaqtni tanlang.", 422);
  }

  const method = req.payment;
  const providerToken = method === "cash" ? "" : deps.providerTokens[method];
  if (method !== "cash" && !providerToken) {
    throw new OrderError("payment_unavailable", "Karta bilan to'lov hozir mavjud emas. Naqd pulni tanlang.", 422);
  }

  const totals = computeTotals(cafe, cart.subtotal, req.mode, quote);
  const no = newOrderNo(deps.rand);
  const order: PlacedOrder = {
    no,
    createdAt: now,
    mode: req.mode,
    customer: { id: user.id, username: user.username, name: req.name.trim(), phone },
    address: req.mode === "delivery" ? req.address : undefined,
    location: req.mode === "delivery" ? req.location : undefined,
    distanceKm: quote?.distanceKm,
    schedule: req.schedule,
    lines: cart.lines,
    totals,
    payment: method,
    testPayment: providerToken.includes(":TEST:"),
    comment: req.comment,
  };

  const ctx: CbCtx = { mode: modeCode(req.mode), pay: payCode(method, false), uid: user.id, no };
  const isCard = method !== "cash";

  // 1) Kafe egasiga yuboramiz. Bu muvaffaqiyatsiz bo'lsa, mijozga "qabul qilindi" demaymiz.
  let adminMsgId: number;
  try {
    const sent = await bot.sendMessage(deps.adminChatId, adminOrderText(order, cafe), {
      reply_markup: adminKeyboard(isCard ? "waiting" : "new", ctx),
      disable_notification: isCard,
    });
    adminMsgId = sent.message_id;
  } catch (e) {
    console.error("[order] kafe chatiga yuborib bo'lmadi:", e instanceof TelegramError ? `${e.code} ${e.description}` : "xato");
    throw new OrderError(
      "admin_unreachable",
      `Buyurtmani kafega yuborib bo'lmadi. Iltimos, kafe bilan bog'laning: ${cafe.phone}`,
      502,
    );
  }

  if (order.location) {
    // Xaritadagi nuqta: kuryer bosib navigatsiyani ochadi. Muhim emas, xato bo'lsa e'tibor bermaymiz.
    bot
      .sendLocation(deps.adminChatId, order.location.lat, order.location.lng, {
        reply_parameters: { message_id: adminMsgId, allow_sending_without_reply: true },
        disable_notification: true,
      })
      .catch(() => undefined);
  }

  // 2a) Naqd pul: mijozga qabul xabari
  if (!isCard) {
    let dmAllowed = true;
    try {
      await bot.sendMessage(user.id, customerReceipt(order, cafe));
    } catch {
      // Mijoz botni hali ishga tushirmagan yoki bloklagan: buyurtma baribir kafega yetib bordi.
      dmAllowed = false;
    }
    return { ok: true, orderNo: no, total: totals.total, adminMsgId, dmAllowed };
  }

  // 2b) Karta: to'lov havolasi. To'langandan keyin webhook kafe xabarini yangilaydi.
  let invoiceUrl: string;
  try {
    invoiceUrl = await bot.createInvoiceLink({
      title: `Buyurtma #${no}`,
      description: `${cafe.name}: ${cart.totalQty} ta mahsulot, ${req.mode === "delivery" ? "yetkazib berish" : "olib ketish"}`,
      payload: encodeInvoicePayload({ no, uid: user.id, adminMsgId, mode: ctx.mode, method }),
      provider_token: providerToken,
      currency: "UZS",
      prices: invoicePrices(order),
    });
  } catch (e) {
    console.error("[order] invoice yaratilmadi:", e instanceof TelegramError ? `${e.code} ${e.description}` : "xato");
    bot.editReplyMarkup(deps.adminChatId, adminMsgId, adminKeyboard("payfail", ctx)).catch(() => undefined);
    throw new OrderError(
      "invoice_failed",
      "To'lov tizimi hozir javob bermayapti. Iltimos, naqd pulni tanlang yoki birozdan keyin urinib ko'ring.",
      502,
    );
  }

  let dmAllowed = true;
  try {
    await bot.sendChatAction(user.id, "typing");
  } catch {
    dmAllowed = false;
  }

  return {
    ok: true,
    orderNo: no,
    total: totals.total,
    invoiceUrl,
    cancelToken: signCancel(deps.botToken, no, user.id, adminMsgId),
    adminMsgId,
    dmAllowed,
  };
}
