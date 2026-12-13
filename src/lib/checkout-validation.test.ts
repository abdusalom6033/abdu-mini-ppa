import { describe, expect, it } from "vitest";
import { firstErrorKey, validateCheckout, type CheckoutInput } from "./checkout-validation";
import { testCafe } from "./fixtures";
import { formatSom } from "./money";

const good: CheckoutInput = {
  mode: "delivery",
  name: "Abdu",
  phone: "+998 90 123 45 67",
  addressText: "Amir Temur 5",
  location: { lat: 41.315, lng: 69.245 },
  subtotal: 60_000,
  schedule: { type: "asap" },
};

describe("validateCheckout", () => {
  it("hammasi to'g'ri bo'lsa xato yo'q", () => {
    expect(validateCheckout(testCafe, good)).toEqual({});
    expect(validateCheckout(testCafe, { ...good, mode: "pickup", location: null, addressText: "", subtotal: 1_000 })).toEqual({});
  });

  it("yetkazishda joylashuv, manzil va minimal summa tekshiriladi", () => {
    const e = validateCheckout(testCafe, { ...good, location: null, addressText: " a ", subtotal: 10_000 });
    expect(Object.keys(e)).toEqual(["location", "address", "min"]);
    expect(e.min).toContain(formatSom(50_000));
  });

  it("hududdan tashqarida", () => {
    const e = validateCheckout(testCafe, { ...good, location: { lat: 41.5, lng: 69.5 } });
    expect(e.location).toContain("yetkazib bera olmaymiz");
    expect(e.location).toContain("6 km");
  });

  it("ism, telefon, vaqt", () => {
    const e = validateCheckout(testCafe, { ...good, name: " ", phone: "123", schedule: null });
    expect(Object.keys(e)).toEqual(["time", "name", "phone"]);
  });

  it("firstErrorKey sahifa tartibida", () => {
    expect(firstErrorKey({ phone: "x", name: "y" })).toBe("name");
    expect(firstErrorKey({ min: "x", location: "y" })).toBe("location");
    expect(firstErrorKey({})).toBeNull();
  });
});
