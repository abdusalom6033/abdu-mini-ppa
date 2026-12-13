import type { CafeConfig, LatLng, OrderMode } from "./types";

const EARTH_RADIUS_KM = 6371.0088;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Ikki nuqta orasidagi to'g'ri chiziq masofasi (km) */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isValidLatLng(p: unknown): p is LatLng {
  if (typeof p !== "object" || p === null) return false;
  const { lat, lng } = p as Record<string, unknown>;
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/** Taxminiy yo'l masofasi: to'g'ri chiziq x koeffitsient, 0.1 km gacha yaxlitlanadi */
export function roadDistanceKm(cafe: CafeConfig, to: LatLng): number {
  const km = haversineKm(cafe.location, to) * cafe.delivery.roadFactor;
  return Math.round(km * 10) / 10;
}

export function maxDeliveryKm(cafe: CafeConfig): number {
  const p = cafe.delivery.pricing;
  if (p.kind === "perKm") return p.maxKm;
  return p.tiers.reduce((max, t) => Math.max(max, t.upToKm), 0);
}

/** Shu masofagacha yetkazish bepul (0 = bepul zona yo'q) */
export function freeDeliveryKm(cafe: CafeConfig): number {
  const p = cafe.delivery.pricing;
  if (p.kind === "perKm") return p.freeKm;
  const sorted = [...p.tiers].sort((a, b) => a.upToKm - b.upToKm);
  let km = 0;
  for (const t of sorted) {
    if (t.fee !== 0) break;
    km = t.upToKm;
  }
  return km;
}

export type DeliveryQuote =
  | { deliverable: true; distanceKm: number; fee: number }
  | { deliverable: false; distanceKm: number; maxKm: number };

/** Masofa (km) uchun yetkazish narxi; null = bu masofaga yetkazilmaydi */
export function deliveryFeeFor(cafe: CafeConfig, distanceKm: number): number | null {
  const p = cafe.delivery.pricing;
  if (p.kind === "perKm") {
    if (distanceKm > p.maxKm) return null;
    // 0.1 km aniqlikda butun sonlar bilan hisoblanadi (3 - 2 = 1.0000000002 kabi xatolar bo'lmasin)
    const overTenths = Math.round((distanceKm - p.freeKm) * 10);
    if (overTenths <= 0) return 0;
    return Math.ceil(overTenths / 10) * p.perKm;
  }
  const tier = [...p.tiers].sort((a, b) => a.upToKm - b.upToKm).find((t) => distanceKm <= t.upToKm);
  return tier ? tier.fee : null;
}

/** Mijoz nuqtasi uchun yetkazish narxi yoki "yetkazib bo'lmaydi" */
export function quoteDelivery(cafe: CafeConfig, to: LatLng): DeliveryQuote {
  const distanceKm = roadDistanceKm(cafe, to);
  const fee = deliveryFeeFor(cafe, distanceKm);
  if (fee === null) return { deliverable: false, distanceKm, maxKm: maxDeliveryKm(cafe) };
  return { deliverable: true, distanceKm, fee };
}

export interface Totals {
  subtotal: number;
  deliveryFee: number;
  total: number;
  /** Yetkazish narxi hisoblandimi (delivery rejimida lokatsiya belgilangan bo'lsa true) */
  feeKnown: boolean;
  /** Bepul yetkazish chegarasi sabab yetkazish narxi 0 bo'ldimi */
  freeDelivery: boolean;
}

export function computeTotals(
  cafe: CafeConfig,
  subtotal: number,
  mode: OrderMode,
  quote: DeliveryQuote | null,
): Totals {
  if (mode === "pickup") {
    return { subtotal, deliveryFee: 0, total: subtotal, feeKnown: true, freeDelivery: false };
  }
  if (!quote || !quote.deliverable) {
    return { subtotal, deliveryFee: 0, total: subtotal, feeKnown: false, freeDelivery: false };
  }
  const free = cafe.delivery.freeFrom !== null && subtotal >= cafe.delivery.freeFrom;
  const deliveryFee = free ? 0 : quote.fee;
  return {
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    feeKnown: true,
    freeDelivery: free && quote.fee > 0,
  };
}
