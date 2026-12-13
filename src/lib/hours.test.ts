import { describe, expect, it } from "vitest";
import { tashkent, testCafe } from "./fixtures";
import {
  asapAllowed,
  formatHHMM,
  getOpenStatus,
  getSlotDays,
  isOpenAt,
  isValidSlot,
  localMidnight,
  parseHHMM,
  toLocal,
  windowOf,
} from "./hours";

// 2026-12-14 = dushanba, 18 = juma, 19 = shanba (dam olish), 20 = yakshanba, 21 = dushanba

describe("parseHHMM / formatHHMM", () => {
  it("vaqtni daqiqaga aylantiradi", () => {
    expect(parseHHMM("09:30")).toBe(570);
    expect(parseHHMM("0:00")).toBe(0);
    expect(parseHHMM("24:00")).toBe(1440);
  });

  it("noto'g'ri vaqtda xato beradi", () => {
    expect(() => parseHHMM("25:00")).toThrow();
    expect(() => parseHHMM("10:75")).toThrow();
    expect(() => parseHHMM("abc")).toThrow();
    expect(() => parseHHMM("24:30")).toThrow();
  });

  it("formatHHMM sutkadan oshganini aylantiradi", () => {
    expect(formatHHMM(570)).toBe("09:30");
    expect(formatHHMM(1530)).toBe("01:30");
    expect(formatHHMM(1440)).toBe("00:00");
  });
});

describe("toLocal", () => {
  it("Toshkent vaqti va hafta kuni", () => {
    expect(toLocal(tashkent(2026, 12, 14, 10, 0), 300)).toMatchObject({
      year: 2026,
      month: 12,
      day: 14,
      weekday: 1,
      minutes: 600,
      dateKey: "2026-12-14",
    });
  });

  it("UTC bo'yicha kecha, Toshkentda ertasi kun", () => {
    expect(toLocal(Date.UTC(2026, 11, 14, 21, 0), 300)).toMatchObject({ day: 15, weekday: 2, minutes: 120 });
  });

  it("localMidnight", () => {
    expect(localMidnight(tashkent(2026, 12, 14, 15, 30), 300)).toBe(tashkent(2026, 12, 14, 0, 0));
  });
});

describe("windowOf", () => {
  it("oddiy va tunda yopiladigan smena", () => {
    expect(windowOf({ open: "09:00", close: "22:00" })).toEqual({ start: 540, end: 1320 });
    expect(windowOf({ open: "09:00", close: "02:00" })).toEqual({ start: 540, end: 1560 });
    expect(windowOf(null)).toBeNull();
  });
});

describe("getOpenStatus", () => {
  it("ish vaqtida ochiq", () => {
    const s = getOpenStatus(testCafe, tashkent(2026, 12, 14, 10, 0));
    expect(s).toMatchObject({ open: true, closesAtMinutes: 1320, minutesUntilClose: 720 });
  });

  it("ochilishdan oldin yopiq, bugun ochiladi", () => {
    const s = getOpenStatus(testCafe, tashkent(2026, 12, 14, 8, 0));
    expect(s.open).toBe(false);
    expect(s.nextOpen).toEqual({ ms: tashkent(2026, 12, 14, 9, 0), dayOffset: 0, minutes: 540 });
  });

  it("yopilgandan keyin ertaga ochiladi", () => {
    const s = getOpenStatus(testCafe, tashkent(2026, 12, 14, 22, 30));
    expect(s.open).toBe(false);
    expect(s.nextOpen).toEqual({ ms: tashkent(2026, 12, 15, 9, 0), dayOffset: 1, minutes: 540 });
  });

  it("yopilish vaqtining o'zida yopiq", () => {
    expect(isOpenAt(testCafe, tashkent(2026, 12, 14, 22, 0))).toBe(false);
    expect(isOpenAt(testCafe, tashkent(2026, 12, 14, 21, 59))).toBe(true);
  });

  it("juma kechasi yarim tundan keyin ham ochiq (02:00 gacha)", () => {
    const fri = getOpenStatus(testCafe, tashkent(2026, 12, 18, 23, 0));
    expect(fri).toMatchObject({ open: true, closesAtMinutes: 1560, minutesUntilClose: 180 });

    const sat = getOpenStatus(testCafe, tashkent(2026, 12, 19, 1, 0));
    expect(sat).toMatchObject({ open: true, closesAtMinutes: 120, minutesUntilClose: 60 });

    expect(isOpenAt(testCafe, tashkent(2026, 12, 19, 3, 0))).toBe(false);
  });

  it("dam olish kuni yopiq, keyingi ochilish yakshanba", () => {
    const s = getOpenStatus(testCafe, tashkent(2026, 12, 19, 12, 0));
    expect(s.open).toBe(false);
    expect(s.nextOpen).toEqual({ ms: tashkent(2026, 12, 20, 10, 0), dayOffset: 1, minutes: 600 });
  });

  it("hech qachon ochilmasa nextOpen yo'q", () => {
    const never = { ...testCafe, hours: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null } };
    expect(getOpenStatus(never, tashkent(2026, 12, 14, 12, 0))).toEqual({ open: false });
  });
});

