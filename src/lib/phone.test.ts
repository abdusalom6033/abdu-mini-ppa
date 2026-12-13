import { describe, expect, it } from "vitest";
import { formatUzPhone, maskUzPhone, normalizeUzPhone } from "./phone";

describe("normalizeUzPhone", () => {
  it.each([
    ["+998 90 123 45 67", "+998901234567"],
    ["901234567", "+998901234567"],
    ["998901234567", "+998901234567"],
    ["90-123-45-67", "+998901234567"],
    ["(90) 123 45 67", "+998901234567"],
    ["+998 33 555 11 22", "+998335551122"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeUzPhone(input)).toBe(expected);
  });

  it.each(["", "123", "+1 555 123 4567", "0123456789", "99890123456", "+998 10 123 45 67", "abc"])(
    "noto'g'ri: %s",
    (input) => {
      expect(normalizeUzPhone(input)).toBeNull();
    },
  );
});

describe("maskUzPhone", () => {
  it("yozilayotganda formatlaydi", () => {
    expect(maskUzPhone("")).toBe("");
    expect(maskUzPhone("9")).toBe("+998 9");
    expect(maskUzPhone("90")).toBe("+998 90");
    expect(maskUzPhone("901")).toBe("+998 90 1");
    expect(maskUzPhone("9012345")).toBe("+998 90 123 45");
    expect(maskUzPhone("901234567")).toBe("+998 90 123 45 67");
  });

  it("998 bilan boshlansa takrorlamaydi va ortiqchasini kesadi", () => {
    expect(maskUzPhone("+998901234567")).toBe("+998 90 123 45 67");
    expect(maskUzPhone("99890123456789")).toBe("+998 90 123 45 67");
  });

  it("formatUzPhone", () => {
    expect(formatUzPhone("+998901234567")).toBe("+998 90 123 45 67");
  });
});
