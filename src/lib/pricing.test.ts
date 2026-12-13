import { describe, expect, it } from "vitest";
import { testCafe, testMenu } from "./fixtures";
import { cartErrorMessage, fromPrice, indexMenu, lineKey, priceCart, resolveLine } from "./pricing";
import type { CartLineInput } from "./types";

const index = indexMenu(testMenu);
const limits = testCafe.limits;

const latte = (over: Partial<CartLineInput> = {}): CartLineInput => ({
  itemId: "latte",
  qty: 1,
  options: { size: "m" },
  addons: [],
  ...over,
});

describe("resolveLine", () => {
  it("narxni o'zi hisoblaydi: asosiy + variant + qo'shimcha", () => {
    const r = resolveLine(index, latte({ qty: 2, addons: ["syrup"] }), 20);
    expect(r).toMatchObject({
      ok: true,
      line: { unitPrice: 27_000, total: 54_000, qty: 2, details: ["350 ml", "Sirop"], name: "Latte" },
    });
  });

  it("mijoz yuborgan qo'shimcha maydonlar (narx) e'tiborsiz qoladi", () => {
    const tampered = { ...latte(), price: 1, unitPrice: 1, total: 1 } as CartLineInput;
    const r = resolveLine(index, tampered, 20);
    expect(r).toMatchObject({ ok: true, line: { unitPrice: 24_000 } });
  });

  it("majburiy variant tanlanmasa xato", () => {
    expect(resolveLine(index, latte({ options: {} }), 20)).toMatchObject({ ok: false, code: "missing_option" });
  });

  it("noto'g'ri variant yoki begona guruh xato", () => {
    expect(resolveLine(index, latte({ options: { size: "xl" } }), 20)).toMatchObject({ ok: false, code: "bad_option" });
    expect(resolveLine(index, latte({ options: { size: "s", extra: "x" } }), 20)).toMatchObject({
      ok: false,
      code: "bad_option",
    });
    expect(resolveLine(index, latte({ options: JSON.parse('{"__proto__":"x","size":"s"}') }), 20)).toMatchObject({
      ok: false,
      code: "bad_option",
    });
  });

  it("noto'g'ri yoki takror qo'shimcha xato", () => {
    expect(resolveLine(index, latte({ addons: ["nope"] }), 20)).toMatchObject({ ok: false, code: "bad_addon" });
    expect(resolveLine(index, latte({ addons: ["syrup", "syrup"] }), 20)).toMatchObject({
      ok: false,
      code: "bad_addon",
    });
  });

  it("variantsiz taomga variant yuborib bo'lmaydi", () => {
    expect(resolveLine(index, { itemId: "water", qty: 1, options: { size: "s" }, addons: [] }, 20)).toMatchObject({
      ok: false,
      code: "bad_option",
    });
  });

  it("noma'lum va tugagan taom", () => {
    expect(resolveLine(index, { itemId: "ghost", qty: 1, options: {}, addons: [] }, 20)).toMatchObject({
      ok: false,
      code: "unknown_item",
    });
    expect(resolveLine(index, { itemId: "gone", qty: 1, options: {}, addons: [] }, 20)).toMatchObject({
      ok: false,
      code: "sold_out",
    });
  });

  it.each([0, -1, 1.5, 21, Number.NaN])("noto'g'ri miqdor: %s", (qty) => {
    expect(resolveLine(index, latte({ qty }), 20)).toMatchObject({ ok: false, code: "bad_qty" });
  });
});

describe("lineKey", () => {
  it("tanlovlar tartibiga bog'liq emas", () => {
    const a = lineKey({ itemId: "x", options: { a: "1", b: "2" }, addons: ["p", "q"] });
    const b = lineKey({ itemId: "x", options: { b: "2", a: "1" }, addons: ["q", "p"] });
    expect(a).toBe(b);
  });

  it("farqli tanlov = farqli kalit", () => {
    expect(lineKey({ itemId: "x", options: { a: "1" }, addons: [] })).not.toBe(
      lineKey({ itemId: "x", options: { a: "2" }, addons: [] }),
    );
  });
});

describe("priceCart", () => {
  it("jami, soni va oldindan buyurtma talabini hisoblaydi", () => {
    const r = priceCart(
      index,
      [
        latte({ qty: 2 }),
        { itemId: "cake", qty: 1, options: { weight: "2" }, addons: ["candles"] },
        { itemId: "water", qty: 3, options: {}, addons: [] },
      ],
      limits,
    );
    expect(r).toMatchObject({
      ok: true,
      subtotal: 2 * 24_000 + (100_000 + 90_000 + 5_000) + 3 * 5_000,
      totalQty: 6,
      leadMinutes: 1440,
    });
  });

  it("bo'sh savat", () => {
    expect(priceCart(index, [], limits)).toEqual({ ok: false, code: "empty" });
  });

  it("qatorlar soni chegarasi", () => {
    const many = Array.from({ length: 6 }, () => ({ itemId: "water", qty: 1, options: {}, addons: [] }));
    expect(priceCart(index, many, limits)).toEqual({ ok: false, code: "too_many_lines" });
  });

  it("umumiy son chegarasi", () => {
    const lines: CartLineInput[] = [
      { itemId: "water", qty: 20, options: {}, addons: [] },
      { itemId: "latte", qty: 11, options: { size: "s" }, addons: [] },
    ];
    expect(priceCart(index, lines, limits)).toEqual({ ok: false, code: "too_many_items" });
  });

  it("birinchi xato qaysi taomda ekanini qaytaradi", () => {
    const r = priceCart(index, [latte(), { itemId: "ghost", qty: 1, options: {}, addons: [] }], limits);
    expect(r).toEqual({ ok: false, code: "unknown_item", itemId: "ghost" });
  });
});

describe("fromPrice", () => {
  it("variantlar narxi har xil bo'lsa 'dan'", () => {
    expect(fromPrice(testMenu.items[0]!)).toEqual({ price: 100_000, isFrom: true });
  });

  it("variantsiz taom", () => {
    expect(fromPrice(testMenu.items[2]!)).toEqual({ price: 5_000, isFrom: false });
  });
});

describe("cartErrorMessage", () => {
  it("har bir kod uchun o'zbekcha matn bor", () => {
    for (const code of [
      "empty",
      "too_many_lines",
      "too_many_items",
      "unknown_item",
      "sold_out",
      "bad_qty",
      "missing_option",
      "bad_option",
      "bad_addon",
    ] as const) {
      expect(cartErrorMessage(code).length).toBeGreaterThan(5);
    }
  });
});