describe("asapAllowed", () => {
  it("yopilishgacha yetarli vaqt bo'lsa ruxsat", () => {
    expect(asapAllowed(testCafe, tashkent(2026, 12, 14, 21, 0), 0)).toBe(true);
    expect(asapAllowed(testCafe, tashkent(2026, 12, 14, 21, 30), 0)).toBe(true);
  });

  it("yopilishga 30 daqiqadan kam qolsa ruxsat yo'q", () => {
    expect(asapAllowed(testCafe, tashkent(2026, 12, 14, 21, 45), 0)).toBe(false);
  });

  it("oldindan buyurtma talab qiladigan taom bo'lsa ruxsat yo'q", () => {
    expect(asapAllowed(testCafe, tashkent(2026, 12, 14, 12, 0), 1440)).toBe(false);
  });

  it("yopiq vaqtda ruxsat yo'q", () => {
    expect(asapAllowed(testCafe, tashkent(2026, 12, 14, 7, 0), 0)).toBe(false);
  });
});

describe("getSlotDays", () => {
  const monday10 = tashkent(2026, 12, 14, 10, 0);

  it("bugun: hozirdan 30 daqiqa keyin boshlanadi, yopilishdan 30 daqiqa oldin tugaydi", () => {
    const days = getSlotDays(testCafe, monday10, 0);
    expect(days).toHaveLength(4);
    const today = days[0]!;
    expect(today.dayOffset).toBe(0);
    expect(today.slots[0]).toEqual({ ms: tashkent(2026, 12, 14, 10, 30), label: "10:30" });
    expect(today.slots.at(-1)?.label).toBe("21:30");
    expect(today.slots).toHaveLength(45);
  });

  it("ertasi kun ish vaqti boshidan boshlanadi", () => {
    const tomorrow = getSlotDays(testCafe, monday10, 0)[1]!;
    expect(tomorrow).toMatchObject({ dayOffset: 1, dateKey: "2026-12-15", weekday: 2 });
    expect(tomorrow.slots[0]?.label).toBe("09:00");
  });

  it("oldindan buyurtma (24 soat) bo'lsa bugun yo'q, ertaga shu vaqtdan boshlanadi", () => {
    const days = getSlotDays(testCafe, monday10, 1440);
    expect(days[0]!.dayOffset).toBe(1);
    expect(days[0]!.slots[0]).toEqual({ ms: tashkent(2026, 12, 15, 10, 0), label: "10:00" });
  });

  it("kech bo'lsa bugun slot qolmaydi", () => {
    const days = getSlotDays(testCafe, tashkent(2026, 12, 14, 21, 50), 0);
    expect(days[0]!.dayOffset).toBe(1);
  });

  it("dam olish kuni o'tkazib yuboriladi, tungi smena keyingi kunga o'tadi", () => {
    const days = getSlotDays(testCafe, tashkent(2026, 12, 18, 10, 0), 0);
    expect(days.map((d) => d.dayOffset)).toEqual([0, 2, 3]);
    const friday = days[0]!;
    expect(friday.slots.at(-1)).toEqual({ ms: tashkent(2026, 12, 19, 1, 30), label: "01:30" });
  });

  it("o'chirib qo'yilgan bo'lsa bo'sh", () => {
    const off = { ...testCafe, scheduling: { ...testCafe.scheduling, enabled: false } };
    expect(getSlotDays(off, monday10, 0)).toEqual([]);
  });
});

describe("isValidSlot", () => {
  const now = tashkent(2026, 12, 14, 10, 0);

  it("ro'yxatdagi vaqt to'g'ri", () => {
    expect(isValidSlot(testCafe, tashkent(2026, 12, 14, 12, 0), now, 0)).toBe(true);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 17, 21, 30), now, 0)).toBe(true);
  });

  it("setkadan tashqari, o'tgan, yopiq kun va uzoq kelajak noto'g'ri", () => {
    expect(isValidSlot(testCafe, tashkent(2026, 12, 14, 12, 7), now, 0)).toBe(false);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 14, 10, 15), now, 0)).toBe(false);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 14, 23, 0), now, 0)).toBe(false);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 18, 12, 0), now, 0)).toBe(false);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 19, 12, 0), tashkent(2026, 12, 18, 10, 0), 0)).toBe(false);
  });

  it("tort uchun bugungi vaqt noto'g'ri, ertangi to'g'ri", () => {
    expect(isValidSlot(testCafe, tashkent(2026, 12, 14, 18, 0), now, 1440)).toBe(false);
    expect(isValidSlot(testCafe, tashkent(2026, 12, 15, 12, 0), now, 1440)).toBe(true);
  });
});
