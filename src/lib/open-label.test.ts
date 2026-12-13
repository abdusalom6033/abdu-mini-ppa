import { describe, expect, it } from "vitest";
import { testCafe, tashkent } from "./fixtures";
import { getOpenStatus } from "./hours";
import { describeLead, describeStatus } from "./open-label";

const label = (ms: number) => describeStatus(getOpenStatus(testCafe, ms), testCafe);

describe("describeStatus", () => {
  it("ochiq: yopilish vaqti ko'rsatiladi", () => {
    expect(label(tashkent(2026, 12, 14, 12, 0))).toEqual({ text: "Ochiq · 22:00 gacha", tone: "ok" });
  });

  it("yopilishga oz qolsa ogohlantiradi", () => {
    expect(label(tashkent(2026, 12, 14, 21, 40))).toEqual({ text: "Ochiq · 20 daqiqadan keyin yopiladi", tone: "warn" });
  });

  it("yopiq: bugun, ertaga va boshqa kun", () => {
    expect(label(tashkent(2026, 12, 14, 7, 0))).toEqual({ text: "Yopiq · bugun 09:00 da ochiladi", tone: "bad" });
    expect(label(tashkent(2026, 12, 14, 23, 0))).toEqual({ text: "Yopiq · ertaga 09:00 da ochiladi", tone: "bad" });
    // shanba dam olish kuni: yakshanba (ertaga) 10:00 da ochiladi
    expect(label(tashkent(2026, 12, 12, 12, 0))).toEqual({ text: "Yopiq · ertaga 10:00 da ochiladi", tone: "bad" });
    // yakshanba ham dam olish bo'lsa: dushanba
    const noSunday = { ...testCafe, hours: { ...testCafe.hours, 0: null } };
    expect(describeStatus(getOpenStatus(noSunday, tashkent(2026, 12, 12, 12, 0)), noSunday)).toEqual({
      text: "Yopiq · dushanba 09:00 da ochiladi",
      tone: "bad",
    });
  });

  it("tungi smena: juma kechasi ochiq, 02:00 gacha", () => {
    expect(label(tashkent(2026, 12, 19, 0, 30)).tone).toBe("ok");
  });
});

describe("describeLead", () => {
  it("soat va daqiqa", () => {
    expect(describeLead(1440)).toBe("24 soat");
    expect(describeLead(90)).toBe("1.5 soat");
    expect(describeLead(45)).toBe("45 daqiqa");
    expect(describeLead(60)).toBe("1 soat");
  });
});
