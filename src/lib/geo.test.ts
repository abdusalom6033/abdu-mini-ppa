import { describe, expect, it } from "vitest";
import { testCafe } from "./fixtures";
import { computeTotals, haversineKm, isValidLatLng, maxDeliveryKm, quoteDelivery, roadDistanceKm } from "./geo";
import type { LatLng } from "./types";

const KM_PER_DEG = 111.195;

/** Kafedan shimolga qarab, yo'l masofasi (koeffitsient bilan) `km` bo'ladigan nuqta */
function pointAtRoadKm(km: number): LatLng {
  const straight = km / testCafe.delivery.roadFactor;
  return { lat: testCafe.location.lat + straight / KM_PER_DEG, lng: testCafe.location.lng };
}

describe("haversineKm", () => {
  it("1 daraja kenglik ~ 111.2 km", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
  });

  it("bir xil nuqta = 0", () => {
    expect(haversineKm(testCafe.location, testCafe.location)).toBe(0);
  });

  it("Toshkent ichida kichik masofa", () => {
    const d = haversineKm(testCafe.location, { lat: 41.2995, lng: 69.2401 });
    expect(d).toBeGreaterThan(1.2);
    expect(d).toBeLessThan(1.4);
  });
});

describe("isValidLatLng", () => {
  it("to'g'ri va noto'g'ri qiymatlar", () => {
    expect(isValidLatLng({ lat: 41.3, lng: 69.2 })).toBe(true);
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: 0, lng: 181 })).toBe(false);
    expect(isValidLatLng({ lat: NaN, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: "41", lng: 69 })).toBe(false);
    expect(isValidLatLng(null)).toBe(false);
  });
});

describe("quoteDelivery", () => {
  it("roadDistanceKm koeffitsientni qo'llaydi", () => {
    expect(roadDistanceKm(testCafe, pointAtRoadKm(3))).toBe(3);
  });

  it("pog'ona chegaralari (chegara shu pog'onaga kiradi)", () => {
    expect(quoteDelivery(testCafe, pointAtRoadKm(0.5))).toMatchObject({ deliverable: true, fee: 8_000, tierIndex: 0 });
    expect(quoteDelivery(testCafe, pointAtRoadKm(2))).toMatchObject({ deliverable: true, fee: 8_000 });
    expect(quoteDelivery(testCafe, pointAtRoadKm(2.1))).toMatchObject({ deliverable: true, fee: 12_000 });
    expect(quoteDelivery(testCafe, pointAtRoadKm(4))).toMatchObject({ deliverable: true, fee: 12_000 });
    expect(quoteDelivery(testCafe, pointAtRoadKm(4.1))).toMatchObject({ deliverable: true, fee: 18_000 });
    expect(quoteDelivery(testCafe, pointAtRoadKm(6))).toMatchObject({ deliverable: true, fee: 18_000 });
  });

  it("hududdan tashqari", () => {
    const q = quoteDelivery(testCafe, pointAtRoadKm(6.1));
    expect(q).toMatchObject({ deliverable: false, maxKm: 6 });
    expect(maxDeliveryKm(testCafe)).toBe(6);
  });

  it("pog'onalar tartibsiz berilsa ham to'g'ri ishlaydi", () => {
    const shuffled = { ...testCafe, delivery: { ...testCafe.delivery, tiers: [...testCafe.delivery.tiers].reverse() } };
    expect(quoteDelivery(shuffled, pointAtRoadKm(3))).toMatchObject({ deliverable: true, fee: 12_000 });
  });
});

describe("computeTotals", () => {
  const near = quoteDelivery(testCafe, pointAtRoadKm(3));
  const far = quoteDelivery(testCafe, pointAtRoadKm(9));

  it("olib ketish: yetkazish puli yo'q", () => {
    expect(computeTotals(testCafe, 100_000, "pickup", near)).toEqual({
      subtotal: 100_000,
      deliveryFee: 0,
      total: 100_000,
      feeKnown: true,
      freeDelivery: false,
    });
  });

  it("yetkazish: narx qo'shiladi", () => {
    expect(computeTotals(testCafe, 100_000, "delivery", near)).toMatchObject({
      deliveryFee: 12_000,
      total: 112_000,
      feeKnown: true,
      freeDelivery: false,
    });
  });

  it("bepul yetkazish chegarasi", () => {
    expect(computeTotals(testCafe, 249_999, "delivery", near).deliveryFee).toBe(12_000);
    expect(computeTotals(testCafe, 250_000, "delivery", near)).toMatchObject({
      deliveryFee: 0,
      total: 250_000,
      freeDelivery: true,
    });
  });

  it("freeFrom null bo'lsa hech qachon bepul emas", () => {
    const cafe = { ...testCafe, delivery: { ...testCafe.delivery, freeFrom: null } };
    expect(computeTotals(cafe, 9_999_999, "delivery", near).deliveryFee).toBe(12_000);
  });

  it("lokatsiya yo'q yoki hududdan tashqari: narx noma'lum", () => {
    expect(computeTotals(testCafe, 100_000, "delivery", null).feeKnown).toBe(false);
    expect(computeTotals(testCafe, 100_000, "delivery", far).feeKnown).toBe(false);
  });
});
