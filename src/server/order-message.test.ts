import { describe, expect, it } from "vitest";
import { computeTotals } from "@/lib/geo";
import { testCafe, tashkent } from "@/lib/fixtures";
import type { ResolvedLine } from "@/lib/pricing";
import {
  NOOP_CB,
  adminKeyboard,
  adminOrderText,
  adminPaidNotice,
  customerPaidNotice,
  customerReceipt,
  customerStatusText,
  decodeCb,
  encodeCb,
  encodeInvoicePayload,
  esc,
  mapLinks,
  parseInvoicePayload,
  payCode,
  statusAfter,
  welcomeText,
  type CbAct,
  type CbCtx,
  type OrderStatus,
  type PayCode,
  type PlacedOrder,
} from "./order-message";

const bytes = (s: string) => new TextEncoder().encode(s).length;

const line = (over: Partial<ResolvedLine> = {}): ResolvedLine => ({
  key: "latte|size=m|syrup",
  itemId: "latte",
  name: "Latte",
  qty: 2,
  unitPrice: 27_000,
  total: 54_000,
  details: ["350 ml", "Sirop"],
  leadMinutes: 0,
  ...over,
});

const NOW = tashkent(2026, 12, 14, 12, 0);

function order(over: Partial<PlacedOrder> = {}): PlacedOrder {
  const lines = over.lines ?? [line()];
  const subtotal = lines.reduce((n, l) => n + l.total, 0);
  return {
    no: "K7F2",
    createdAt: NOW,
    mode: "pickup",
    customer: { id: 777, username: "abdu", name: "Abdu", phone: "+998901234567" },
    schedule: { type: "asap" },
    lines,
    totals: computeTotals(testCafe, subtotal, "pickup", null),
    payment: "cash",
    testPayment: false,
    ...over,
  };
}

describe("esc", () => {
  it("HTML belgilarini xavfsiz qiladi", () => {
    expect(esc("<b>&</b>")).toBe("&lt;b&gt;&amp;&lt;/b&gt;");
    expect(esc("oddiy matn")).toBe("oddiy matn");
  });
});

describe("callback_data", () => {
  const acts: CbAct[] = ["ok", "go", "dn", "no"];
  const pays: PayCode[] = ["c", "mw", "mp", "kw", "kp"];

  it("hamma kombinatsiya kodlanadi va qaytadan o'qiladi", () => {
    for (const act of acts) {
      for (const pay of pays) {
        for (const mode of ["d", "p"] as const) {
          const ctx: CbCtx = { mode, pay, uid: 5_123_456_789, no: "K7F2" };
          expect(decodeCb(encodeCb(act, ctx))).toEqual({ act, ...ctx });
        }
      }
    }
  });

  it("eng uzun holatda ham 64 baytdan oshmaydi", () => {
    const data = encodeCb("ok", { mode: "d", pay: "mp", uid: 999_999_999_999_999, no: "ABCDEFGH" });
    expect(bytes(data)).toBeLessThanOrEqual(64);
  });

  it("noto'g'ri ma'lumotni rad etadi", () => {
    const good = "o:ok:d:c:777:K7F2";
    expect(decodeCb(good)).not.toBeNull();
    for (const bad of [
      "",
      "o:nop",
      "x:ok:d:c:777:K7F2",
      "o:zz:d:c:777:K7F2",
      "o:ok:x:c:777:K7F2",
      "o:ok:d:zz:777:K7F2",
      "o:ok:d:c:abc:K7F2",
      "o:ok:d:c:-5:K7F2",
      "o:ok:d:c:777:k7f2",
      "o:ok:d:c:777:K7F2:extra",
      "o:ok:d:c:777",
      "o:ok:d:c:7777777777777777:K7F2",
    ]) {
      expect(decodeCb(bad), bad).toBeNull();
    }
  });

  it("payCode", () => {
    expect(payCode("cash", false)).toBe("c");
    expect(payCode("cash", true)).toBe("c");
    expect(payCode("payme", false)).toBe("mw");
    expect(payCode("payme", true)).toBe("mp");
    expect(payCode("click", false)).toBe("kw");
    expect(payCode("click", true)).toBe("kp");
  });

  it("statusAfter", () => {
    expect(statusAfter("ok")).toBe("accepted");
    expect(statusAfter("go")).toBe("onway");
    expect(statusAfter("dn")).toBe("done");
    expect(statusAfter("no")).toBe("rejected");
  });
});

