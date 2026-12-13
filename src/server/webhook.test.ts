import { beforeEach, describe, expect, it, vi } from "vitest";
import { testCafe } from "@/lib/fixtures";
import { adminKeyboard, encodeCb, encodeInvoicePayload, type CbCtx } from "./order-message";
import { TelegramError } from "./telegram";
import type { InlineKeyboard, TgCallbackQuery, TgMessage, TgUpdate } from "./tg-types";
import { makeFakeBot } from "./test-utils";
import { handleUpdate, type WebhookDeps } from "./webhook";

const ADMIN = "-1001234567";
const APP = "https://abdu-mini-ppa.vercel.app";
const ctx: CbCtx = { mode: "d", pay: "c", uid: 777, no: "K7F2" };

function setup(over: Partial<WebhookDeps> = {}) {
  const fake = makeFakeBot();
  const deps: WebhookDeps = {
    bot: fake.bot,
    cafe: testCafe,
    adminChatId: ADMIN,
    providerTokens: { payme: "1:TEST:x", click: "1:LIVE:y" },
    appUrl: APP,
    ...over,
  };
  return { fake, deps };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

function adminMessage(keyboard: InlineKeyboard, text = "Yangi buyurtma\nVaqti: Imkon qadar tez", chatId = Number(ADMIN)): TgMessage {
  return { message_id: 500, chat: { id: chatId, type: "supergroup" }, date: 0, text, reply_markup: keyboard };
}

function press(data: string, message?: TgMessage): TgUpdate {
  const cb: TgCallbackQuery = { id: "cb1", from: { id: 1, first_name: "Egasi" }, data, message };
  return { update_id: 1, callback_query: cb };
}

const customerDMs = (fake: ReturnType<typeof setup>["fake"]) => fake.of("sendMessage").filter((c) => c.args[0] === ctx.uid);

describe("matnli xabarlar", () => {
  it("/start shaxsiy chatda menyu tugmasi bilan javob beradi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(
      { update_id: 1, message: { message_id: 1, chat: { id: 55, type: "private" }, from: { id: 55, first_name: "Ali" }, date: 0, text: "/start" } },
      deps,
    );
    const [call] = fake.of("sendMessage");
    expect(call?.args[0]).toBe(55);
    expect(String(call?.args[1])).toContain("Ali");
    expect((call?.args[2] as { reply_markup: InlineKeyboard }).reply_markup.inline_keyboard[0]?.[0]?.web_app?.url).toBe(APP);
  });

  it("manzil https bo'lmasa tugma qo'yilmaydi", async () => {
    const { fake, deps } = setup({ appUrl: "" });
    await handleUpdate(
      { update_id: 1, message: { message_id: 1, chat: { id: 55, type: "private" }, from: { id: 55, first_name: "Ali" }, date: 0, text: "/start@test_bot" } },
      deps,
    );
    expect((fake.of("sendMessage")[0]?.args[2] as { reply_markup?: unknown }).reply_markup).toBeUndefined();
  });

  it("/id shaxsiy chatda faqat foydalanuvchi ID'sini, guruhda chat ID'sini ham aytadi", async () => {
    const { fake, deps } = setup();
    await handleUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 55, type: "private" }, from: { id: 55, first_name: "A" }, date: 0, text: "/id" } }, deps);
    expect(String(fake.of("sendMessage")[0]?.args[1])).toContain("<code>55</code>");
    expect(String(fake.of("sendMessage")[0]?.args[1])).not.toContain("chatning");

    await handleUpdate({ update_id: 2, message: { message_id: 2, chat: { id: -100999, type: "supergroup" }, from: { id: 55, first_name: "A" }, date: 0, text: "/id@test_bot" } }, deps);
    expect(String(fake.of("sendMessage")[1]?.args[1])).toContain("<code>-100999</code>");
  });

  it("guruhdagi boshqa xabarlarga javob bermaydi", async () => {
    const { fake, deps } = setup();
    await handleUpdate({ update_id: 1, message: { message_id: 1, chat: { id: -100999, type: "supergroup" }, from: { id: 55, first_name: "A" }, date: 0, text: "/start" } }, deps);
    await handleUpdate({ update_id: 2, message: { message_id: 2, chat: { id: -100999, type: "supergroup" }, from: { id: 55, first_name: "A" }, date: 0, text: "salom" } }, deps);
    expect(fake.calls).toHaveLength(0);
  });

  it("boshqa matnga menyuni ochishni taklif qiladi", async () => {
    const { fake, deps } = setup();
    await handleUpdate({ update_id: 1, message: { message_id: 1, chat: { id: 55, type: "private" }, from: { id: 55, first_name: "A" }, date: 0, text: "narxlar qancha?" } }, deps);
    expect(String(fake.of("sendMessage")[0]?.args[1])).toContain("menyuni oching");
  });
});

