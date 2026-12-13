import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderRequest } from "@/lib/api-types";
import { getSlotDays } from "@/lib/hours";
import { testCafe, testMenu, tashkent } from "@/lib/fixtures";
import { indexMenu } from "@/lib/pricing";
import type { CafeConfig } from "@/lib/types";
import { verifyCancel, type TgWebUser } from "./auth";
import { decodeCb, parseInvoicePayload } from "./order-message";
import { OrderError, newOrderNo, placeOrder, type OrderDeps } from "./place-order";
import { TelegramError } from "./telegram";
import type { InlineKeyboard, LabeledPrice, TgMessage } from "./tg-types";
import { makeFakeBot } from "./test-utils";

const USER: TgWebUser = { id: 777, first_name: "Abdu", username: "abdu" };
const ADMIN = "-1001234567";
const TOKEN = "123456:TEST-bot-token";
const NOW = tashkent(2026, 12, 14, 12, 0); // dushanba 12:00, kafe ochiq

const nearby = { lat: 41.315, lng: 69.245 }; // ~0.9 km: 1-pog'ona
const faraway = { lat: 41.5, lng: 69.5 }; // yetkazish hududidan tashqarida

function pickupReq(over: Partial<OrderRequest> = {}): OrderRequest {
  return {
    lines: [{ itemId: "latte", qty: 2, options: { size: "m" }, addons: ["syrup"] }], // 2 x 27 000 = 54 000
    mode: "pickup",
    name: "Abdu",
    phone: "+998 90 123 45 67",
    schedule: { type: "asap" },
    payment: "cash",
    ...over,
  };
}

function deliveryReq(over: Partial<OrderRequest> = {}): OrderRequest {
  return pickupReq({ mode: "delivery", address: { text: "Amir Temur ko'chasi 5" }, location: nearby, ...over });
}

function setup(over: Partial<OrderDeps> = {}) {
  const fake = makeFakeBot();
  const deps: OrderDeps = {
    bot: fake.bot,
    cafe: testCafe,
    menu: indexMenu(testMenu),
    adminChatId: ADMIN,
    botToken: TOKEN,
    providerTokens: { payme: "", click: "" },
    now: () => NOW,
    rand: () => 0, // buyurtma raqami doim "AAAA"
    ...over,
  };
  return { fake, deps };
}

async function rejectionOf(p: Promise<unknown>): Promise<OrderError> {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(OrderError);
  return e as OrderError;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("newOrderNo", () => {
  it("4 belgi, chalkashtiradigan harflarsiz", () => {
    for (let i = 0; i < 300; i++) expect(newOrderNo()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{4}$/);
    expect(newOrderNo(() => 0)).toBe("AAAA");
  });
});

describe("placeOrder: naqd pul", () => {
  it("olib ketish: kafega va mijozga xabar boradi", async () => {
    const { fake, deps } = setup();
    const res = await placeOrder(pickupReq(), USER, deps);

    expect(res).toEqual({ ok: true, orderNo: "AAAA", total: 54_000, adminMsgId: 500, dmAllowed: true });

    const [admin, customer] = fake.of("sendMessage");
    expect(admin?.args[0]).toBe(ADMIN);
    expect(String(admin?.args[1])).toContain("#AAAA");
    expect(String(admin?.args[1])).toContain("JAMI: 54 000 so'm");
    const opts = admin?.args[2] as { reply_markup: InlineKeyboard; disable_notification: boolean };
    expect(opts.disable_notification).toBe(false);
    const acts = opts.reply_markup.inline_keyboard.flat().map((b) => (b.callback_data ? decodeCb(b.callback_data)?.act : null));
    expect(acts).toContain("ok");
    expect(acts).toContain("no");
    expect(customer?.args[0]).toBe(USER.id);
    expect(String(customer?.args[1])).toContain("Buyurtmangiz yuborildi");
    expect(fake.of("createInvoiceLink")).toHaveLength(0);
    expect(fake.of("sendLocation")).toHaveLength(0);
  });

  it("yetkazish: narx masofaga qarab, joylashuv ham yuboriladi", async () => {
    const { fake, deps } = setup();
    const res = await placeOrder(deliveryReq(), USER, deps);
    expect(res.total).toBe(54_000 + 8_000);
    const loc = fake.of("sendLocation");
    expect(loc).toHaveLength(1);
    expect(loc[0]?.args.slice(0, 3)).toEqual([ADMIN, nearby.lat, nearby.lng]);
    expect(String(fake.of("sendMessage")[0]?.args[1])).toContain("Amir Temur ko'chasi 5");
  });

  it("mijoz yuborgan narxlarga ishonilmaydi: hisob menyudan olinadi", async () => {
    const { deps } = setup();
    const req = pickupReq({
      lines: [{ itemId: "latte", qty: 1, options: { size: "s" }, addons: [], price: 1, total: 1 } as never],
    });
    const res = await placeOrder(req, USER, deps);
    expect(res.total).toBe(20_000);
  });

  it("mijoz botni bloklagan bo'lsa ham buyurtma o'tadi (dmAllowed = false)", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendMessage", new TelegramError("sendMessage", 403, "Forbidden: bot was blocked by the user"), (a) => a[0] === USER.id);
    const res = await placeOrder(pickupReq(), USER, deps);
    expect(res).toMatchObject({ ok: true, dmAllowed: false });
  });

  it("kafe chatiga yetmasa, mijozga 'qabul qilindi' deyilmaydi", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendMessage", new TelegramError("sendMessage", 400, "Bad Request: chat not found"), (a) => a[0] === ADMIN);
    const err = await rejectionOf(placeOrder(pickupReq(), USER, deps));
    expect(err).toMatchObject({ code: "admin_unreachable", status: 502 });
    expect(fake.of("sendMessage").filter((c) => c.args[0] === USER.id)).toHaveLength(0);
  });

  it("joylashuv xabari yuborilmasa ham buyurtma o'tadi", async () => {
    const { fake, deps } = setup();
    fake.failOn("sendLocation", new TelegramError("sendLocation", 400, "oops"));
    await expect(placeOrder(deliveryReq(), USER, deps)).resolves.toMatchObject({ ok: true });
  });
});

