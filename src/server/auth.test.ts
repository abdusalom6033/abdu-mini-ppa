import { describe, expect, it } from "vitest";
import { secretMatches, signCancel, verifyCancel, verifyInitData, webhookSecret } from "./auth";
import { signInitData } from "./test-utils";

const TOKEN = "123456:TEST-token";
const USER = { id: 777, first_name: "Abdu", username: "abdu" };
const NOW = Date.UTC(2026, 11, 14, 7, 0, 0);
const nowSec = NOW / 1000;

describe("verifyInitData", () => {
  it("to'g'ri imzoni qabul qiladi", () => {
    const initData = signInitData(TOKEN, USER, nowSec - 60, { start_param: "promo" });
    const r = verifyInitData(initData, TOKEN, NOW);
    expect(r).toMatchObject({ ok: true, user: { id: 777, first_name: "Abdu" }, startParam: "promo" });
  });

  it("boshqa bot tokeni bilan imzolangan ma'lumotni rad etadi", () => {
    const initData = signInitData("999:OTHER", USER, nowSec);
    expect(verifyInitData(initData, TOKEN, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("o'zgartirilgan ma'lumotni rad etadi (boshqa foydalanuvchi nomidan buyurtma berib bo'lmaydi)", () => {
    const initData = signInitData(TOKEN, USER, nowSec);
    const forged = initData.replace(encodeURIComponent('"id":777'), encodeURIComponent('"id":1'));
    expect(forged).not.toBe(initData);
    expect(verifyInitData(forged, TOKEN, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("eskirgan ma'lumotni rad etadi", () => {
    const old = signInitData(TOKEN, USER, nowSec - 3 * 24 * 3600);
    expect(verifyInitData(old, TOKEN, NOW)).toEqual({ ok: false, reason: "expired" });
    const fresh = signInitData(TOKEN, USER, nowSec - 24 * 3600);
    expect(verifyInitData(fresh, TOKEN, NOW).ok).toBe(true);
  });

  it("kelajak sanasini rad etadi", () => {
    const future = signInitData(TOKEN, USER, nowSec + 3600);
    expect(verifyInitData(future, TOKEN, NOW)).toEqual({ ok: false, reason: "malformed" });
  });

  it("bo'sh, hash'siz va foydalanuvchisiz ma'lumotni rad etadi", () => {
    expect(verifyInitData("", TOKEN, NOW)).toEqual({ ok: false, reason: "missing" });
    expect(verifyInitData("auth_date=1&user=%7B%7D", TOKEN, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyInitData(signInitData(TOKEN, USER, nowSec), "", NOW)).toEqual({ ok: false, reason: "missing" });
    const noUser = signInitData(TOKEN, { nope: true }, nowSec);
    expect(verifyInitData(noUser, TOKEN, NOW)).toEqual({ ok: false, reason: "malformed" });
  });
});

describe("webhookSecret", () => {
  it("bot tokenidan doimiy va Telegram qabul qiladigan belgilardan iborat", () => {
    const s = webhookSecret(TOKEN);
    expect(s).toBe(webhookSecret(TOKEN));
    expect(s).not.toBe(webhookSecret("1:other"));
    expect(s).toMatch(/^[A-Za-z0-9_-]{20,256}$/);
    expect(s).not.toContain(TOKEN);
  });

  it("secretMatches", () => {
    const s = webhookSecret(TOKEN);
    expect(secretMatches(s, s)).toBe(true);
    expect(secretMatches(`${s}x`, s)).toBe(false);
    expect(secretMatches("", s)).toBe(false);
    expect(secretMatches(null, s)).toBe(false);
    expect(secretMatches(s, "")).toBe(false);
  });
});

describe("cancel token", () => {
  it("faqat o'z buyurtmasi uchun ishlaydi", () => {
    const t = signCancel(TOKEN, "K7F2", 777, 4567);
    expect(verifyCancel(TOKEN, "K7F2", 777, 4567, t)).toBe(true);
    expect(verifyCancel(TOKEN, "K7F2", 778, 4567, t)).toBe(false);
    expect(verifyCancel(TOKEN, "K7F3", 777, 4567, t)).toBe(false);
    expect(verifyCancel(TOKEN, "K7F2", 777, 4568, t)).toBe(false);
    expect(verifyCancel("1:other", "K7F2", 777, 4567, t)).toBe(false);
  });
});
