// Kafe egasiga va mijozga boradigan xabarlar hamda admin tugmalari (callback_data) mantig'i.
// Barcha foydalanuvchi matnlari HTML'dan tozalanadi (esc).
import { describeScheduled, formatDateTime } from "@/lib/datetime";
import type { Schedule } from "@/lib/api-types";
import type { Totals } from "@/lib/geo";
import { formatSom } from "@/lib/money";
import { formatUzPhone } from "@/lib/phone";
import type { ResolvedLine } from "@/lib/pricing";
import type { CafeConfig, LatLng, OrderMode, PayMethod } from "@/lib/types";
import type { InlineButton, InlineKeyboard } from "./tg-types";

export const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const money = (n: number) => formatSom(n, " ");

export const PAY_NAME: Record<PayMethod, string> = { cash: "Naqd pul", payme: "Payme", click: "Click" };

export interface PlacedOrder {
  no: string;
  createdAt: number;
  mode: OrderMode;
  customer: { id: number; username?: string; name: string; phone: string };
  address?: { text: string; entrance?: string; landmark?: string };
  location?: LatLng;
  distanceKm?: number;
  schedule: Schedule;
  lines: ResolvedLine[];
  totals: Totals;
  payment: PayMethod;
  /** Provider token sinov (TEST) rejimidami */
  testPayment: boolean;
  comment?: string;
}

// ---------------------------------------------------------------- callback_data

export type CbMode = "d" | "p";
/** c = naqd, mw/mp = Payme (kutilmoqda/to'langan), kw/kp = Click */
export type PayCode = "c" | "mw" | "mp" | "kw" | "kp";
export type CbAct = "ok" | "go" | "dn" | "no";
export interface CbCtx {
  mode: CbMode;
  pay: PayCode;
  uid: number;
  no: string;
}

export const modeCode = (m: OrderMode): CbMode => (m === "delivery" ? "d" : "p");

export function payCode(method: PayMethod, paid: boolean): PayCode {
  if (method === "cash") return "c";
  if (method === "payme") return paid ? "mp" : "mw";
  return paid ? "kp" : "kw";
}

const PAY_CODES: readonly string[] = ["c", "mw", "mp", "kw", "kp"];
const ACTS: readonly string[] = ["ok", "go", "dn", "no"];

/** Telegram callback_data 64 baytdan oshmasligi kerak: "o:ok:d:mp:123456789:K7F2" ~ 25 bayt */
export function encodeCb(act: CbAct, ctx: CbCtx): string {
  return `o:${act}:${ctx.mode}:${ctx.pay}:${ctx.uid}:${ctx.no}`;
}

export function decodeCb(data: string): ({ act: CbAct } & CbCtx) | null {
  const p = data.split(":");
  if (p.length !== 6 || p[0] !== "o") return null;
  const [, act, mode, pay, uid, no] = p;
  if (!act || !ACTS.includes(act)) return null;
  if (mode !== "d" && mode !== "p") return null;
  if (!pay || !PAY_CODES.includes(pay)) return null;
  if (!uid || !/^\d{1,15}$/.test(uid)) return null;
  if (!no || !/^[A-Z0-9]{3,8}$/.test(no)) return null;
  return { act: act as CbAct, mode, pay: pay as PayCode, uid: Number(uid), no };
}

export const NOOP_CB = "o:nop";

// ---------------------------------------------------------------- invoice payload

export interface InvoicePayload {
  no: string;
  uid: number;
  adminMsgId: number;
  mode: CbMode;
  method: Exclude<PayMethod, "cash">;
}

/** "i:K7F2:123456789:45678:d:m" (Telegram payload <= 128 bayt) */
export function encodeInvoicePayload(p: InvoicePayload): string {
  return `i:${p.no}:${p.uid}:${p.adminMsgId}:${p.mode}:${p.method === "payme" ? "m" : "k"}`;
}

