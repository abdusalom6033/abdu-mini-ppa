import { describe, expect, it } from "vitest";
import { testCafe } from "./fixtures";
import { computeTotals, deliveryFeeFor, freeDeliveryKm, haversineKm, isValidLatLng, maxDeliveryKm, quoteDelivery, roadDistanceKm } from "./geo";
import type { CafeConfig, DeliveryTier } from "./types";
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
    expect(quoteDelivery(testCafe, pointAtRoadKm(0.5))).toMatchObject({ deliverable: true, fee: 8_000 });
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
    const shuffled = withTiers([...TIERS].reverse());
    expect(quoteDelivery(shuffled, pointAtRoadKm(3))).toMatchObject({ deliverable: true, fee: 12_000 });
  });
});

const TIERS: DeliveryTier[] = testCafe.delivery.pricing.kind === "tiers" ? testCafe.delivery.pricing.tiers : [];

function withTiers(tiers: DeliveryTier[]): CafeConfig {
  return { ...testCafe, delivery: { ...testCafe.delivery, pricing: { kind: "tiers", tiers } } };
}

describe("har km uchun narx (perKm)", () => {
  const perKm: CafeConfig = {
    ...testCafe,
    delivery: { ...testCafe.delivery, pricing: { kind: "perKm", freeKm: 2, perKm: 3_000, maxKm: 15 } },
  };

  it("bepul zona (chegara ham bepul)", () => {
    expect(deliveryFeeFor(perKm, 0)).toBe(0);
    expect(deliveryFeeFor(perKm, 1.4)).toBe(0);
    expect(deliveryFeeFor(perKm, 2)).toBe(0);
  });

  it("boshlangan har km uchun narx", () => {
    expect(deliveryFeeFor(perKm, 2.1)).toBe(3_000);
    expect(deliveryFeeFor(perKm, 3)).toBe(3_000);
    expect(deliveryFeeFor(perKm, 3.1)).toBe(6_000);
    expect(deliveryFeeFor(perKm, 3.4)).toBe(6_000);
    expect(deliveryFeeFor(perKm, 7.5)).toBe(18_000);
    expect(deliveryFeeFor(perKm, 15)).toBe(39_000);
  });

  it("kasr xatolari narxni oshirmaydi (1.1 - 0.1 = 1.0000000000000002)", () => {
    const odd: CafeConfig = { ...perKm, delivery: { ...perKm.delivery, pricing: { kind: "perKm", freeKm: 0.1, perKm: 1_000, maxKm: 10 } } };
    expect(deliveryFeeFor(odd, 1.1)).toBe(1_000);
    expect(deliveryFeeFor(odd, 0.3)).toBe(1_000);
    expect(deliveryFeeFor(odd, 2.1)).toBe(2_000);
  });

  it("maxKm dan uzoq: yetkazilmaydi", () => {
    expect(deliveryFeeFor(perKm, 15.1)).toBeNull();
    expect(maxDeliveryKm(perKm)).toBe(15);
    expect(quoteDelivery(perKm, pointAtRoadKm(16))).toMatchObject({ deliverable: false, maxKm: 15 });
  });

  it("xarita nuqtasidan narx", () => {
    expect(quoteDelivery(perKm, pointAtRoadKm(1))).toMatchObject({ deliverable: true, distanceKm: 1, fee: 0 });
    expect(quoteDelivery(perKm, pointAtRoadKm(3.4))).toMatchObject({ deliverable: true, distanceKm: 3.4, fee: 6_000 });
  });

  it("bepul zona radiusi", () => {
    expect(freeDeliveryKm(perKm)).toBe(2);
    expect(freeDeliveryKm(testCafe)).toBe(0);
    expect(freeDeliveryKm(withTiers([{ upToKm: 3, fee: 0 }, { upToKm: 1, fee: 0 }, { upToKm: 5, fee: 10_000 }]))).toBe(3);
  });

  it("bepul zonada narx 0, lekin freeDelivery belgisi qo'yilmaydi (u faqat summa chegarasi uchun)", () => {
    const q = quoteDelivery(perKm, pointAtRoadKm(1));
    expect(computeTotals(perKm, 100_000, "delivery", q)).toMatchObject({ deliveryFee: 0, total: 100_000, feeKnown: true, freeDelivery: false });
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