describe("invoice payload", () => {
  it("aylanib o'qiladi va 128 baytdan oshmaydi", () => {
    const p = { no: "K7F2", uid: 5_123_456_789, adminMsgId: 987_654, mode: "d", method: "click" } as const;
    const raw = encodeInvoicePayload(p);
    expect(bytes(raw)).toBeLessThanOrEqual(128);
    expect(parseInvoicePayload(raw)).toEqual(p);
    expect(parseInvoicePayload(encodeInvoicePayload({ ...p, method: "payme", mode: "p" }))).toMatchObject({
      method: "payme",
      mode: "p",
    });
  });

  it("noto'g'ri payload'ni rad etadi", () => {
    for (const bad of ["", "i:K7F2", "x:K7F2:1:2:d:m", "i:k7f2:1:2:d:m", "i:K7F2:a:2:d:m", "i:K7F2:1:2:x:m", "i:K7F2:1:2:d:z"]) {
      expect(parseInvoicePayload(bad), bad).toBeNull();
    }
  });
});

describe("adminKeyboard", () => {
  const ctxDelivery: CbCtx = { mode: "d", pay: "c", uid: 777, no: "K7F2" };
  const ctxPickup: CbCtx = { mode: "p", pay: "mp", uid: 777, no: "K7F2" };
  const actionsOf = (status: OrderStatus, ctx: CbCtx): CbAct[] =>
    adminKeyboard(status, ctx)
      .inline_keyboard.flat()
      .map((b) => (b.callback_data ? decodeCb(b.callback_data)?.act : undefined))
      .filter((a): a is CbAct => a !== undefined);

  it("har holatda faqat o'sha holatga mos tugmalar chiqadi", () => {
    expect(actionsOf("new", ctxDelivery)).toEqual(["ok", "no"]);
    expect(actionsOf("accepted", ctxDelivery)).toEqual(["go", "no"]);
    expect(actionsOf("onway", ctxDelivery)).toEqual(["dn"]);
    for (const s of ["done", "rejected", "waiting", "payfail"] as const) expect(actionsOf(s, ctxDelivery)).toEqual([]);
  });

  it("yetkazish va olib ketish yozuvlari farq qiladi", () => {
    const text = (status: OrderStatus, ctx: CbCtx) =>
      adminKeyboard(status, ctx)
        .inline_keyboard.flat()
        .map((b) => b.text)
        .join("|");
    expect(text("accepted", ctxDelivery)).toContain("Yo'lga chiqdi");
    expect(text("accepted", ctxPickup)).toContain("Tayyor");
    expect(text("onway", ctxDelivery)).toContain("Yetkazildi");
    expect(text("onway", ctxPickup)).toContain("Topshirildi");
  });

  it("to'lov holati har doim ko'rinadi, barcha callback'lar 64 baytdan kichik", () => {
    const all: OrderStatus[] = ["new", "accepted", "onway", "done", "rejected", "waiting", "payfail"];
    for (const s of all) {
      const buttons = adminKeyboard(s, ctxPickup).inline_keyboard.flat();
      for (const b of buttons) expect(bytes(b.callback_data ?? "")).toBeLessThanOrEqual(64);
    }
    expect(adminKeyboard("new", ctxPickup).inline_keyboard.flat().map((b) => b.text).join("|")).toContain("Payme: to'langan");
    expect(adminKeyboard("waiting", { ...ctxPickup, pay: "mw" }).inline_keyboard.flat()[0]?.callback_data).toBe(NOOP_CB);
  });
});