export function parseInvoicePayload(raw: string): InvoicePayload | null {
  const p = raw.split(":");
  if (p.length !== 6 || p[0] !== "i") return null;
  const [, no, uid, msgId, mode, m] = p;
  if (!no || !/^[A-Z0-9]{3,8}$/.test(no)) return null;
  if (!uid || !/^\d{1,15}$/.test(uid)) return null;
  if (!msgId || !/^\d{1,12}$/.test(msgId)) return null;
  if (mode !== "d" && mode !== "p") return null;
  if (m !== "m" && m !== "k") return null;
  return { no, uid: Number(uid), adminMsgId: Number(msgId), mode, method: m === "m" ? "payme" : "click" };
}

// ---------------------------------------------------------------- admin tugmalari

export type OrderStatus = "new" | "accepted" | "onway" | "done" | "rejected" | "waiting" | "payfail";

export function payLabel(pay: PayCode): string {
  switch (pay) {
    case "c":
      return "💵 Naqd pul";
    case "mw":
      return "⏳ Payme: to'lov kutilmoqda";
    case "mp":
      return "✅ Payme: to'langan";
    case "kw":
      return "⏳ Click: to'lov kutilmoqda";
    case "kp":
      return "✅ Click: to'langan";
  }
}

export function statusAfter(act: CbAct): OrderStatus {
  return act === "ok" ? "accepted" : act === "go" ? "onway" : act === "dn" ? "done" : "rejected";
}

export function adminKeyboard(status: OrderStatus, ctx: CbCtx): InlineKeyboard {
  const label = (text: string): InlineButton => ({ text, callback_data: NOOP_CB });
  const btn = (text: string, act: CbAct): InlineButton => ({ text, callback_data: encodeCb(act, ctx) });
  const pay = label(payLabel(ctx.pay));
  const delivery = ctx.mode === "d";

  switch (status) {
    case "waiting":
      return { inline_keyboard: [[pay]] };
    case "payfail":
      return { inline_keyboard: [[label("❌ To'lov amalga oshmadi")]] };
    case "new":
      return {
        inline_keyboard: [[label("🆕 Yangi"), pay], [btn("✅ Qabul qilish", "ok"), btn("❌ Rad etish", "no")]],
      };
    case "accepted":
      return {
        inline_keyboard: [
          [label("✅ Qabul qilindi"), pay],
          [btn(delivery ? "🚗 Yo'lga chiqdi" : "🛍 Tayyor", "go"), btn("❌ Bekor qilish", "no")],
        ],
      };
    case "onway":
      return {
        inline_keyboard: [
          [label(delivery ? "🚗 Yo'lda" : "🛍 Tayyor"), pay],
          [btn(delivery ? "✔️ Yetkazildi" : "✔️ Topshirildi", "dn")],
        ],
      };
    case "done":
      return { inline_keyboard: [[label("✔️ Yakunlandi"), pay]] };
    case "rejected":
      return { inline_keyboard: [[label("❌ Rad etildi"), pay]] };
  }
}

// ---------------------------------------------------------------- kafe egasi uchun xabar

function scheduleLabel(o: PlacedOrder, cafe: CafeConfig): string {
  return o.schedule.type === "asap"
    ? "Imkon qadar tez"
    : describeScheduled(o.schedule.at, o.createdAt, cafe.utcOffsetMinutes);
}

function lineText(l: ResolvedLine, compact: boolean): string {
  const details = !compact && l.details.length > 0 ? ` <i>(${esc(l.details.join(", "))})</i>` : "";
  return `• ${l.qty} × ${esc(l.name)}${details} — ${money(l.total)}`;
}

export function mapLinks(p: LatLng): string {
  const google = `https://www.google.com/maps?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  const yandex = `https://yandex.com/maps/?pt=${p.lng.toFixed(6)},${p.lat.toFixed(6)}&z=17&l=map`;
  return `<a href="${google}">Google Maps</a> · <a href="${yandex}">Yandex Maps</a>`;
}

