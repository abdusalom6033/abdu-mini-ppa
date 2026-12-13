// Vizual tekshiruv 2: xarita, vaqt tanlash, xatolar, muvaffaqiyat, tarix, ma'lumot, qidiruv, yopiq holat.
const path = require("node:path");
const fs = require("node:fs");
const { startStack, openApp, launch, BASE } = require("./harness.cjs");

const OUT = process.env.SHOTS_DIR || path.join(__dirname, "..", ".scratch", "shots");
fs.mkdirSync(OUT, { recursive: true });
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const pause = (page, ms = 500) => page.waitForTimeout(ms);

async function addCake(page) {
  await page.getByRole("button", { name: "Medovik: batafsil" }).first().click();
  await pause(page, 500);
  await page.getByRole("button", { name: /^Qo'shish/ }).click();
  await pause(page, 400);
}

async function run() {
  const stack = await startStack();
  const browser = await launch();
  const problems = [];
  try {
    // ---- 1) buyurtma jarayoni (yorug' rejim)
    {
      const { page, errors } = await openApp(browser, { scheme: "light" });
      await page.goto(stack.base);
      await page.waitForSelector("input[type=search]");
      await pause(page, 500);

      // qidiruv
      await page.getByPlaceholder("Taom qidirish…").fill("shokolad");
      await pause(page);
      await shot(page, "s2-01-search");
      await page.getByPlaceholder("Taom qidirish…").fill("pitsa");
      await pause(page);
      await shot(page, "s2-02-search-empty");
      await page.getByRole("button", { name: "Qidiruvni tozalash" }).click();

      // ma'lumot oynasi
      await page.getByRole("button", { name: "Kafe haqida" }).last().click();
      await pause(page, 600);
      await shot(page, "s2-03-info");
      await page.getByRole("button", { name: "Yopish" }).click();
      await pause(page, 400);

      await addCake(page);
      await page.getByRole("button", { name: /Savat/ }).first().click();
      await pause(page, 500);
      await page.getByRole("button", { name: /Rasmiylashtirish/ }).click();
      await pause(page, 500);

      // xatolarni ko'rsatish (bo'sh shakl)
      await page.getByRole("button", { name: /Buyurtma berish/ }).click();
      await pause(page, 700);
      await shot(page, "s2-04-checkout-errors");

      // xarita
      await page.getByRole("button", { name: /Xaritadan joyni belgilang/ }).click();
      await pause(page, 1200);
      await shot(page, "s2-05-map");
      await page.getByRole("button", { name: "Mening joylashuvim" }).click();
      await pause(page, 1500);
      await shot(page, "s2-06-map-located");
      await page.getByRole("button", { name: "Shu joyni tanlash" }).click();
      await pause(page, 500);

      // vaqt tanlash
      await page.getByRole("button", { name: /Vaqtni tanlash/ }).click();
      await pause(page, 600);
      await shot(page, "s2-07-slots");
      await page.getByRole("option").nth(3).click();
      await pause(page, 500);

      await page.getByLabel("Manzil", { exact: true }).fill("Amir Temur ko'chasi 5");
      await page.getByLabel("Telefon raqamingiz").fill("901234567");
      await pause(page, 300);
      await shot(page, "s2-08-checkout-filled");

      await page.getByRole("button", { name: /Buyurtma berish/ }).click();
      await page.waitForSelector("text=Buyurtma raqami", { timeout: 15000 });
      await pause(page, 1600);
      await shot(page, "s2-09-success");

      await page.getByRole("button", { name: "Buyurtmalarim" }).click();
      await pause(page, 600);
      await shot(page, "s2-10-orders");

      await page.getByRole("button", { name: "Orqaga" }).first().click().catch(() => {});
      if (errors.length) problems.push(...errors);
      await page.context().close();
    }

    // ---- 2) yopiq holat va bo'sh savat (server vaqti 03:00 deb soxtalashtiriladi)
    {
      const { page, errors } = await openApp(browser, { scheme: "light" });
      const now03 = Date.UTC(2026, 11, 14, 3, 0) - 5 * 3600_000; // Toshkent 03:00 (dushanba)
      await page.route(`${BASE}/api/config`, (route) =>
        route.fulfill({ json: { ok: true, now: now03, payments: { cash: true, payme: true, click: false }, ordersEnabled: true } }),
      );
      await page.goto(stack.base);
      await page.waitForSelector("input[type=search]");
      await pause(page, 600);
      await shot(page, "s2-11-closed");
      await page.getByRole("button", { name: /Savat/ }).count();
      if (errors.length) problems.push(...errors);
      await page.context().close();
    }

    // ---- 3) Telegram tashqarisida (ko'rish rejimi)
    {
      const { page, errors } = await openApp(browser, { scheme: "light", inTelegram: false });
      await page.goto(stack.base);
      await page.waitForSelector("input[type=search]");
      await pause(page, 600);
      await shot(page, "s2-12-preview");
      if (errors.length) problems.push(...errors);
      await page.context().close();
    }
  } finally {
    await browser.close();
    await stack.stop();
  }
  if (problems.length) {
    console.log("Sahifa xatolari:\n  " + problems.join("\n  "));
    process.exitCode = 1;
  }
  console.log("Skrinshotlar:", OUT);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
