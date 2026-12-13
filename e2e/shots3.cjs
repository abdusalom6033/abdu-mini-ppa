// Vizual tekshiruv 3: turli ekran o'lchamlari (kichik telefon, katta telefon, planshet, kompyuter).
const path = require("node:path");
const fs = require("node:fs");
const { startStack, openApp, launch, BASE } = require("./harness.cjs");

const OUT = process.env.SHOTS_DIR || path.join(__dirname, "..", ".scratch", "shots");
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [
  ["se", 320, 568],
  ["android", 360, 740],
  ["big", 430, 932],
  ["tablet", 768, 1024],
  ["desktop", 1280, 800],
];

async function run() {
  const stack = await startStack();
  const browser = await launch();
  const problems = [];
  try {
    for (const [name, width, height] of SIZES) {
      const { page, errors } = await openApp(browser, { scheme: "light", viewport: { width, height }, contextOptions: { isMobile: width < 700, hasTouch: width < 700 } });
      await page.goto(stack.base);
      await page.waitForSelector("input[type=search]");
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${name}-1-menu.png`) });
      await page.getByRole("button", { name: "Tiramisu: savatga qo'shish" }).first().click();
      await page.getByRole("button", { name: "Tiramisu: ko'paytirish" }).first().click();
      await page.getByRole("button", { name: "Latte: batafsil" }).first().click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `${name}-2-product.png`) });
      await page.getByRole("button", { name: "Yopish" }).click();
      await page.waitForTimeout(400);
      await page.getByRole("button", { name: /^Savat/ }).first().click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${name}-3-cart.png`) });
      await page.getByRole("button", { name: /Rasmiylashtirish/ }).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${name}-4-checkout.png`) });
      problems.push(...errors.map((e) => `${name}: ${e}`));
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