function buildAdminText(o: PlacedOrder, cafe: CafeConfig, compact: boolean): string {
  const L: string[] = [];
  const off = cafe.utcOffsetMinutes;

  L.push(`<b>🆕 Yangi buyurtma</b> <code>#${o.no}</code>`);
  L.push(`🕒 ${formatDateTime(o.createdAt, off)}`);
  L.push("");
  L.push(o.mode === "delivery" ? "🚚 <b>Yetkazib berish</b>" : "🛍 <b>Olib ketish</b>");
  L.push(`⏱ Vaqti: <b>${esc(scheduleLabel(o, cafe))}</b>`);
  L.push("");

  const who = `<a href="tg://user?id=${o.customer.id}">${esc(o.customer.name)}</a>`;
  L.push(`👤 ${who}${o.customer.username ? ` (@${esc(o.customer.username)})` : ""}`);
  L.push(`📞 ${esc(formatUzPhone(o.customer.phone))}`);

  if (o.mode === "delivery" && o.address) {
    L.push(`📍 <b>Manzil:</b> ${esc(o.address.text)}`);
    if (o.address.entrance) L.push(`🚪 ${esc(o.address.entrance)}`);
    if (o.address.landmark) L.push(`🧭 Mo'ljal: ${esc(o.address.landmark)}`);
    if (o.location) {
      const km = o.distanceKm !== undefined ? ` · ${o.distanceKm} km` : "";
      L.push(`🗺 ${mapLinks(o.location)}${km}`);
    }
  }

  L.push("");
  L.push("<b>🧾 Buyurtma</b>");
  const MAX_LINES = compact ? 25 : 40;
  o.lines.slice(0, MAX_LINES).forEach((l) => L.push(lineText(l, compact)));
  if (o.lines.length > MAX_LINES) L.push(`… va yana ${o.lines.length - MAX_LINES} ta qator`);

  L.push("");
  L.push(`Taomlar: ${money(o.totals.subtotal)}`);
  if (o.mode === "delivery") {
    const km = o.distanceKm !== undefined ? ` (${o.distanceKm} km)` : "";
    L.push(
      o.totals.deliveryFee === 0
        ? `Yetkazish${km}: bepul 🎉`
        : `Yetkazish${km}: ${money(o.totals.deliveryFee)}`,
    );
  }
  L.push(`<b>JAMI: ${money(o.totals.total)}</b>`);

  const payName = PAY_NAME[o.payment];
  if (o.payment === "cash") L.push(`💵 To'lov: <b>${payName}</b>`);
  else
    L.push(
      `💳 To'lov: <b>${payName}</b> (to'lov kutilmoqda)${o.testPayment ? " 🧪 <b>SINOV REJIMI</b>" : ""}`,
    );

  if (o.comment) {
    const c = compact && o.comment.length > 120 ? `${o.comment.slice(0, 120)}…` : o.comment;
    L.push("");
    L.push(`💬 <i>${esc(c)}</i>`);
  }
  return L.join("\n");
}

/** Telegram xabari 4096 belgidan oshmasligi kerak: katta buyurtmada ixchamroq ko'rinishga o'tamiz. */
export function adminOrderText(o: PlacedOrder, cafe: CafeConfig): string {
  const full = buildAdminText(o, cafe, false);
  return full.length <= 3900 ? full : buildAdminText(o, cafe, true);
}

export function adminPaidNotice(
  p: { no: string; method: Exclude<PayMethod, "cash">; totalSom: number; test: boolean },
): string {
  return (
    `✅ <b>To'lov qabul qilindi</b> <code>#${p.no}</code>\n` +
    `💳 ${PAY_NAME[p.method]}: <b>${money(p.totalSom)}</b>` +
    (p.test ? "\n🧪 <b>SINOV REJIMI</b>: haqiqiy pul o'tmagan" : "")
  );
}

// ---------------------------------------------------------------- mijoz uchun xabarlar

