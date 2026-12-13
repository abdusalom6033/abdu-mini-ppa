// Vizual tekshiruv: asosiy ekranlarning skrinshotlari (qo'lda ko'rib chiqish uchun).
const path = require("node:path");
const fs = require("node:fs");
const { startStack, openApp, launch } = require("./harness.cjs");

const OUT = process.env.SHOTS_DIR || path.join(__dirname, "..", ".scratch", "shots");
fs.mkdirSync(OUT, { recursive: true });
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const pause = (page, ms = 450) => page.waitForTimeout(ms);

async function run() {
  const stack = await startStack();
  const browser = await launch();
  let failed = false;
  try {
    for (const scheme of ["light", "dark"]) {
      const { page, errors } = await openApp(browser, { scheme });
      await page.goto(stack.base);
      await page.waitForSelector("input[type=search]", { timeout: 15000 }).catch(async (e) => { await shot(page, `${scheme}-00-fail`); console.log(errors.join("\n")); throw e; });
      await pause(page, 600);
      await shot(page, `${scheme}-01-menu`);

      // pastga aylantirish
      await page.evaluate(() => document.querySelector(".view-scroll")?.scrollTo({ top: 520 }));
      await pause(page);
      await shot(page, `${scheme}-02-menu-scrolled`);

      // mahsulot oynasi (tort)
      await page.evaluate(() => document.querySelector(".view-scroll")?.scrollTo({ top: 0 }));
      await page.getByRole("button", { name: "Medovik: batafsil" }).first().click();
      await pause(page, 600);
      await shot(page, `${scheme}-03-product`);
      await page.getByRole("button", { name: /^Qo'shish/ }).click();
      await pause(page, 500);

      // oddiy taom (karta orqali)
      await page.getByRole("button", { name: "Makaron (6 dona): savatga qo'shish" }).first().click();
      await pause(page);
      await shot(page, `${scheme}-04-menu-cartbar`);

      await page.getByRole("button", { name: /Savat/ }).first().click();
      await pause(page, 600);
      await shot(page, `${scheme}-05-cart`);

      await page.getByRole("button", { name: /Rasmiylashtirish/ }).click();
      await pause(page, 600);
      await shot(page, `${scheme}-06-checkout`);
      await page.evaluate(() => document.querySelectorAll(".view-scroll")[2]?.scrollTo({ top: 700 }));
      await pause(page);
      await shot(page, `${scheme}-07-checkout-bottom`);

      if (errors.length) {
        failed = true;
        console.log(`[${scheme}] sahifa xatolari:\n  ${errors.join("\n  ")}`);
      }
      await page.context().close();
    }
  } finally {
    await browser.close();
    await stack.stop();
  }
  if (failed) process.exitCode = 1;
  console.log("Skrinshotlar:", OUT);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