describe("adminOrderText", () => {
  it("naqd pickup buyurtma: asosiy ma'lumotlar bor", () => {
    const text = adminOrderText(order(), testCafe);
    expect(text).toContain("#K7F2");
    expect(text).toContain("Olib ketish");
    expect(text).toContain("Vaqti: <b>Imkon qadar tez</b>");
    expect(text).toContain("+998 90 123 45 67");
    expect(text).toContain("@abdu");
    expect(text).toContain("tg://user?id=777");
    expect(text).toContain("2 × Latte");
    expect(text).toContain("350 ml, Sirop");
    expect(text).toContain("JAMI: 54 000 so'm");
    expect(text).toContain("Naqd pul");
    expect(text).not.toContain("kutilmoqda");
  });

  it("yetkazish: manzil, xarita havolalari, masofa va narx", () => {
    const o = order({
      mode: "delivery",
      address: { text: "Amir Temur ko'chasi 5", entrance: "3-kirish, 2-qavat", landmark: "Bank yonida" },
      location: { lat: 41.315, lng: 69.245 },
      distanceKm: 0.9,
      totals: computeTotals(testCafe, 54_000, "delivery", { deliverable: true, distanceKm: 0.9, fee: 8_000, tierIndex: 0 }),
    });
    const text = adminOrderText(o, testCafe);
    expect(text).toContain("Yetkazib berish");
    expect(text).toContain("Amir Temur ko'chasi 5");
    expect(text).toContain("3-kirish, 2-qavat");
    expect(text).toContain("Bank yonida");
    expect(text).toContain("https://www.google.com/maps?q=41.315000,69.245000");
    expect(text).toContain("yandex.com/maps/?pt=69.245000,41.315000");
    expect(text).toContain("Yetkazish (0.9 km): 8 000 so'm");
    expect(text).toContain("JAMI: 62 000 so'm");
  });

  it("bepul yetkazish ko'rsatiladi", () => {
    const o = order({
      mode: "delivery",
      address: { text: "Manzil 1" },
      location: { lat: 41.315, lng: 69.245 },
      totals: computeTotals(testCafe, 300_000, "delivery", { deliverable: true, distanceKm: 1, fee: 8_000, tierIndex: 0 }),
      lines: [line({ total: 300_000, qty: 10, unitPrice: 30_000 })],
    });
    expect(adminOrderText(o, testCafe)).toContain("bepul");
  });

  it("foydalanuvchi matnlari HTML'dan tozalanadi", () => {
    const o = order({
      customer: { id: 1, username: "x_y", name: "<b>Hack</b> & Co", phone: "+998901234567" },
      comment: "<script>alert(1)</script>",
      lines: [line({ name: "Pirog <i>", details: ["a<b"] })],
    });
    const text = adminOrderText(o, testCafe);
    expect(text).not.toContain("<script>");
    expect(text).not.toContain("<b>Hack</b>");
    expect(text).toContain("&lt;b&gt;Hack&lt;/b&gt; &amp; Co");
    expect(text).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(text).toContain("Pirog &lt;i&gt;");
  });

  it("karta buyurtma: to'lov kutilmoqda va sinov rejimi belgilanadi", () => {
    const text = adminOrderText(order({ payment: "payme", testPayment: true }), testCafe);
    expect(text).toContain("Payme");
    expect(text).toContain("to'lov kutilmoqda");
    expect(text).toContain("SINOV REJIMI");
    expect(adminOrderText(order({ payment: "click" }), testCafe)).not.toContain("SINOV");
  });

  it("vaqtga buyurtma: aniq vaqt yoziladi", () => {
    const at = tashkent(2026, 12, 15, 14, 0);
    const text = adminOrderText(order({ schedule: { type: "time", at } }), testCafe);
    expect(text).toMatch(/Vaqti: <b>Ertaga, 14:00<\/b>/);
  });

  it("katta buyurtma 4096 belgidan oshmaydi", () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      line({ itemId: `x${i}`, name: `Juda uzun nomli mahsulot ${i} ${"x".repeat(40)}`, details: ["katta hajm", "qo'shimcha sirop", "yong'oq"], total: 10_000, qty: 1 }),
    );
    const text = adminOrderText(order({ lines: many, comment: "k".repeat(300) }), testCafe);
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).toContain("#K7F2");
    expect(text).toContain("JAMI:");
    expect(text).toContain("yana");
  });

  it("mapLinks", () => {
    expect(mapLinks({ lat: 1, lng: 2 })).toContain("google.com/maps?q=1.000000,2.000000");
  });
});

describe("mijoz xabarlari", () => {
  it("chek", () => {
    const text = customerReceipt(order(), testCafe);
    expect(text).toContain("#K7F2");
    expect(text).toContain("Jami: 54 000 so'm");
    expect(text).toContain("Naqd pul");
  });

  it("to'lov qabul qilindi", () => {
    const text = customerPaidNotice("K7F2", 54_000, "click");
    expect(text).toContain("Click");
    expect(text).toContain("54 000 so'm");
    const admin = adminPaidNotice({ no: "K7F2", method: "payme", totalSom: 54_000, test: true });
    expect(admin).toContain("SINOV REJIMI");
    expect(adminPaidNotice({ no: "K7F2", method: "payme", totalSom: 54_000, test: false })).not.toContain("SINOV");
  });

  it("holat xabarlari", () => {
    const d = { no: "K7F2", mode: "d" as const, paid: false, when: null };
    const p = { ...d, mode: "p" as const };
    expect(customerStatusText("ok", d, testCafe)).toContain("40–60 daqiqa");
    expect(customerStatusText("ok", p, testCafe)).toContain("20 daqiqada");
    expect(customerStatusText("ok", { ...d, when: "Ertaga, 14:00" }, testCafe)).toContain("Ertaga, 14:00");
    expect(customerStatusText("ok", { ...d, when: "Imkon qadar tez" }, testCafe)).toContain("40–60");
    expect(customerStatusText("go", d, testCafe)).toContain("yo'lda");
    expect(customerStatusText("go", p, testCafe)).toContain("tayyor");
    expect(customerStatusText("go", p, testCafe)).toContain("Test manzil");
    expect(customerStatusText("dn", d, testCafe)).toContain("yakunlandi");
    expect(customerStatusText("no", d, testCafe)).toContain("+998901112233");
    expect(customerStatusText("no", d, testCafe)).not.toContain("pulni qaytarish");
    expect(customerStatusText("no", { ...d, paid: true }, testCafe)).toContain("pulni qaytarish");
  });

  it("salomlashish ismni tozalaydi", () => {
    expect(welcomeText("<i>Ali</i>", testCafe)).toContain("&lt;i&gt;Ali&lt;/i&gt;");
  });
});
