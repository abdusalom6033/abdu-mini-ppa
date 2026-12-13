// Oddiy tezlik cheklovi: bir foydalanuvchi qisqa vaqtda juda ko'p buyurtma yubora olmaydi.
// Baza yo'q, shuning uchun hisob server nusxasining xotirasida turadi (har bir nusxada alohida):
// bu to'liq himoya emas, lekin oddiy spam va tasodifiy takrorlanishning oldini oladi.

export interface Limiter {
  /** `true`: ruxsat bor (urinish hisobga olindi). `false`: limitdan oshdi, `retryAfterMs` dan keyin qayta urinish mumkin */
  check(key: string, now: number): { ok: true } | { ok: false; retryAfterMs: number };
}

export function createLimiter(max: number, windowMs: number): Limiter {
  const hits = new Map<string, number[]>();
  return {
    check(key, now) {
      if (max <= 0) return { ok: true };
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return { ok: false, retryAfterMs: Math.max(1, (recent[0] ?? now) + windowMs - now) };
      }
      recent.push(now);
      hits.set(key, recent);
      // Xotira o'smasligi uchun eskirgan yozuvlarni vaqti-vaqti bilan tozalaymiz
      if (hits.size > 2000) {
        for (const [k, list] of hits) {
          if (list.every((t) => now - t >= windowMs)) hits.delete(k);
        }
      }
      return { ok: true };
    },
  };
}