describe("placeOrder: tekshiruvlar", () => {
  const cases: Array<[string, () => OrderRequest, string, number?]> = [
    ["bo'sh savat", () => pickupReq({ lines: [] }), "empty"],
    ["noma'lum taom", () => pickupReq({ lines: [{ itemId: "nope", qty: 1, options: {}, addons: [] }] }), "unknown_item"],
    ["tugagan taom", () => pickupReq({ lines: [{ itemId: "gone", qty: 1, options: {}, addons: [] }] }), "sold_out"],
    ["majburiy variant tanlanmagan", () => pickupReq({ lines: [{ itemId: "latte", qty: 1, options: {}, addons: [] }] }), "missing_option"],
    ["noto'g'ri telefon", () => pickupReq({ phone: "12345" }), "bad_phone"],
    ["yetkazishda manzil yo'q", () => deliveryReq({ address: undefined }), "no_address"],
    ["yetkazishda joylashuv yo'q", () => deliveryReq({ location: undefined }), "no_location"],
    ["hududdan tashqari", () => deliveryReq({ location: faraway }), "out_of_zone"],
    ["minimal summadan kam", () => deliveryReq({ lines: [{ itemId: "water", qty: 2, options: {}, addons: [] }] }), "min_order"],
    ["oldindan buyurtma kerak (tort)", () => pickupReq({ lines: [{ itemId: "cake", qty: 1, options: { weight: "1" }, addons: [] }] }), "needs_lead"],
    ["o'tib ketgan vaqt", () => pickupReq({ schedule: { type: "time", at: NOW - 60_000 } }), "bad_time"],
    ["juda yaqin vaqt", () => pickupReq({ schedule: { type: "time", at: NOW + 5 * 60_000 } }), "bad_time"],
    ["to'lov tokeni yo'q", () => pickupReq({ payment: "payme" }), "payment_unavailable"],
  ];

  it.each(cases)("%s", async (_name, make, code) => {
    const { fake, deps } = setup();
    const err = await rejectionOf(placeOrder(make(), USER, deps));
    expect(err.code).toBe(code);
    expect(err.status).toBe(422);
    expect(err.message.length).toBeGreaterThan(5);
    // Rad etilgan buyurtma uchun hech kimga xabar ketmaydi
    expect(fake.calls).toHaveLength(0);
  });

  it("kafe yopiq bo'lsa darhol buyurtma qabul qilinmaydi", async () => {
    const { fake, deps } = setup({ now: () => tashkent(2026, 12, 12, 12, 0) }); // shanba
    const err = await rejectionOf(placeOrder(pickupReq(), USER, deps));
    expect(err.code).toBe("closed");
    expect(fake.calls).toHaveLength(0);
  });

  it("yopilishga oz qolganda darhol buyurtma qabul qilinmaydi", async () => {
    const { deps } = setup({ now: () => tashkent(2026, 12, 14, 21, 45) });
    expect((await rejectionOf(placeOrder(pickupReq(), USER, deps))).code).toBe("closed");
  });

  it("sozlanmagan bo'lsa 503", async () => {
    for (const over of [{ adminChatId: "" }, { botToken: "" }]) {
      const { deps } = setup(over);
      const err = await rejectionOf(placeOrder(pickupReq(), USER, deps));
      expect(err).toMatchObject({ code: "not_configured", status: 503 });
    }
  });

  it("o'chirilgan rejim rad etiladi", async () => {
    const off: CafeConfig = { ...testCafe, delivery: { ...testCafe.delivery, enabled: false } };
    const { deps } = setup({ cafe: off });
    expect((await rejectionOf(placeOrder(deliveryReq(), USER, deps))).code).toBe("mode_disabled");
    const off2: CafeConfig = { ...testCafe, pickup: { ...testCafe.pickup, enabled: false } };
    const { deps: deps2 } = setup({ cafe: off2 });
    expect((await rejectionOf(placeOrder(pickupReq(), USER, deps2))).code).toBe("mode_disabled");
  });
});

