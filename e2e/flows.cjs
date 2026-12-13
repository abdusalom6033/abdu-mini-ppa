// E2E: haqiqiy production server (next start) + soxta Telegram + Playwright brauzeri.
// Faqat Claude sessiyalari uchun (kafe egasi ishlatmaydi). Ishga tushirish:
//   npm run build && node e2e/flows.cjs
// Tekshiradi: API xavfsizligi, buyurtma qoidalari, admin tugmalari, karta to'lovi, to'liq mijoz yo'li.
const assert = require("node:assert/strict");
const { startStack, openApp, launch, BASE, BOT_TOKEN, ADMIN_CHAT_ID, signInitData, webhookSecret } = require("./harness.cjs");

const USER = { id: 777001, first_name: "Abdu", last_name: "Test", username: "abdu_test" };
const PAYME_TOKEN = "398062629:TEST:e2e";
const NEAR = { lat: 41.3155, lng: 69.2455 }; // kafedan ~0.8 km (soxta GPS ham shu joyni beradi)
const FAR = { lat: 41.45, lng: 69.24 }; // ~15 km

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let stack;
let browser;
const results = [];

async function test(name, fn) {
  stack.mock.clear();
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n      ${String(e && e.stack ? e.stack : e).split("\n").slice(0, 14).join("\n      ")}`);
  }
}

async function until(fn, label, ms = 8000) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`Kutilgan holat bo'lmadi: ${label}`);
    await sleep(60);
  }
}

// ------------------------------------------------------------------ yordamchilar (server)

const authHeaders = (user = USER, authDate) => ({
  authorization: `tma ${signInitData(user, authDate)}`,
  "content-type": "application/json",
});

async function postOrder(body, headers = authHeaders()) {
  const res = await fetch(`${BASE}/api/orders`, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function postWebhook(update, secret = webhookSecret()) {
  const headers = { "content-type": "application/json" };
  if (secret !== null) headers["x-telegram-bot-api-secret-token"] = secret;
  const res = await fetch(`${BASE}/api/telegram`, { method: "POST", headers, body: typeof update === "string" ? update : JSON.stringify(update) });
  return res.status;
}

const getJson = async (path) => {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, json: await res.json().catch(() => null) };
};

const line = (itemId, qty = 1, options = {}, addons = []) => ({ itemId, qty, options, addons });

/** Toshkent vaqti bilan `daysAhead` kundan keyingi hh:mm (ms) */
function slotAt(daysAhead, hh = 15, mm = 0) {
  const t = new Date(Date.now() + 5 * 3600_000);
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + daysAhead, hh - 5, mm);
}

const pickupOrder = (over = {}) => ({
  lines: [line("tiramisu", 2)],
  mode: "pickup",
  name: "Abdu Test",
  phone: "+998901234567",
  schedule: { type: "time", at: slotAt(1) },
  payment: "cash",
  ...over,
});
const deliveryOrder = (over = {}) => pickupOrder({ mode: "delivery", address: { text: "Amir Temur ko'chasi 5" }, location: NEAR, ...over });

const msgsTo = (chatId) => stack.mock.of("sendMessage").filter((c) => String(c.params.chat_id) === String(chatId));
const adminOrders = () => msgsTo(ADMIN_CHAT_ID).filter((c) => /Yangi buyurtma/.test(c.params.text));
const plain = (html) => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const buttons = (markup) => (markup ? markup.inline_keyboard.flat() : []);
const labels = (markup) => buttons(markup).map((b) => b.text);
const cbOf = (markup, text) => buttons(markup).find((b) => b.text.includes(text))?.callback_data;

function callbackUpdate(orderCall, data, { chatId = ADMIN_CHAT_ID, markup } = {}) {
  return {
    update_id: 1,
    callback_query: {
      id: `cb${Math.random().toString(36).slice(2)}`,
      from: { id: 555, first_name: "Admin" },
      data,
      message: {
        message_id: orderCall.result.message_id,
        date: 0,
        chat: { id: Number(chatId), type: "supergroup" },
        text: plain(orderCall.params.text),
        reply_markup: markup ?? orderCall.params.reply_markup,
      },
    },
  };
}

// ------------------------------------------------------------------ yordamchilar (brauzer)

const EXPECTED_CONSOLE = /Failed to load resource/;

async function boot(opts = {}) {
  const { context, page, errors } = await openApp(browser, opts);
  if (opts.setup) await opts.setup(page);
  await page.goto(BASE);
  await page.waitForSelector("input[type=search]");
  return {
    page,
    context,
    async finish() {
      const bad = errors.filter((e) => !EXPECTED_CONSOLE.test(e));
      await context.close();
      assert.deepEqual(bad, [], "Sahifada kutilmagan xatolar bor");
    },
  };
}

async function addFromCard(page, name, times = 1) {
  await page.getByRole("button", { name: `${name}: savatga qo'shish` }).first().click();
  for (let i = 1; i < times; i++) await page.getByRole("button", { name: `${name}: ko'paytirish` }).first().click();
}

async function openCheckout(page) {
  await page.getByRole("button", { name: /^Savat/ }).first().click();
  await page.getByRole("button", { name: /Rasmiylashtirish/ }).click();
  await page.getByRole("heading", { name: "Buyurtma", exact: true }).waitFor();
}

async function pickMyLocation(page) {
  await page.getByRole("button", { name: /Xaritadan joyni belgilang/ }).click();
  await page.getByRole("button", { name: "Mening joylashuvim" }).click();
  await page.getByText(/0\.8 km/).first().waitFor(); // GPS qo'llanganini kutamiz
  await page.getByRole("button", { name: "Shu joyni tanlash" }).click();
}

/** Telefonni yozib, klaviaturadagi "Tayyor" tugmasini bosadi (pastdagi tugma qaytib chiqadi) */
async function fillPhone(page, value) {
  const phone = page.getByLabel("Telefon raqamingiz");
  await phone.fill(value);
  await phone.press("Enter");
}

async function fillDelivery(page) {
  await pickMyLocation(page);
  await page.getByLabel("Manzil", { exact: true }).fill("Amir Temur ko'chasi 5");
  await fillPhone(page, "901234567");
}