describe("to'lovdan oldingi tekshiruv", () => {
  const q = (over: Partial<NonNullable<TgUpdate["pre_checkout_query"]>> = {}): TgUpdate => ({
    update_id: 1,
    pre_checkout_query: {
      id: "pq1",
      from: { id: 777, first_name: "Abdu" },
      currency: "UZS",
      total_amount: 5_400_000,
      invoice_payload: encodeInvoicePayload({ no: "K7F2", uid: 777, adminMsgId: 500, mode: "d", method: "payme" }),
      ...over,
    },
  });

  it("to'g'ri payload tasdiqlanadi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(q(), deps);
    expect(fake.of("answerPreCheckout")[0]?.args.slice(0, 2)).toEqual(["pq1", true]);
  });

  it("noto'g'ri valyuta yoki payload rad etiladi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(q({ currency: "USD" }), deps);
    await handleUpdate(q({ invoice_payload: "boshqa" }), deps);
    expect(fake.of("answerPreCheckout").map((c) => c.args[1])).toEqual([false, false]);
  });
});

describe("admin tugmalari", () => {
  it("'nop' tugmasi shunchaki javob beradi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(press("o:nop"), deps);
    expect(fake.of("answerCallback")).toHaveLength(1);
    expect(fake.calls).toHaveLength(1);
  });

  it("noma'lum ma'lumotga hech narsa o'zgarmaydi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(press("zzz", adminMessage(adminKeyboard("new", ctx))), deps);
    expect(fake.calls.map((c) => c.fn)).toEqual(["answerCallback"]);
  });

  it("boshqa chatdagi tugma bosilsa e'tiborga olinmaydi", async () => {
    const { fake, deps } = setup();
    const kb = adminKeyboard("new", ctx);
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(kb, "x", -100777)), deps);
    expect(fake.calls.map((c) => c.fn)).toEqual(["answerCallback"]);
    expect(fake.of("answerCallback")[0]?.args[1]).toBe("Ruxsat yo'q");
  });

  it("allaqachon bajarilgan amal ikkinchi marta mijozga xabar yubormaydi", async () => {
    const { fake, deps } = setup();
    // Xabar tugmalari allaqachon "accepted" holatida, lekin eski "ok" tugmasi bosildi
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("accepted", ctx))), deps);
    expect(fake.of("editReplyMarkup")).toHaveLength(0);
    expect(customerDMs(fake)).toHaveLength(0);
    expect(fake.of("answerCallback")[0]?.args[1]).toContain("allaqachon");
  });

  it("qabul qilish: tugmalar yangilanadi, mijozga taxminiy vaqt yoziladi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx))), deps);

    const edit = fake.of("editReplyMarkup")[0];
    expect(edit?.args.slice(0, 2)).toEqual([Number(ADMIN), 500]);
    expect(JSON.stringify(edit?.args[2])).toContain("Yo'lga chiqdi");

    const dm = customerDMs(fake)[0];
    expect(String(dm?.args[1])).toContain("qabul qilindi");
    expect(String(dm?.args[1])).toContain("40–60 daqiqa");
    expect(fake.of("answerCallback")[0]?.args[1]).toBe("✅ Qabul qilindi");
  });

  it("vaqtga buyurtma: mijozga belgilangan vaqt aytiladi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(
      press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx), "Buyurtma\n⏱ Vaqti: Ertaga, 14:00\nJami")),
      deps,
    );
    expect(String(customerDMs(fake)[0]?.args[1])).toContain("Ertaga, 14:00");
  });

  it("butun yo'l: qabul, yo'lga chiqdi, yetkazildi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx))), deps);
    await handleUpdate(press(encodeCb("go", ctx), adminMessage(adminKeyboard("accepted", ctx))), deps);
    await handleUpdate(press(encodeCb("dn", ctx), adminMessage(adminKeyboard("onway", ctx))), deps);
    const texts = customerDMs(fake).map((c) => String(c.args[1]));
    expect(texts[1]).toContain("yo'lda");
    expect(texts[2]).toContain("yakunlandi");
    // yakunda mijozga "Yana buyurtma berish" tugmasi beriladi
    expect(JSON.stringify(customerDMs(fake)[2]?.args[2])).toContain("Yana buyurtma berish");
    expect(JSON.stringify(customerDMs(fake)[1]?.args[2] ?? {})).not.toContain("web_app");
  });

  it("rad etish: to'langan buyurtmada pul qaytarilishi haqida aytiladi", async () => {
    const { fake, deps } = setup();
    const paidCtx: CbCtx = { ...ctx, pay: "mp" };
    await handleUpdate(press(encodeCb("no", paidCtx), adminMessage(adminKeyboard("new", paidCtx))), deps);
    expect(String(customerDMs(fake)[0]?.args[1])).toContain("pulni qaytarish");
    expect(JSON.stringify(fake.of("editReplyMarkup")[0]?.args[2])).toContain("Rad etildi");
  });

  it("olib ketish: 'Tayyor' xabari kafe manzilini aytadi", async () => {
    const { fake, deps } = setup();
    const p: CbCtx = { ...ctx, mode: "p" };
    await handleUpdate(press(encodeCb("go", p), adminMessage(adminKeyboard("accepted", p))), deps);
    expect(String(customerDMs(fake)[0]?.args[1])).toContain("Test manzil");
  });

  it("tugmalarni yangilab bo'lmasa mijozga xabar ketmaydi", async () => {
    const { fake, deps } = setup();
    fake.failOn("editReplyMarkup", new TelegramError("editMessageReplyMarkup", 500, "Internal"));
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx))), deps);
    expect(customerDMs(fake)).toHaveLength(0);
    expect(fake.of("answerCallback")[0]?.args[2]).toBe(true);
  });

  it("'message is not modified' xato emas", async () => {
    const { fake, deps } = setup();
    fake.failOn("editReplyMarkup", new TelegramError("editMessageReplyMarkup", 400, "Bad Request: message is not modified"));
    await handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx))), deps);
    expect(customerDMs(fake)).toHaveLength(1);
  });

  it("mijoz botni bloklagan bo'lsa ham xato chiqmaydi", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendMessage", new TelegramError("sendMessage", 403, "Forbidden: bot was blocked by the user"));
    await expect(handleUpdate(press(encodeCb("ok", ctx), adminMessage(adminKeyboard("new", ctx))), deps)).resolves.toBeUndefined();
    expect(fake.of("editReplyMarkup")).toHaveLength(1);
  });
});