describe("placeOrder: vaqtga buyurtma", () => {
  it("ruxsat etilgan vaqt qabul qilinadi va kafe xabarida ko'rinadi", async () => {
    const { fake, deps } = setup();
    const slot = getSlotDays(testCafe, NOW, 0)[1]?.slots[0]; // ertangi birinchi vaqt
    expect(slot).toBeDefined();
    const res = await placeOrder(pickupReq({ schedule: { type: "time", at: slot!.ms } }), USER, deps);
    expect(res.ok).toBe(true);
    expect(String(fake.of("sendMessage")[0]?.args[1])).toContain("Ertaga, 09:00");
  });

  it("tort uchun yetarlicha oldindan: ertangi kun qabul qilinadi, bugun emas", async () => {
    const { deps } = setup();
    const cake = [{ itemId: "cake", qty: 1, options: { weight: "1" }, addons: [] }];
    const days = getSlotDays(testCafe, NOW, 1440);
    expect(days[0]?.dayOffset).toBeGreaterThanOrEqual(1);
    const ok = days[0]!.slots[0]!.ms;
    await expect(placeOrder(pickupReq({ lines: cake, schedule: { type: "time", at: ok } }), USER, deps)).resolves.toMatchObject({ ok: true });
    const err = await rejectionOf(placeOrder(pickupReq({ lines: cake, schedule: { type: "time", at: NOW + 3 * 3600_000 } }), USER, deps));
    expect(err.code).toBe("bad_time");
  });
});

