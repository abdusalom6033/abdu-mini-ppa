import { describe, expect, it } from "vitest";
import { cancelSchema, orderSchema } from "./schemas";

const valid = {
  lines: [{ itemId: "latte", qty: 2, options: { size: "m" }, addons: ["syrup"] }],
  mode: "delivery",
  name: "  Abdu  ",
  phone: "+998901234567",
  address: { text: "Amir Temur 5", entrance: "", landmark: "  " },
  location: { lat: 41.3, lng: 69.2 },
  schedule: { type: "asap" },
  payment: "cash",
  comment: "  ",
};

describe("orderSchema", () => {
  it("to'g'ri so'rovni qabul qiladi va matnlarni tozalaydi", () => {
    const r = orderSchema.parse(valid);
    expect(r.name).toBe("Abdu");
    expect(r.address).toEqual({ text: "Amir Temur 5", entrance: undefined, landmark: undefined });
    expect(r.comment).toBeUndefined();
  });

  it("noma'lum maydonlarni tashlab yuboradi (narx yuborish mumkin emas)", () => {
    const r = orderSchema.parse({ ...valid, total: 1, lines: [{ ...valid.lines[0], price: 1 }] });
    expect(r).not.toHaveProperty("total");
    expect(r.lines[0]).not.toHaveProperty("price");
  });

  it.each([
    ["bo'sh savat", { lines: [] }],
    ["soni 0", { lines: [{ itemId: "a", qty: 0, options: {}, addons: [] }] }],
    ["soni kasr", { lines: [{ itemId: "a", qty: 1.5, options: {}, addons: [] }] }],
    ["soni juda katta", { lines: [{ itemId: "a", qty: 101, options: {}, addons: [] }] }],
    ["noto'g'ri rejim", { mode: "dinein" }],
    ["qisqa ism", { name: "A" }],
    ["uzun ism", { name: "x".repeat(61) }],
    ["noto'g'ri to'lov", { payment: "bitcoin" }],
    ["noto'g'ri vaqt turi", { schedule: { type: "later" } }],
    ["manfiy vaqt", { schedule: { type: "time", at: -5 } }],
    ["koordinata chegaradan tashqari", { location: { lat: 100, lng: 0 } }],
    ["uzun izoh", { comment: "k".repeat(301) }],
    ["qisqa manzil", { address: { text: "a" } }],
  ])("%s rad etiladi", (_name, patch) => {
    expect(orderSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("vaqtga buyurtmani qabul qiladi", () => {
    expect(orderSchema.parse({ ...valid, schedule: { type: "time", at: 1_800_000_000_000 } }).schedule).toEqual({
      type: "time",
      at: 1_800_000_000_000,
    });
  });
});

describe("cancelSchema", () => {
  it("tekshiradi", () => {
    expect(cancelSchema.safeParse({ orderNo: "K7F2", adminMsgId: 5, token: "abcdefghij" }).success).toBe(true);
    expect(cancelSchema.safeParse({ orderNo: "k7f2", adminMsgId: 5, token: "abcdefghij" }).success).toBe(false);
    expect(cancelSchema.safeParse({ orderNo: "K7F2", adminMsgId: 0, token: "abcdefghij" }).success).toBe(false);
    expect(cancelSchema.safeParse({ orderNo: "K7F2", adminMsgId: 5, token: "x" }).success).toBe(false);
  });
});