describe("to'lov o'tdi", () => {
  const paid = (over: Partial<NonNullable<TgMessage["successful_payment"]>> = {}): TgUpdate => ({
    update_id: 9,
    message: {
      message_id: 70,
      chat: { id: 777, type: "private" },
      from: { id: 777, first_name: "Abdu" },
      date: 0,
      successful_payment: {
        currency: "UZS",
        total_amount: 6_200_000,
        invoice_payload: encodeInvoicePayload({ no: "K7F2", uid: 777, adminMsgId: 500, mode: "d", method: "payme" }),
        telegram_payment_charge_id: "t1",
        provider_payment_charge_id: "p1",
        ...over,
      },
    },
  });

  it("kafe xabari yangilanadi, kafega va mijozga to'lov xabari boradi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(paid(), deps);

    const edit = fake.of("editReplyMarkup")[0];
    expect(edit?.args.slice(0, 2)).toEqual([ADMIN, 500]);
    const kb = JSON.stringify(edit?.args[2]);
    expect(kb).toContain("Qabul qilish");
    expect(kb).toContain("Payme: to'langan");

    const [toAdmin, toCustomer] = fake.of("sendMessage");
    expect(toAdmin?.args[0]).toBe(ADMIN);
    expect(String(toAdmin?.args[1])).toContain("62 000 so'm");
    expect(String(toAdmin?.args[1])).toContain("SINOV REJIMI"); // payme tokeni TEST
    expect(JSON.stringify(toAdmin?.args[2])).toContain('"message_id":500');
    expect(toCustomer?.args[0]).toBe(777);
    expect(String(toCustomer?.args[1])).toContain("To'lov qabul qilindi");
  });

  it("noma'lum payload hech narsa qilmaydi", async () => {
    const { fake, deps } = setup();
    await handleUpdate(paid({ invoice_payload: "boshqa" }), deps);
    expect(fake.calls).toHaveLength(0);
  });

  it("kafega xabar yuborib bo'lmasa xato yuqoriga uzatiladi (Telegram qayta yuboradi)", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendMessage", new TelegramError("sendMessage", 500, "Internal"), (a) => a[0] === ADMIN);
    await expect(handleUpdate(paid(), deps)).rejects.toBeInstanceOf(TelegramError);
  });

  it("mijozga yozib bo'lmasa, baribir muvaffaqiyatli", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendMessage", new TelegramError("sendMessage", 403, "Forbidden"), (a) => a[0] === 777);
    await expect(handleUpdate(paid(), deps)).resolves.toBeUndefined();
  });
});