export function customerReceipt(o: PlacedOrder, cafe: CafeConfig): string {
  const L: string[] = [];
  L.push(`✅ <b>Buyurtmangiz yuborildi</b> <code>#${o.no}</code>`);
  L.push("");
  L.push(o.mode === "delivery" ? "🚚 Yetkazib berish" : "🛍 Olib ketish");
  L.push(`⏱ ${esc(scheduleLabel(o, cafe))}`);
  L.push("");
  o.lines.forEach((l) => L.push(lineText(l, false)));
  L.push("");
  if (o.mode === "delivery") {
    L.push(o.totals.deliveryFee === 0 ? "Yetkazish: bepul 🎉" : `Yetkazish: ${money(o.totals.deliveryFee)}`);
  }
  L.push(`<b>Jami: ${money(o.totals.total)}</b>`);
  L.push(`💳 ${PAY_NAME[o.payment]}`);
  L.push("");
  L.push("Kafe tasdiqlashi bilan sizga shu yerda xabar beramiz.");
  return L.join("\n");
}

export function customerPaidNotice(no: string, totalSom: number, method: Exclude<PayMethod, "cash">): string {
  return (
    `✅ <b>To'lov qabul qilindi</b> <code>#${no}</code>\n` +
    `💳 ${PAY_NAME[method]}: <b>${money(totalSom)}</b>\n\n` +
    "Buyurtmangiz kafega yuborildi. Tasdiqlanishi bilan sizga shu yerda xabar beramiz."
  );
}

export interface StatusCtx {
  no: string;
  mode: CbMode;
  paid: boolean;
  /** Admin xabaridagi "Vaqti" qatori (masalan "Ertaga, 14:00"); "Imkon qadar tez" yoki null */
  when: string | null;
}

export function customerStatusText(act: CbAct, ctx: StatusCtx, cafe: CafeConfig): string {
  const tag = `<code>#${ctx.no}</code>`;
  const delivery = ctx.mode === "d";
  switch (act) {
    case "ok": {
      const eta =
        ctx.when && ctx.when !== "Imkon qadar tez"
          ? `Belgilangan vaqt: <b>${esc(ctx.when)}</b>.`
          : delivery
            ? `Taxminiy vaqt: <b>${cafe.delivery.etaMinutes[0]}–${cafe.delivery.etaMinutes[1]} daqiqa</b>.`
            : `Taxminan <b>${cafe.pickup.prepMinutes} daqiqada</b> tayyor bo'ladi.`;
      return `👨‍🍳 <b>Buyurtmangiz qabul qilindi</b> ${tag}\nTayyorlanmoqda. ${eta}`;
    }
    case "go":
      return delivery
        ? `🚗 <b>Buyurtmangiz yo'lda</b> ${tag}\nKuryer yo'lga chiqdi. Iltimos, telefoningiz yoningizda bo'lsin.`
        : `🛍 <b>Buyurtmangiz tayyor</b> ${tag}\nKafeda olib ketishingiz mumkin: ${esc(cafe.address)}`;
    case "dn":
      return `✔️ <b>Buyurtma yakunlandi</b> ${tag}\nYoqimli ishtaha! 😋 Yana kutib qolamiz.`;
    case "no":
      return (
        `😔 <b>Afsuski, buyurtmangiz qabul qilinmadi</b> ${tag}\n` +
        `Batafsil ma'lumot uchun kafe bilan bog'laning: ${esc(cafe.phone)}` +
        (ctx.paid ? "\nTo'lov qilgan bo'lsangiz, kafe pulni qaytarish uchun siz bilan bog'lanadi." : "")
      );
  }
}

export function welcomeText(firstName: string, cafe: CafeConfig): string {
  return (
    `Assalomu alaykum, <b>${esc(firstName)}</b>! 👋\n\n` +
    `<b>${esc(cafe.name)}</b>ga xush kelibsiz. ${esc(cafe.tagline)}.\n` +
    "Menyuni ochib, buyurtma berishingiz mumkin."
  );
}
