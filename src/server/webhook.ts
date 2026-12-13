// Telegram bot webhook: /start, admin tugmalari, to'lov tasdig'i.
import type { CafeConfig } from "@/lib/types";
import {
  adminKeyboard,
  adminPaidNotice,
  customerPaidNotice,
  customerStatusText,
  decodeCb,
  parseInvoicePayload,
  payCode,
  statusAfter,
  welcomeText,
  type CbCtx,
} from "./order-message";
import { TelegramError, type Bot } from "./telegram";
import type { InlineKeyboard, TgCallbackQuery, TgMessage, TgUpdate } from "./tg-types";

export interface WebhookDeps {
  bot: Bot;
  cafe: CafeConfig;
  adminChatId: string;
  providerTokens: { payme: string; click: string };
  /** Mini app manzili (https). Bo'sh bo'lsa "Menyuni ochish" tugmasi qo'yilmaydi. */
  appUrl: string;
}

function openAppKeyboard(appUrl: string, text = "🍽 Menyuni ochish"): InlineKeyboard | undefined {
  return appUrl.startsWith("https://") ? { inline_keyboard: [[{ text, web_app: { url: appUrl } }]] } : undefined;
}

export async function handleUpdate(update: TgUpdate, deps: WebhookDeps): Promise<void> {
  if (update.pre_checkout_query) {
    const q = update.pre_checkout_query;
    const ok = q.currency === "UZS" && parseInvoicePayload(q.invoice_payload) !== null;
    await deps.bot.answerPreCheckout(q.id, ok, "Buyurtma topilmadi. Iltimos, ilovadan qayta urinib ko'ring.");
    return;
  }
  if (update.callback_query) {
    await handleCallback(update.callback_query, deps);
    return;
  }
  const msg = update.message;
  if (msg?.successful_payment) {
    await handlePaid(msg, deps);
    return;
  }
  if (msg?.text) await handleText(msg, deps);
}

async function handleText(msg: TgMessage, deps: WebhookDeps): Promise<void> {
  const text = (msg.text ?? "").trim();
  const command = text.startsWith("/") ? (text.split(/[\s@]/)[0] ?? "") : "";
  const isPrivate = msg.chat.type === "private";

  if (command === "/id") {
    const lines = [`Sizning Telegram ID: <code>${msg.from?.id ?? "?"}</code>`];
    if (!isPrivate) lines.push(`Bu chatning ID: <code>${msg.chat.id}</code>`);
    await deps.bot.sendMessage(msg.chat.id, lines.join("\n"));
    return;
  }

  // "Menyuni ochish" (web_app) tugmasi faqat shaxsiy chatda ishlaydi
  if (!isPrivate) return;

  const kb = openAppKeyboard(deps.appUrl);
  if (command === "/start" || command === "/help") {
    await deps.bot.sendMessage(msg.chat.id, welcomeText(msg.from?.first_name ?? "mehmon", deps.cafe), {
      reply_markup: kb,
    });
    return;
  }
  await deps.bot.sendMessage(msg.chat.id, "Buyurtma berish uchun menyuni oching 👇", { reply_markup: kb });
}

/** Admin tugmasi bosildi: holatni o'zgartiramiz va mijozga xabar beramiz. */
async function handleCallback(cb: TgCallbackQuery, deps: WebhookDeps): Promise<void> {
  const { bot } = deps;
  const answer = (text?: string, alert = false) => bot.answerCallback(cb.id, text, alert).catch(() => undefined);

  const data = cb.data ?? "";
  if (data === "o:nop") return void (await answer());

  const parsed = decodeCb(data);
  const msg = cb.message;
  if (!parsed || !msg) return void (await answer("Noma'lum amal"));

  // Faqat buyurtmalar keladigan chatdagi tugmalar ishlaydi
  if (String(msg.chat.id) !== deps.adminChatId) return void (await answer("Ruxsat yo'q", true));

  // Tugma xabarda hali bor-yo'qligi: ikki marta bosilsa, mijozga ikki marta xabar bormasin
  const stillThere = msg.reply_markup?.inline_keyboard.some((row) => row.some((b) => b.callback_data === data));
  if (!stillThere) return void (await answer("Bu amal allaqachon bajarilgan"));

  const { act, ...ctx } = parsed;
  const status = statusAfter(act);
  try {
    await bot.editReplyMarkup(msg.chat.id, msg.message_id, adminKeyboard(status, ctx));
  } catch (e) {
    if (!(e instanceof TelegramError && e.notModified)) {
      console.error("[webhook] tugmalarni yangilab bo'lmadi:", e instanceof TelegramError ? e.code : "xato");
      return void (await answer("Xatolik. Qayta urinib ko'ring", true));
    }
  }
  await answer(
    { ok: "✅ Qabul qilindi", go: ctx.mode === "d" ? "🚗 Yo'lga chiqdi" : "🛍 Tayyor", dn: "✔️ Yakunlandi", no: "❌ Rad etildi" }[act],
  );

  const when = /Vaqti: (.+)/.exec(msg.text ?? "")?.[1]?.trim() ?? null;
  const paid = ctx.pay === "mp" || ctx.pay === "kp";
  try {
    await bot.sendMessage(ctx.uid, customerStatusText(act, { no: ctx.no, mode: ctx.mode, paid, when }, deps.cafe), {
      reply_markup: act === "dn" || act === "no" ? openAppKeyboard(deps.appUrl, "🍽 Yana buyurtma berish") : undefined,
    });
  } catch {
    // Mijoz botni bloklagan bo'lishi mumkin: bu kafe ishiga xalaqit bermasin
  }
}

/** To'lov muvaffaqiyatli o'tdi. Kafe xabarini yangilaymiz: xato bo'lsa, Telegram qayta yuborishi uchun yuqoriga uzatamiz. */
async function handlePaid(msg: TgMessage, deps: WebhookDeps): Promise<void> {
  const sp = msg.successful_payment;
  const p = sp ? parseInvoicePayload(sp.invoice_payload) : null;
  if (!sp || !p) {
    console.error("[webhook] noma'lum to'lov payload'i");
    return;
  }
  const { bot } = deps;
  const ctx: CbCtx = { mode: p.mode, pay: payCode(p.method, true), uid: p.uid, no: p.no };
  const totalSom = Math.round(sp.total_amount / 100);
  const test = deps.providerTokens[p.method].includes(":TEST:");

  await bot.editReplyMarkup(deps.adminChatId, p.adminMsgId, adminKeyboard("new", ctx)).catch((e: unknown) => {
    if (!(e instanceof TelegramError && e.notModified)) console.error("[webhook] to'langan holatni belgilab bo'lmadi");
  });
  await bot.sendMessage(deps.adminChatId, adminPaidNotice({ no: p.no, method: p.method, totalSom, test }), {
    reply_parameters: { message_id: p.adminMsgId, allow_sending_without_reply: true },
  });
  try {
    await bot.sendMessage(p.uid, customerPaidNotice(p.no, totalSom, p.method));
  } catch {
    // mijozga yozib bo'lmadi: muhim emas
  }
}
