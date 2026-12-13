import { describe, expect, it } from "vitest";
import { formatSom, groupDigits } from "./money";

describe("money", () => {
  it("minglarni ajratadi", () => {
    expect(groupDigits(0, " ")).toBe("0");
    expect(groupDigits(999, " ")).toBe("999");
    expect(groupDigits(1000, " ")).toBe("1 000");
    expect(groupDigits(1234567, " ")).toBe("1 234 567");
  });

  it("odatiy ajratgich qator bo'linmasligi uchun ajralmas probel", () => {
    expect(groupDigits(45000)).toBe("45 000");
  });

  it("so'm qo'shadi va yaxlitlaydi", () => {
    expect(formatSom(45000, " ")).toBe("45 000 so'm");
    expect(formatSom(1499.6, " ")).toBe("1 500 so'm");
  });

  it("manfiy sonlar", () => {
    expect(groupDigits(-12000, " ")).toBe("-12 000");
    expect(groupDigits(-0.2, " ")).toBe("0");
  });
});