describe("placeOrder: karta bilan to'lov", () => {
  const providerTokens = { payme: "398062629:TEST:abc", click: "398062629:LIVE:def" };

  it("kafe xabari jim va 'kutilmoqda'; invoice summalari tiyinda; imzolangan bekor kaliti", async () => {
    const { fake, deps } = setup({ providerTokens });
    const res = await placeOrder(deliveryReq({ payment: "payme" }), USER, deps);

    expect(res).toMatchObject({ ok: true, orderNo: "AAAA", total: 62_000, invoiceUrl: "https://t.me/$fake-invoice", adminMsgId: 500, dmAllowed: true });
    expect(verifyCancel(TOKEN, "AAAA", USER.id, 500, res.cancelToken ?? "")).toBe(true);

    const adminCall = fake.of("sendMessage")[0];
    expect(adminCall?.args[0]).toBe(ADMIN);
    const opts = adminCall?.args[2] as { reply_markup: InlineKeyboard; disable_notification: boolean };
    expect(opts.disable_notification).toBe(true);
    // To'lov kelguncha amal tugmalari yo'q
    expect(opts.reply_markup.inline_keyboard.flat().some((b) => b.callback_data && decodeCb(b.callback_data))).toBe(false);
    expect(String(adminCall?.args[1])).toContain("SINOV REJIMI");

    // Mijozga hali "qabul qilindi" xabari yuborilmaydi
    expect(fake.of("sendMessage").filter((c) => c.args[0] === USER.id)).toHaveLength(0);

    const invoice = fake.of("createInvoiceLink")[0]?.args[0] as {
      payload: string;
      currency: string;
      provider_token: string;
      prices: LabeledPrice[];
    };
    expect(invoice.currency).toBe("UZS");
    expect(invoice.provider_token).toBe(providerTokens.payme);
    expect(invoice.prices.reduce((n, p) => n + p.amount, 0)).toBe(62_000 * 100);
    expect(invoice.prices.at(-1)).toEqual({ label: "Yetkazib berish", amount: 8_000 * 100 });
    expect(invoice.prices.every((p) => p.label.length <= 64)).toBe(true);
    expect(parseInvoicePayload(invoice.payload)).toEqual({ no: "AAAA", uid: USER.id, adminMsgId: 500, mode: "d", method: "payme" });
  });

  it("Click: jonli token sinov belgisiz", async () => {
    const { fake, deps } = setup({ providerTokens });
    await placeOrder(pickupReq({ payment: "click" }), USER, deps);
    expect(String(fake.of("sendMessage")[0]?.args[1])).not.toContain("SINOV");
    const invoice = fake.of("createInvoiceLink")[0]?.args[0] as { provider_token: string; payload: string };
    expect(invoice.provider_token).toBe(providerTokens.click);
    expect(parseInvoicePayload(invoice.payload)?.method).toBe("click");
  });

  it("12 tadan ko'p qator bo'lsa invoice bitta qatorga jamlanadi, summa o'zgarmaydi", async () => {
    const big: CafeConfig = { ...testCafe, limits: { maxLines: 30, maxQtyPerLine: 20, maxTotalQty: 60 } };
    const lines = Array.from({ length: 14 }, (_, i) => ({
      itemId: "latte",
      qty: 1,
      options: { size: i % 2 ? "s" : "m" },
      addons: i % 3 === 0 ? ["syrup"] : [],
    }));
    const { fake, deps } = setup({ cafe: big, providerTokens });
    const res = await placeOrder(pickupReq({ lines, payment: "payme" }), USER, deps);
    const invoice = fake.of("createInvoiceLink")[0]?.args[0] as { prices: LabeledPrice[] };
    expect(invoice.prices).toHaveLength(1);
    expect(invoice.prices[0]?.label).toContain("14 ta mahsulot");
    expect(invoice.prices[0]?.amount).toBe(res.total * 100);
  });

  it("invoice yaratilmasa: kafe xabari 'to'lov amalga oshmadi'ga o'tadi, mijozga xato qaytadi", async () => {
    const { fake, deps } = setup({ providerTokens });
    fake.failOn("createInvoiceLink", new TelegramError("createInvoiceLink", 400, "PAYMENT_PROVIDER_INVALID"));
    const err = await rejectionOf(placeOrder(pickupReq({ payment: "payme" }), USER, deps));
    expect(err).toMatchObject({ code: "invoice_failed", status: 502 });
    // catch ichidagi editReplyMarkup'ni kutib olish uchun mikro-navbat
    await Promise.resolve();
    const edit = fake.of("editReplyMarkup")[0];
    expect(edit?.args.slice(0, 2)).toEqual([ADMIN, 500]);
    expect(JSON.stringify(edit?.args[2])).toContain("To'lov amalga oshmadi");
  });

  it("mijoz botni ishga tushirmagan bo'lsa dmAllowed = false", async () => {
    const { fake, deps } = setup({ providerTokens });
    fake.failOn("sendChatAction", new TelegramError("sendChatAction", 403, "Forbidden: bot can't initiate conversation with a user"));
    const res = await placeOrder(pickupReq({ payment: "click" }), USER, deps);
    expect(res.dmAllowed).toBe(false);
    expect(res.invoiceUrl).toBeDefined();
  });
});

describe("placeOrder: kafe xabari uchun TgMessage turi", () => {
  it("fake bot to'g'ri message_id berib boradi", async () => {
    const { fake } = setup();
    const a: TgMessage = await fake.bot.sendMessage(1, "x");
    const b: TgMessage = await fake.bot.sendMessage(1, "y");
    expect(b.message_id).toBe(a.message_id + 1);
  });
});