const submitButton = (page) => page.getByRole("button", { name: /^(Buyurtma berish|To'lash)/ });
const storage = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

// ------------------------------------------------------------------ 1) server: ochiq API

async function serverTests() {
  console.log("\nServer: health, config, xavfsizlik");

  await test("/api/health: sozlamalar holati bor, maxfiy qiymatlar yo'q", async () => {
    const res = await fetch(`${BASE}/api/health`);
    const text = await res.text();
    assert.equal(res.status, 200);
    const body = JSON.parse(text);
    assert.equal(body.ok, true);
    assert.deepEqual(
      { ...body.configured },
      { botToken: true, adminChatId: true, setupKey: true, appUrl: true, payme: true, click: false, ordersEnabled: true },
    );
    for (const secret of [BOT_TOKEN, PAYME_TOKEN, "e2e-setup-key", ADMIN_CHAT_ID]) {
      assert.ok(!text.includes(secret), "health javobida maxfiy qiymat ko'rinib qoldi");
    }
  });

  await test("/api/health?key=...: noto'g'ri kalit rad etiladi, to'g'ri kalit Telegram'ni tekshiradi", async () => {
    assert.equal((await getJson("/api/health?key=wrong")).status, 401);
    const ok = await getJson("/api/health?key=e2e-setup-key");
    assert.equal(ok.status, 200);
    assert.equal(ok.json.telegram.bot.username, "sweet_cakesdd_bot");
    assert.equal(ok.json.telegram.adminChat.reachable, true);
    const ping = await getJson("/api/health?key=e2e-setup-key&action=ping");
    assert.equal(ping.json.telegram.ping.sent, true);
    assert.match(msgsTo(ADMIN_CHAT_ID).at(-1).params.text, /Aloqa tekshirildi/);
    const inv = await getJson("/api/health?key=e2e-setup-key&action=invoice&method=payme");
    assert.equal(inv.json.telegram.invoice.ok, true);
    assert.equal(inv.json.telegram.invoice.testMode, true);
    const click = await getJson("/api/health?key=e2e-setup-key&action=invoice&method=click");
    assert.match(click.json.telegram.invoice.error, /kiritilmagan/);
  });

  await test("/api/health?action=setup: webhook to'g'ri manzil va maxfiy so'z bilan o'rnatiladi", async () => {
    const res = await getJson("/api/health?key=e2e-setup-key&action=setup");
    assert.equal(res.status, 200);
    assert.ok(res.json.telegram.setup.every((s) => s.ok), JSON.stringify(res.json.telegram.setup));
    const hook = stack.mock.of("setWebhook").at(-1);
    assert.equal(hook.params.url, `${BASE}/api/telegram`);
    assert.equal(hook.params.secret_token, webhookSecret());
    assert.deepEqual(hook.params.allowed_updates, ["message", "callback_query", "pre_checkout_query"]);
    assert.ok(stack.mock.of("setMyCommands").length === 1 && stack.mock.of("setChatMenuButton").length === 1);
    const menu = stack.mock.of("setChatMenuButton").at(-1).params.menu_button;
    assert.equal(menu.web_app.url, BASE);
  });

  await test("/api/config: server vaqti va to'lov usullari", async () => {
    const { status, json } = await getJson("/api/config");
    assert.equal(status, 200);
    assert.deepEqual(json.payments, { cash: true, payme: true, click: false });
    assert.equal(json.ordersEnabled, true);
    assert.ok(Math.abs(json.now - Date.now()) < 5000);
  });

  console.log("\nServer: buyurtma API (kirish va qoidalar)");

  await test("/api/orders: tasdiqlanmagan so'rovlar rad etiladi", async () => {
    const body = pickupOrder();
    const none = await postOrder(body, { "content-type": "application/json" });
    assert.equal(none.status, 401);
    assert.equal(none.json.code, "auth_missing");
    const garbage = await postOrder(body, { authorization: "tma qwerty", "content-type": "application/json" });
    assert.equal(garbage.status, 401);
    const good = signInitData(USER);
    const tampered = good.replace(/hash=[0-9a-f]{4}/, "hash=0000");
    const bad = await postOrder(body, { authorization: `tma ${tampered}`, "content-type": "application/json" });
    assert.equal(bad.status, 401);
    assert.equal(bad.json.code, "auth_bad_hash");
    const old = await postOrder(body, authHeaders(USER, Math.floor(Date.now() / 1000) - 3 * 86400));
    assert.equal(old.status, 401);
    assert.equal(old.json.code, "auth_expired");
    assert.equal(stack.mock.of("sendMessage").length, 0, "rad etilgan so'rov Telegram'ga xabar yubordi");
  });

  await test("/api/orders: noto'g'ri tana (JSON emas, maydonlar yetishmaydi, juda katta)", async () => {
    assert.equal((await postOrder("{not json")).status, 400);
    assert.equal((await postOrder({})).status, 400);
    assert.equal((await postOrder({ ...pickupOrder(), lines: [] })).status, 400);
    assert.equal((await postOrder({ ...pickupOrder(), name: "A" })).status, 400);
    const huge = await postOrder({ ...pickupOrder(), comment: "x".repeat(40_000) });
    assert.equal(huge.status, 413);
    assert.equal(stack.mock.of("sendMessage").length, 0);
  });

  await test("/api/orders: biznes qoidalari (hudud, minimal summa, vaqt, to'lov, telefon)", async () => {
    const cases = [
      ["noma'lum taom", pickupOrder({ lines: [line("no-such-item", 1)] }), 422],
      ["hududdan tashqari", deliveryOrder({ location: FAR }), 422, "out_of_zone"],
      ["minimal summa", deliveryOrder({ lines: [line("croissant", 1)] }), 422, "min_order"],
      ["yetkazishda joy yo'q", deliveryOrder({ location: undefined }), 422, "no_location"],
      ["yetkazishda manzil yo'q", deliveryOrder({ address: undefined }), 422, "no_address"],
      ["tortni darrov", pickupOrder({ lines: [line("medovik", 1, { weight: "1" })], schedule: { type: "asap" } }), 422, "needs_lead"],
      ["tort 24 soatdan kam oldin", pickupOrder({ lines: [line("medovik", 1, { weight: "1" })], schedule: { type: "time", at: slotAt(1, 9) } }), 422, "bad_time"],
      ["o'tgan vaqt", pickupOrder({ schedule: { type: "time", at: Date.now() - 3600_000 } }), 422, "bad_time"],
      ["Click yoqilmagan", pickupOrder({ payment: "click" }), 422, "payment_unavailable"],
      ["noto'g'ri telefon", pickupOrder({ phone: "12345" }), 422, "bad_phone"],
      ["o'lcham tanlanmagan", pickupOrder({ lines: [line("medovik", 1, {})], schedule: { type: "time", at: slotAt(2) } }), 422],
    ];
    for (const [label, body, status, code] of cases) {
      const res = await postOrder(body);
      assert.equal(res.status, status, `${label}: status ${res.status} ${JSON.stringify(res.json)}`);
      assert.equal(res.json.ok, false, label);
      if (code) assert.equal(res.json.code, code, `${label}: ${JSON.stringify(res.json)}`);
      assert.ok(typeof res.json.message === "string" && res.json.message.length > 5, `${label}: xabar yo'q`);
    }
    assert.equal(stack.mock.of("sendMessage").length, 0, "rad etilgan buyurtma kafega yetib bordi");
  });

  await test("/api/orders: narxni server hisoblaydi (mijoz narx yubora olmaydi)", async () => {
    const body = { ...deliveryOrder({ lines: [line("medovik", 1, { weight: "2" }, ["text"])], schedule: { type: "time", at: slotAt(2) } }), total: 1, price: 1, deliveryFee: 0 };
    const res = await postOrder(body);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    // Medovik 180 000 + 2 kg (+180 000) + yozuv (15 000); 250 000 dan oshgani uchun yetkazish bepul
    assert.equal(res.json.total, 375_000);
    assert.match(adminOrders()[0].params.text, /Yetkazish \(0\.8 km\): bepul/);
    assert.match(res.json.orderNo, /^[A-HJ-NP-Z2-9]{4}$/);
    assert.equal(res.json.dmAllowed, true);
  });

  await test("/api/orders: olib ketish, naqd. Kafega xabar + tugmalar, mijozga qabul xabari", async () => {
    const res = await postOrder(pickupOrder({ comment: "<b>shirin</b> bo'lsin" }));
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.total, 72_000);
    const [order] = adminOrders();
    assert.ok(order, "kafe chatiga xabar yuborilmadi");
    const text = order.params.text;
    assert.match(text, new RegExp(`#${res.json.orderNo}`));
    assert.match(text, /Olib ketish/);
    assert.match(text, /2 × Tiramisu — 72 000 so'm/);
    assert.match(text, /JAMI: 72 000 so'm/);
    assert.match(text, /\+998 90 123 45 67/);
    assert.ok(!text.includes("<b>shirin</b>"), "izoh HTML'dan tozalanmadi");
    assert.match(text, /&lt;b&gt;shirin&lt;\/b&gt;/);
    assert.ok(!order.params.disable_notification, "naqd buyurtma ovozli kelishi kerak");
    assert.deepEqual(labels(order.params.reply_markup), ["🆕 Yangi", "💵 Naqd pul", "✅ Qabul qilish", "❌ Rad etish"]);
    assert.equal(cbOf(order.params.reply_markup, "Qabul"), `o:ok:p:c:${USER.id}:${res.json.orderNo}`);
    assert.equal(stack.mock.of("sendLocation").length, 0, "olib ketishda joylashuv yuborilmasligi kerak");
    const dm = msgsTo(USER.id);
    assert.equal(dm.length, 1);
    assert.match(dm[0].params.text, /Buyurtmangiz yuborildi/);
  });

  await test("/api/orders: mijoz botni bloklagan bo'lsa buyurtma baribir o'tadi (dmAllowed=false)", async () => {
    stack.mock.failNext("sendMessage", { chatId: USER.id, code: 403, description: "Forbidden: bot can't initiate conversation with a user" });
    const res = await postOrder(pickupOrder());
    assert.equal(res.status, 200);
    assert.equal(res.json.dmAllowed, false);
    assert.equal(adminOrders().length, 1);
  });

  await test("/api/orders: kafe chatiga yuborib bo'lmasa, mijozga muvaffaqiyat DEMAYDI", async () => {
    stack.mock.failNext("sendMessage", { chatId: ADMIN_CHAT_ID, code: 400, description: "Bad Request: chat not found" });
    const res = await postOrder(pickupOrder());
    assert.equal(res.status, 502);
    assert.equal(res.json.code, "admin_unreachable");
    assert.ok(!JSON.stringify(res.json).includes(BOT_TOKEN));
    assert.equal(msgsTo(USER.id).length, 0, "kafega yetmagan buyurtma uchun mijozga xabar ketdi");
  });

  await test("/api/orders: yetkazib berish. Xarita nuqtasi kafega yuboriladi", async () => {
    const res = await postOrder(deliveryOrder({ address: { text: "Amir Temur 5", entrance: "2-kirish", landmark: "Bank yonida" } }));
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.total, 80_000); // 72 000 + 8 000
    const text = adminOrders()[0].params.text;
    assert.match(text, /Yetkazib berish/);
    assert.match(text, /Amir Temur 5/);
    assert.match(text, /2-kirish/);
    assert.match(text, /Mo'ljal: Bank yonida/);
    assert.match(text, /Yetkazish \(0\.8 km\): 8 000 so'm/);
    assert.match(text, /google\.com\/maps\?q=41\.315500,69\.245500/);
    const loc = await until(() => stack.mock.of("sendLocation")[0], "sendLocation");
    assert.equal(String(loc.params.chat_id), ADMIN_CHAT_ID);
    assert.equal(loc.params.latitude, NEAR.lat);
    assert.equal(loc.params.longitude, NEAR.lng);
    assert.equal(loc.params.reply_parameters.message_id, adminOrders()[0].result.message_id);
  });

  await test("/api/orders: katta buyurtmada bepul yetkazish (250 000 dan)", async () => {
    const res = await postOrder(deliveryOrder({ lines: [line("tiramisu", 7)] })); // 252 000
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.total, 252_000);
    assert.match(adminOrders()[0].params.text, /Yetkazish \(0\.8 km\): bepul/);
  });

  console.log("\nServer: karta to'lovi (Payme) va to'lov webhook'i");

  await test("karta: invoice yaratiladi, kafe xabari ovozsiz va tugmasiz; to'lovdan keyin tugmalar chiqadi", async () => {
    const res = await postOrder(deliveryOrder({ payment: "payme" }));
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.match(res.json.invoiceUrl, /^https:\/\/t\.me\/\$mock-invoice-/);
    assert.ok(res.json.cancelToken && res.json.adminMsgId);
    const no = res.json.orderNo;

    const inv = stack.mock.of("createInvoiceLink")[0].params;
    assert.equal(inv.currency, "UZS");
    assert.equal(inv.provider_token, PAYME_TOKEN);
    assert.equal(inv.payload, `i:${no}:${USER.id}:${res.json.adminMsgId}:d:m`);
    assert.equal(inv.prices.reduce((s, p) => s + p.amount, 0), res.json.total * 100);
    assert.ok(inv.prices.some((p) => p.label === "Yetkazib berish" && p.amount === 800_000));
    assert.ok(inv.title.includes(no));

    const order = adminOrders()[0];
    assert.equal(order.params.disable_notification, true);
    assert.deepEqual(labels(order.params.reply_markup), ["⏳ Payme: to'lov kutilmoqda"]);
    assert.match(order.params.text, /SINOV REJIMI/);
    assert.equal(stack.mock.of("sendChatAction").length, 1);
    assert.equal(msgsTo(USER.id).length, 0, "to'lovdan oldin qabul xabari yuborilmasligi kerak");

    // Telegram to'lovdan oldin so'rov yuboradi
    assert.equal(await postWebhook({ update_id: 2, pre_checkout_query: { id: "pc1", from: USER, currency: "UZS", total_amount: res.json.total * 100, invoice_payload: inv.payload } }), 200);
    assert.deepEqual(stack.mock.of("answerPreCheckoutQuery").at(-1).params.ok, true);
    assert.equal(await postWebhook({ update_id: 3, pre_checkout_query: { id: "pc2", from: USER, currency: "UZS", total_amount: 1, invoice_payload: "boshqa" } }), 200);
    assert.equal(stack.mock.of("answerPreCheckoutQuery").at(-1).params.ok, false);
    assert.equal(await postWebhook({ update_id: 4, pre_checkout_query: { id: "pc3", from: USER, currency: "USD", total_amount: 1, invoice_payload: inv.payload } }), 200);
    assert.equal(stack.mock.of("answerPreCheckoutQuery").at(-1).params.ok, false, "UZS bo'lmagan valyuta rad etilishi kerak");

    stack.mock.clear();
    const paid = {
      update_id: 5,
      message: {
        message_id: 9,
        date: 0,
        from: USER,
        chat: { id: USER.id, type: "private" },
        successful_payment: { currency: "UZS", total_amount: res.json.total * 100, invoice_payload: inv.payload, telegram_payment_charge_id: "tg1", provider_payment_charge_id: "pv1" },
      },
    };
    assert.equal(await postWebhook(paid), 200);
    const edit = stack.mock.of("editMessageReplyMarkup").at(-1).params;
    assert.equal(edit.message_id, res.json.adminMsgId);
    assert.equal(String(edit.chat_id), ADMIN_CHAT_ID);
    assert.deepEqual(labels(edit.reply_markup), ["🆕 Yangi", "✅ Payme: to'langan", "✅ Qabul qilish", "❌ Rad etish"]);
    assert.equal(cbOf(edit.reply_markup, "Qabul"), `o:ok:d:mp:${USER.id}:${no}`);
    assert.match(msgsTo(ADMIN_CHAT_ID).at(-1).params.text, /To'lov qabul qilindi.*SINOV REJIMI/s);
    assert.match(msgsTo(USER.id).at(-1).params.text, /To'lov qabul qilindi/);

    // Rad etilsa mijozga pul qaytarilishi haqida aytiladi
    stack.mock.clear();
    const reject = callbackUpdate(
      { ...order, params: { ...order.params, reply_markup: edit.reply_markup } },
      cbOf(edit.reply_markup, "Rad"),
    );
    assert.equal(await postWebhook(reject), 200);
    assert.match(msgsTo(USER.id).at(-1).params.text, /qabul qilinmadi[\s\S]*pulni qaytarish/);
  });

  await test("webhook: to'lov xabari kafega yetmasa 500 qaytadi (Telegram qayta yuboradi)", async () => {
    const res = await postOrder(pickupOrder({ payment: "payme" }));
    assert.equal(res.status, 200);
    const payload = stack.mock.of("createInvoiceLink")[0].params.payload;
    stack.mock.failNext("sendMessage", { chatId: ADMIN_CHAT_ID, code: 500, description: "Internal Server Error" });
    const status = await postWebhook({
      update_id: 6,
      message: {
        message_id: 10,
        date: 0,
        from: USER,
        chat: { id: USER.id, type: "private" },
        successful_payment: { currency: "UZS", total_amount: 7_200_000, invoice_payload: payload, telegram_payment_charge_id: "a", provider_payment_charge_id: "b" },
      },
    });
    assert.equal(status, 500);
  });

  await test("/api/orders/cancel: faqat o'z imzosi bilan; tugma 'To'lov amalga oshmadi' bo'ladi", async () => {
    const res = await postOrder(pickupOrder({ payment: "payme" }));
    const cancel = (body, headers = authHeaders()) =>
      fetch(`${BASE}/api/orders/cancel`, { method: "POST", headers, body: JSON.stringify(body) });
    const ok = { orderNo: res.json.orderNo, adminMsgId: res.json.adminMsgId, token: res.json.cancelToken };
    assert.equal((await cancel(ok, { "content-type": "application/json" })).status, 401);
    assert.equal((await cancel({ ...ok, token: "x".repeat(20) })).status, 403);
    assert.equal((await cancel({ ...ok, orderNo: "ZZZZ" })).status, 403);
    assert.equal((await cancel(ok, authHeaders({ ...USER, id: 999 }))).status, 403, "boshqa foydalanuvchi bekor qila olmasligi kerak");
    assert.equal(stack.mock.of("editMessageReplyMarkup").length, 0);
    assert.equal((await cancel(ok)).status, 200);
    const edit = stack.mock.of("editMessageReplyMarkup").at(-1).params;
    assert.deepEqual(labels(edit.reply_markup), ["❌ To'lov amalga oshmadi"]);
  });

  console.log("\nServer: Telegram webhook (admin tugmalari, buyruqlar)");

  await test("webhook: maxfiy so'z tekshiriladi", async () => {
    assert.equal(await postWebhook({ update_id: 1 }, null), 401);
    assert.equal(await postWebhook({ update_id: 1 }, "wrong"), 401);
    assert.equal(await postWebhook("{bad json"), 400);
    assert.equal(await postWebhook({ update_id: 1 }), 200);
    assert.equal(stack.mock.calls.length, 0);
  });

  await test("webhook: /start, /id va oddiy matn", async () => {
    const priv = { id: USER.id, type: "private" };
    await postWebhook({ update_id: 1, message: { message_id: 1, date: 0, from: USER, chat: priv, text: "/start" } });
    assert.match(msgsTo(USER.id).at(-1).params.text, /Assalomu alaykum, <b>Abdu<\/b>[\s\S]*Sweet Cakes/);
    await postWebhook({ update_id: 2, message: { message_id: 2, date: 0, from: USER, chat: priv, text: "salom" } });
    assert.match(msgsTo(USER.id).at(-1).params.text, /menyuni oching/);
    stack.mock.clear();
    const group = { id: -100777, type: "supergroup", title: "Kafe" };
    await postWebhook({ update_id: 3, message: { message_id: 3, date: 0, from: USER, chat: group, text: "/id@sweet_cakesdd_bot" } });
    const idMsg = msgsTo(-100777).at(-1).params.text;
    assert.match(idMsg, /<code>777001<\/code>/);
    assert.match(idMsg, /<code>-100777<\/code>/);
    stack.mock.clear();
    await postWebhook({ update_id: 4, message: { message_id: 4, date: 0, from: USER, chat: group, text: "/start" } });
    await postWebhook({ update_id: 5, message: { message_id: 5, date: 0, from: USER, chat: group, text: "oddiy gap" } });
    assert.equal(stack.mock.calls.length, 0, "guruhda /start va oddiy gapga javob berilmasligi kerak");
  });

  await test("webhook: admin tugmalari ketma-ket ishlaydi va mijozga xabar boradi", async () => {
    const res = await postOrder(deliveryOrder());
    const order = adminOrders()[0];
    const no = res.json.orderNo;
    const press = async (orderCall, markup, text) => {
      stack.mock.clear();
      const data = cbOf(markup, text);
      assert.ok(data, `"${text}" tugmasi topilmadi: ${labels(markup)}`);
      assert.equal(await postWebhook(callbackUpdate(orderCall, data, { markup })), 200);
      return stack.mock.of("editMessageReplyMarkup").at(-1)?.params.reply_markup;
    };

    // 1) Qabul qilish
    const m1 = await press(order, order.params.reply_markup, "Qabul");
    assert.deepEqual(labels(m1), ["✅ Qabul qilindi", "💵 Naqd pul", "🚗 Yo'lga chiqdi", "❌ Bekor qilish"]);
    assert.match(msgsTo(USER.id).at(-1).params.text, /Buyurtmangiz qabul qilindi[\s\S]*Belgilangan vaqt: <b>Ertaga, 15:00<\/b>/);
    assert.ok(stack.mock.of("answerCallbackQuery").length === 1);

    // eski (allaqachon almashtirilgan) tugma qayta bosilsa: ikkinchi xabar ketmaydi
    stack.mock.clear();
    const stale = callbackUpdate(order, `o:ok:d:c:${USER.id}:${no}`, { markup: m1 });
    assert.equal(await postWebhook(stale), 200);
    assert.equal(stack.mock.of("sendMessage").length, 0, "eski tugma mijozga ikkinchi marta xabar yubordi");
    assert.match(stack.mock.of("answerCallbackQuery").at(-1).params.text, /allaqachon/);

    // 2) Yo'lga chiqdi
    const m2 = await press(order, m1, "Yo'lga chiqdi");
    assert.deepEqual(labels(m2), ["🚗 Yo'lda", "💵 Naqd pul", "✔️ Yetkazildi"]);
    assert.match(msgsTo(USER.id).at(-1).params.text, /Buyurtmangiz yo'lda/);

    // 3) Yetkazildi
    const m3 = await press(order, m2, "Yetkazildi");
    assert.deepEqual(labels(m3), ["✔️ Yakunlandi", "💵 Naqd pul"]);
    assert.match(msgsTo(USER.id).at(-1).params.text, /Buyurtma yakunlandi/);
  });

  await test("webhook: olib ketish uchun 'Tayyor', rad etish va begona chat", async () => {
    const res = await postOrder(pickupOrder());
    const order = adminOrders()[0];
    stack.mock.clear();
    // begona chatdan bosilgan tugma ishlamaydi
    const foreign = callbackUpdate(order, cbOf(order.params.reply_markup, "Qabul"), { chatId: "-100999" });
    assert.equal(await postWebhook(foreign), 200);
    assert.equal(stack.mock.of("editMessageReplyMarkup").length, 0);
    assert.equal(stack.mock.of("sendMessage").length, 0);
    assert.match(stack.mock.of("answerCallbackQuery").at(-1).params.text, /Ruxsat yo'q/);
    // buzilgan callback_data
    stack.mock.clear();
    for (const bad of ["o:ok:x:c:1:ABCD", "o:zz:d:c:1:ABCD", "hello", `o:ok:d:c:abc:${res.json.orderNo}`]) {
      assert.equal(await postWebhook(callbackUpdate(order, bad)), 200);
    }
    assert.equal(stack.mock.of("sendMessage").length + stack.mock.of("editMessageReplyMarkup").length, 0);
    // o:nop
    assert.equal(await postWebhook(callbackUpdate(order, "o:nop")), 200);
    assert.equal(stack.mock.of("sendMessage").length, 0);

    stack.mock.clear();
    const accept = callbackUpdate(order, cbOf(order.params.reply_markup, "Qabul"));
    await postWebhook(accept);
    const m1 = stack.mock.of("editMessageReplyMarkup").at(-1).params.reply_markup;
    assert.deepEqual(labels(m1), ["✅ Qabul qilindi", "💵 Naqd pul", "🛍 Tayyor", "❌ Bekor qilish"]);
    stack.mock.clear();
    await postWebhook(callbackUpdate(order, cbOf(m1, "Tayyor"), { markup: m1 }));
    assert.match(msgsTo(USER.id).at(-1).params.text, /Buyurtmangiz tayyor[\s\S]*Amir Temur/);
    // rad etish
    stack.mock.clear();
    await postWebhook(callbackUpdate(order, cbOf(order.params.reply_markup, "Rad")));
    assert.match(msgsTo(USER.id).at(-1).params.text, /qabul qilinmadi/);
    assert.ok(!/pulni qaytarish/.test(msgsTo(USER.id).at(-1).params.text), "naqd buyurtmada pul qaytarish haqida yozilmasligi kerak");
  });

  await test("webhook: mijoz botni bloklagan bo'lsa ham kafe tugmasi ishlaydi", async () => {
    await postOrder(pickupOrder());
    const order = adminOrders()[0];
    stack.mock.clear();
    stack.mock.failNext("sendMessage", { chatId: USER.id, code: 403, description: "Forbidden: bot was blocked by the user" });
    assert.equal(await postWebhook(callbackUpdate(order, cbOf(order.params.reply_markup, "Qabul"))), 200);
    assert.equal(stack.mock.of("editMessageReplyMarkup").length, 1);
    assert.equal(stack.mock.of("answerCallbackQuery").length, 1);
  });
}

// ------------------------------------------------------------------ 2) mijoz ilovasi (brauzer)

async function uiTests() {
  console.log("\nIlova: menyu, qidiruv, savat, orqaga tugmasi");

  await test("menyu Telegram ichida: banner yo'q, orqaga tugmasi yo'q; qidiruv va sevimlilar", async () => {
    const { page, finish } = await boot();
    assert.equal(await page.getByText("Ko'rish rejimi").count(), 0);
    assert.equal(await page.evaluate(() => window.__tg.backVisible), false);
    assert.ok((await page.getByRole("button", { name: /: batafsil$/ }).count()) >= 10);
    const search = page.getByPlaceholder("Taom qidirish…");
    await search.fill("kruassan");
    await page.getByRole("button", { name: "Kruassan: batafsil" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Tiramisu: batafsil" }).count(), 0);
    await search.fill("zzzz");
    await page.getByText("Hech narsa topilmadi").waitFor();
    await page.getByRole("button", { name: "Qidiruvni tozalash" }).click();
    await page.getByRole("button", { name: "Tiramisu: batafsil" }).first().waitFor();

    await page.getByRole("button", { name: "Tiramisu: sevimlilarga qo'shish" }).first().click();
    await page.reload();
    await page.waitForSelector("input[type=search]");
    await page.getByRole("heading", { name: /Sevimlilar/ }).waitFor();
    await finish();
  });

  await test("savat: qo'shish, saqlanib qolishi (qayta ochilsa), Telegram 'Orqaga' tugmasi", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await page.getByRole("button", { name: /^Savat · 2 ta/ }).waitFor();
    await page.reload();
    await page.waitForSelector("input[type=search]");
    await page.getByRole("button", { name: /^Savat · 2 ta/ }).waitFor();

    await page.getByRole("button", { name: /^Savat/ }).first().click();
    await page.getByRole("button", { name: /Rasmiylashtirish/ }).waitFor();
    assert.equal(await page.evaluate(() => window.__tg.backVisible), true);
    await page.evaluate(() => window.__pressBack());
    await page.getByRole("button", { name: /^Savat · 2 ta/ }).waitFor();
    await until(async () => (await page.evaluate(() => window.__tg.backVisible)) === false, "orqaga tugmasi yashirinishi");

    // mahsulot oynasi: "Orqaga" avval oynani yopadi
    await page.getByRole("button", { name: "Kruassan: batafsil" }).first().click();
    await page.getByRole("button", { name: /^Qo'shish/ }).waitFor();
    assert.equal(await page.evaluate(() => window.__tg.backVisible), true);
    await page.evaluate(() => window.__pressBack());
    await page.getByRole("button", { name: /^Qo'shish/ }).waitFor({ state: "hidden" });
    await finish();
  });

  await test("mahsulot oynasi: o'lcham va qo'shimcha narxga qo'shiladi, savatda ko'rinadi", async () => {
    const { page, finish } = await boot();
    await page.getByRole("button", { name: "Latte: batafsil" }).first().click();
    await page.locator("label", { hasText: "450 ml" }).first().click();
    await page.locator("label", { hasText: "Sirop" }).first().click();
    // 22 000 + 8 000 (450 ml) + 3 000 (sirop) = 33 000
    await page.getByRole("button", { name: /^Qo'shish.*33\s?000/ }).click();
    await page.getByRole("button", { name: /^Savat · 1 ta.*33\s?000/ }).waitFor();
    await page.getByRole("button", { name: /^Savat/ }).first().click();
    await page.getByText(/450 ml/).first().waitFor();
    await page.getByText(/Sirop/).first().waitFor();
    await finish();
  });

  console.log("\nIlova: buyurtma berish oqimlari");

  await test("yetkazib berish, naqd: to'liq yo'l (savat, xarita, shakl, muvaffaqiyat, tarix, takrorlash)", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await fillDelivery(page);
    await page.getByRole("button", { name: /^Buyurtma berish.*80\s?000/ }).waitFor(); // 72 000 + 8 000
    await submitButton(page).click();
    await page.getByText("Buyurtma raqami").waitFor({ timeout: 15000 });
    await page.getByRole("heading", { name: "Buyurtmangiz qabul qilindi" }).waitFor();

    const [order] = adminOrders();
    assert.ok(order, "kafega buyurtma yetib bormadi");
    const no = /#([A-Z0-9]{4})/.exec(order.params.text)[1];
    await page.getByText(`#${no}`).first().waitFor();
    assert.match(order.params.text, /Yetkazib berish/);
    assert.match(order.params.text, /Amir Temur ko'chasi 5/);
    assert.match(order.params.text, /Abdu Test/);
    assert.match(order.params.text, /\+998 90 123 45 67/);
    assert.match(order.params.text, /⏱ Vaqti: <b>(Imkon qadar tez|Bugun, \d\d:\d\d|Ertaga, \d\d:\d\d|.+)<\/b>/);
    assert.deepEqual(labels(order.params.reply_markup).slice(0, 2), ["🆕 Yangi", "💵 Naqd pul"]);
    const loc = await until(() => stack.mock.of("sendLocation")[0], "joylashuv yuborilishi");
    assert.ok(Math.abs(loc.params.latitude - NEAR.lat) < 1e-3 && Math.abs(loc.params.longitude - NEAR.lng) < 1e-3);
    assert.match(msgsTo(USER.id)[0].params.text, /Buyurtmangiz yuborildi/);

    // savat tozalandi, tarixga yozildi
    assert.ok(!(await storage(page, "abdu-cart-v1")).includes("tiramisu"));
    assert.ok((await storage(page, "abdu-orders-v1")).includes(`"no":"${no}"`));
    assert.equal(await page.getByText("Xabarlarni olish uchun botni ishga tushiring").count(), 0);

    // tarix va takrorlash
    await page.getByRole("button", { name: "Buyurtmalarim" }).click();
    await page.getByText(`#${no}`).first().waitFor();
    await page.getByRole("button", { name: "Takrorlash" }).click();
    await page.getByRole("button", { name: /Rasmiylashtirish/ }).waitFor();
    assert.ok((await storage(page, "abdu-cart-v1")).includes('"qty":2'));
    // manzil va telefon keyingi buyurtma uchun eslab qolinadi
    await page.getByRole("button", { name: /Rasmiylashtirish/ }).click();
    await page.getByRole("heading", { name: "Buyurtma", exact: true }).waitFor();
    assert.equal(await page.getByLabel("Manzil", { exact: true }).inputValue(), "Amir Temur ko'chasi 5");
    assert.match(await page.getByLabel("Telefon raqamingiz").inputValue(), /90 123 45 67/);
    await finish();
  });

  await test("olib ketish, naqd: manzil so'ralmaydi, yetkazish haqi yo'q, joylashuv yuborilmaydi", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Chizkeyk Nyu-York", 1);
    await openCheckout(page);
    await page.getByRole("radio", { name: /Olib ketish/ }).click();
    assert.equal(await page.getByLabel("Manzil", { exact: true }).count(), 0);
    await page.getByLabel("Telefon raqamingiz").fill("90 123 45 67");
    await page.getByLabel("Telefon raqamingiz").press("Enter"); // "Tayyor": klaviatura yopiladi, tugma qaytadi
    await page.getByRole("button", { name: /^Buyurtma berish.*38\s?000/ }).click();
    await page.getByText("Buyurtma raqami").waitFor({ timeout: 15000 });
    const [order] = adminOrders();
    assert.match(order.params.text, /Olib ketish/);
    assert.match(order.params.text, /JAMI: 38 000 so'm/);
    assert.ok(!/Yetkazish/.test(order.params.text));
    assert.equal(stack.mock.of("sendLocation").length, 0);
    await finish();
  });

  await test("karta (Payme): invoice ochiladi, to'langach muvaffaqiyat ekrani", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await fillDelivery(page);
    await page.getByRole("radio", { name: /Payme/ }).click();
    await page.getByRole("button", { name: /^To'lash.*80\s?000/ }).click();
    await page.getByText("Buyurtma raqami").waitFor({ timeout: 15000 });
    await page.getByRole("heading", { name: "To'lov qabul qilindi" }).waitFor();
    const invoices = await page.evaluate(() => window.__tg.invoices);
    assert.equal(invoices.length, 1);
    assert.match(invoices[0], /^https:\/\/t\.me\/\$mock-invoice-/);
    const inv = stack.mock.of("createInvoiceLink")[0].params;
    assert.equal(inv.currency, "UZS");
    assert.equal(inv.prices.reduce((s, p) => s + p.amount, 0), 8_000_000);
    const [order] = adminOrders();
    assert.equal(order.params.disable_notification, true);
    assert.deepEqual(labels(order.params.reply_markup), ["⏳ Payme: to'lov kutilmoqda"]);
    assert.ok(!(await storage(page, "abdu-cart-v1")).includes("tiramisu"), "to'langandan keyin savat tozalanishi kerak");
    await finish();
  });

  await test("karta: to'lov bekor qilinsa savat saqlanadi, kafe tugmasi 'To'lov amalga oshmadi' bo'ladi", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await fillDelivery(page);
    await page.getByRole("radio", { name: /Payme/ }).click();
    await page.evaluate(() => (window.__invoiceResult = "cancelled"));
    await page.getByRole("button", { name: /^To'lash/ }).click();
    await page.getByText(/To'lov amalga oshmadi/).first().waitFor();
    const edit = await until(() => stack.mock.of("editMessageReplyMarkup").at(-1), "kafe xabarining yangilanishi");
    assert.deepEqual(labels(edit.params.reply_markup), ["❌ To'lov amalga oshmadi"]);
    assert.equal(edit.params.message_id, adminOrders()[0].result.message_id);
    assert.equal(await page.getByText("Buyurtma raqami").count(), 0, "bekor qilingan to'lovda muvaffaqiyat ekrani chiqmasligi kerak");
    assert.ok((await storage(page, "abdu-cart-v1")).includes("tiramisu"), "savat saqlanishi kerak");
    // qayta urinish: naqd pulga o'tish mumkin
    await page.getByRole("radio", { name: /Naqd pul/ }).click();
    stack.mock.clear();
    await page.getByRole("button", { name: /^Buyurtma berish/ }).click();
    await page.getByText("Buyurtma raqami").waitFor({ timeout: 15000 });
    await finish();
  });

  await test("shakl tekshiruvi: bo'sh shakl serverga so'rov yubormaydi, xatolar ko'rsatiladi", async () => {
    const { page, finish } = await boot();
    let orderRequests = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/orders") && r.method() === "POST") orderRequests++;
    });
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await page.getByRole("button", { name: /^Buyurtma berish/ }).click();
    await page.getByRole("alert").first().waitFor();
    const alerts = (await page.getByRole("alert").allInnerTexts()).join(" | ");
    assert.match(alerts, /xarita|joy/i, `joy xatosi yo'q: ${alerts}`);
    assert.match(alerts, /telefon/i, `telefon xatosi yo'q: ${alerts}`);
    await sleep(400);
    assert.equal(orderRequests, 0);
    assert.equal(stack.mock.calls.length, 0);
    await finish();
  });

  await test("minimal buyurtma summasi: yetkazishda ogohlantirish, olib ketishda yo'q", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Chizkeyk Nyu-York", 1);
    await openCheckout(page);
    await page.getByText(/minimal buyurtma/i).first().waitFor();
    await page.getByRole("radio", { name: /Olib ketish/ }).click();
    await until(async () => (await page.getByText(/minimal buyurtma/i).count()) === 0, "ogohlantirish yo'qolishi");
    await finish();
  });

  await test("server rad etsa (kafe chati ishlamasa): xato ko'rinadi, savat saqlanadi, muvaffaqiyat YO'Q", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await page.getByRole("radio", { name: /Olib ketish/ }).click();
    await fillPhone(page, "901234567");
    stack.mock.failNext("sendMessage", { chatId: ADMIN_CHAT_ID, code: 400, description: "Bad Request: chat not found" });
    await page.getByRole("button", { name: /^Buyurtma berish/ }).click();
    await page.getByText(/Buyurtmani kafega yuborib bo'lmadi/).first().waitFor();
    assert.equal(await page.getByText("Buyurtma raqami").count(), 0);
    assert.ok((await storage(page, "abdu-cart-v1")).includes("tiramisu"));
    // tugma yana bosiladigan holatga qaytdi
    await page.getByRole("button", { name: /^Buyurtma berish/ }).waitFor();
    await finish();
  });

  await test("mijoz botni hali ishga tushirmagan: 'Botni ishga tushiring' eslatmasi chiqadi", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    await page.getByRole("radio", { name: /Olib ketish/ }).click();
    await fillPhone(page, "901234567");
    stack.mock.failNext("sendMessage", { chatId: USER.id, code: 403, description: "Forbidden: bot can't initiate conversation with a user" });
    await page.getByRole("button", { name: /^Buyurtma berish/ }).click();
    await page.getByText("Buyurtma raqami").waitFor({ timeout: 15000 });
    await page.getByText("Xabarlarni olish uchun botni ishga tushiring").waitFor();
    await page.getByRole("button", { name: /Botni ochish|Start/i }).first().click().catch(() => undefined);
    await finish();
  });

  await test("klaviatura: 'Keyingi' maydonga o'tadi, 'Tayyor' pastdagi tugmani qaytaradi, Android'da 'orqaga' bilan yopilsa ham", async () => {
    const { page, finish } = await boot();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    const cta = page.getByRole("button", { name: /^Buyurtma berish/ });
    await cta.waitFor();

    // fokus maydonga tushsa tugma yashirinadi
    await page.getByLabel("Manzil", { exact: true }).click();
    await cta.waitFor({ state: "hidden" });
    // "Keyingi" tugmasi: manzil -> kirish -> mo'ljal -> ism -> telefon
    for (const next of ["entrance", "landmark", "name", "phone"]) {
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), next);
    }
    // oxirgi maydonda "Tayyor": klaviatura yopiladi, tugma qaytadi
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.tagName), "BODY");
    await cta.waitFor();

    // Android: klaviatura ochiladi (ekran past bo'ladi), "orqaga" bilan yopiladi, lekin maydon fokusda qoladi
    await page.getByLabel("Telefon raqamingiz").click();
    await cta.waitFor({ state: "hidden" });
    await sleep(700);
    await page.setViewportSize({ width: 390, height: 520 });
    await sleep(200);
    assert.equal(await cta.isVisible(), false, "klaviatura ochiq paytda tugma ko'rinmasligi kerak");
    await page.setViewportSize({ width: 390, height: 844 });
    await cta.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "phone");
    await finish();
  });

  console.log("\nIlova: ish vaqti, ko'rish rejimi, qorong'i rejim");

  await test("yopiq vaqtda: 'Yopiq' belgisi, 'tezroq' tanlab bo'lmaydi, vaqt tanlash mumkin", async () => {
    const closedNow = Date.UTC(2026, 11, 14, 3, 0) - 5 * 3600_000; // Toshkent 03:00
    const { page, finish } = await boot({
      setup: (p) =>
        p.route(`${BASE}/api/config`, (route) =>
          route.fulfill({ json: { ok: true, now: closedNow, payments: { cash: true, payme: true, click: false }, ordersEnabled: true } }),
        ),
    });
    await page.getByText(/^Yopiq/).first().waitFor();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    assert.equal(await page.getByRole("button", { name: /Imkon qadar tez/ }).isDisabled(), true);
    assert.equal(await page.getByRole("button", { name: /Vaqtni tanlash/ }).getAttribute("aria-pressed"), "true");
    await finish();
  });

  await test("Telegramdan tashqarida: ko'rish rejimi, buyurtma tugmasi o'rniga 'Botni ochish'", async () => {
    const { page, finish } = await boot({
      inTelegram: false,
      setup: (p) => p.addInitScript(() => { window.__opened = []; window.open = (u) => (window.__opened.push(String(u)), null); }),
    });
    await page.getByText("Ko'rish rejimi").waitFor();
    await addFromCard(page, "Tiramisu", 2);
    await openCheckout(page);
    assert.equal(await submitButton(page).count(), 0, "Telegramdan tashqarida buyurtma tugmasi bo'lmasligi kerak");
    await page.getByRole("button", { name: "Botni ochish" }).last().click();
    const opened = await page.evaluate(() => [...window.__opened, ...window.__tg.links]);
    assert.deepEqual(opened, ["https://t.me/sweet_cakesdd_bot"]);
    assert.equal(stack.mock.calls.length, 0);
    await finish();
  });

  await test("qorong'i rejim: Telegram qorong'i bo'lsa ilova ham qorong'i", async () => {
    const { page, finish } = await boot({ scheme: "dark" });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
    await finish();
  });
}

// ------------------------------------------------------------------ 3) tezlik cheklovi (alohida server nusxasi)

async function rateLimitTests() {
  console.log("\nServer: tezlik cheklovi (10 daqiqada 3 ta buyurtma)");

  await test("bir foydalanuvchi limitdan oshsa 429, boshqasiga ta'sir qilmaydi", async () => {
    for (let i = 1; i <= 3; i++) {
      const ok = await postOrder(pickupOrder());
      assert.equal(ok.status, 200, `${i}-buyurtma: ${JSON.stringify(ok.json)}`);
    }
    const blocked = await postOrder(pickupOrder());
    assert.equal(blocked.status, 429);
    assert.equal(blocked.json.code, "rate_limited");
    assert.match(blocked.json.message, /daqiqadan keyin/);
    assert.equal(adminOrders().length, 3, "limitdan oshgan buyurtma kafega yetib bordi");
    const other = await postOrder(pickupOrder(), authHeaders({ ...USER, id: 888002 }));
    assert.equal(other.status, 200, "boshqa foydalanuvchi bloklanib qoldi");
    // tasdiqlanmagan so'rovlar limitni yemaydi
    for (let i = 0; i < 5; i++) await postOrder(pickupOrder(), { "content-type": "application/json" });
    assert.equal((await postOrder(pickupOrder(), authHeaders({ ...USER, id: 888002 }))).status, 200);
  });
}

// ------------------------------------------------------------------ ishga tushirish

async function main() {
  stack = await startStack();
  browser = await launch();
  try {
    await serverTests();
    await uiTests();
  } finally {
    await browser.close();
    await stack.stop();
  }
  stack = await startStack({ ORDER_RATE_LIMIT: "3" });
  try {
    await rateLimitTests();
  } finally {
    await stack.stop();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} sinov o'tdi`);
  if (failed.length) {
    console.log("O'tmaganlari:\n  - " + failed.map((f) => f.name).join("\n  - "));
    console.log("\nServer logi (oxirgi qismi):\n" + stack.log().split("\n").slice(-25).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
