import { describe, expect, it } from "vitest";
import { createLimiter } from "./rate-limit";

describe("createLimiter", () => {
  it("limitgacha ruxsat beradi, undan keyin rad etadi", () => {
    const l = createLimiter(3, 60_000);
    expect(l.check("a", 0).ok).toBe(true);
    expect(l.check("a", 1_000).ok).toBe(true);
    expect(l.check("a", 2_000).ok).toBe(true);
    const fourth = l.check("a", 3_000);
    expect(fourth.ok).toBe(false);
    if (!fourth.ok) expect(fourth.retryAfterMs).toBe(57_000);
  });

  it("foydalanuvchilar bir-biriga xalaqit bermaydi", () => {
    const l = createLimiter(1, 60_000);
    expect(l.check("a", 0).ok).toBe(true);
    expect(l.check("b", 0).ok).toBe(true);
    expect(l.check("a", 1).ok).toBe(false);
  });

  it("oyna o'tgach yana ruxsat beradi", () => {
    const l = createLimiter(2, 10_000);
    l.check("a", 0);
    l.check("a", 1_000);
    expect(l.check("a", 5_000).ok).toBe(false);
    expect(l.check("a", 10_500).ok).toBe(true); // birinchi urinish eskirdi
    expect(l.check("a", 10_600).ok).toBe(false);
  });

  it("rad etilgan urinish hisobni uzaytirmaydi", () => {
    const l = createLimiter(1, 10_000);
    l.check("a", 0);
    for (let t = 1; t < 9_000; t += 1_000) expect(l.check("a", t).ok).toBe(false);
    expect(l.check("a", 10_001).ok).toBe(true);
  });

  it("max=0 cheklovni o'chiradi", () => {
    const l = createLimiter(0, 10_000);
    for (let i = 0; i < 50; i++) expect(l.check("a", i).ok).toBe(true);
  });
});
