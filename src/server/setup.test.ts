import { describe, expect, it } from "vitest";
import { cafe } from "@/data/config";
import { autoDescription, autoShortDescription, runTelegramSetup } from "./setup";
import { TelegramError, type Bot } from "./telegram";

/** Faqat `call` ishlatiladi: har bir metod uchun tayyor javob beradi va chaqiruvlarni yozadi */
function fakeBot(replies: Record<string, unknown> = {}, failing: Record<string, TelegramError> = {}) {
  const calls: Array<{ method: string; params?: Record<string, unknown> }> = [];
  const bot = {
    call: async (method: string, params?: Record<string, unknown>) => {
      calls.push({ method, params });
      const fail = failing[method];
      if (fail) throw fail;
      return method in replies ? replies[method] : true;
    },
  } as unknown as Bot;
  return { bot, calls, methods: () => calls.map((c) => c.method) };
}

const opts = (bot: Bot) => ({ bot, botToken: "123:TOKEN", baseUrl: "https://app.example.com", cafe });

describe("runTelegramSetup", () => {
  it("webhook, buyruq, menyu tugmasi va tavsifni o'rnatadi", async () => {
    const f = fakeBot({
      getMe: { id: 1, username: "kafe_bot" },
      getMyName: { name: "cake" },
      getMyShortDescription: { short_description: "" },
      getMyDescription: { description: "" },
    });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(steps.every((s) => s.ok)).toBe(true);
    expect(f.methods()).toEqual([
      "getMe",
      "setWebhook",
      "setMyCommands",
      "setChatMenuButton",
      "getMyName",
      "setMyName",
      "getMyShortDescription",
      "setMyShortDescription",
      "getMyDescription",
      "setMyDescription",
    ]);
    const hook = f.calls.find((c) => c.method === "setWebhook")?.params;
    expect(hook?.url).toBe("https://app.example.com/api/telegram");
    expect(hook?.secret_token).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(hook?.allowed_updates).toEqual(["message", "callback_query", "pre_checkout_query"]);
    const menu = f.calls.find((c) => c.method === "setChatMenuButton")?.params as { menu_button: { web_app: { url: string } } };
    expect(menu.menu_button.web_app.url).toBe("https://app.example.com");
  });

  it("egasi BotFather'da yozgan tavsifni bosib ketmaydi", async () => {
    const f = fakeBot({
      getMe: { id: 1, username: "kafe_bot" },
      getMyShortDescription: { short_description: "Mening tavsifim" },
      getMyDescription: { description: "Uzun tavsifim" },
    });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(steps.every((s) => s.ok)).toBe(true);
    expect(f.methods()).not.toContain("setMyShortDescription");
    expect(f.methods()).not.toContain("setMyDescription");
    expect(steps.at(-1)?.detail).toBe("mavjud tavsif saqlandi");
  });

  it("avval o'zi yozgan, lekin eskirgan tavsifni (eski kafe nomi) yangilaydi", async () => {
    const old = { ...cafe, name: "Sweet Cakes", tagline: "Tort va shirinliklar" };
    const f = fakeBot({
      getMe: { id: 1, username: "kafe_bot" },
      getMyShortDescription: { short_description: autoShortDescription(old) },
      getMyDescription: { description: autoDescription(old) },
    });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(steps.at(-1)).toMatchObject({ ok: true, detail: "yozildi: qisqa tavsif, tavsif" });
    const short = f.calls.find((c) => c.method === "setMyShortDescription")?.params?.short_description;
    const long = f.calls.find((c) => c.method === "setMyDescription")?.params?.description;
    expect(short).toBe(autoShortDescription(cafe));
    expect(long).toBe(autoDescription(cafe));
    expect(String(long)).toContain(cafe.name);
    expect(String(long)).not.toContain("Sweet Cakes");
  });

  it("bot nomi: config dagi botName ga o'rnatiladi, bir xil bo'lsa qayta yozilmaydi", async () => {
    const f = fakeBot({ getMe: { id: 1, username: "kafe_bot" }, getMyName: { name: "cake" } });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(f.calls.find((c) => c.method === "setMyName")?.params).toEqual({ name: cafe.botName });
    expect(steps.find((s) => s.step === "Bot nomi")).toMatchObject({ ok: true, detail: `o'rnatildi: ${cafe.botName}` });

    const same = fakeBot({ getMe: { id: 1, username: "kafe_bot" }, getMyName: { name: cafe.botName } });
    const steps2 = await runTelegramSetup(opts(same.bot));
    expect(same.methods()).not.toContain("setMyName");
    expect(steps2.find((s) => s.step === "Bot nomi")?.detail).toBe("o'zgarishsiz");
  });

  it("botName berilmasa nomga tegilmaydi", async () => {
    const f = fakeBot({ getMe: { id: 1, username: "kafe_bot" } });
    await runTelegramSetup({ ...opts(f.bot), cafe: { ...cafe, botName: undefined } });
    expect(f.methods()).not.toContain("getMyName");
    expect(f.methods()).not.toContain("setMyName");
  });

  it("o'zi yozgan tavsif allaqachon to'g'ri bo'lsa qayta yozmaydi", async () => {
    const f = fakeBot({
      getMe: { id: 1, username: "kafe_bot" },
      getMyShortDescription: { short_description: autoShortDescription(cafe) },
      getMyDescription: { description: autoDescription(cafe) },
    });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(f.methods()).not.toContain("setMyShortDescription");
    expect(f.methods()).not.toContain("setMyDescription");
    expect(steps.at(-1)?.detail).toBe("mavjud tavsif saqlandi");
  });

  it("token noto'g'ri bo'lsa (getMe xato) to'xtaydi va tokenni oshkor qilmaydi", async () => {
    const f = fakeBot({}, { getMe: new TelegramError("getMe", 401, "Unauthorized") });
    const steps = await runTelegramSetup(opts(f.bot));
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ ok: false, detail: "401 Unauthorized" });
    expect(JSON.stringify(steps)).not.toContain("TOKEN");
    expect(f.methods()).toEqual(["getMe"]);
  });

  it("bitta qadam xato bersa, qolganlari baribir bajariladi", async () => {
    const f = fakeBot(
      { getMe: { id: 1, username: "kafe_bot" }, getMyShortDescription: {}, getMyDescription: {} },
      { setMyCommands: new TelegramError("setMyCommands", 400, "Bad Request") },
    );
    const steps = await runTelegramSetup(opts(f.bot));
    expect(steps.find((s) => s.step.startsWith("Buyruqlar"))).toMatchObject({ ok: false, detail: "400 Bad Request" });
    expect(steps.filter((s) => s.ok).length).toBe(steps.length - 1);
    expect(f.methods()).toContain("setChatMenuButton");
  });
});
