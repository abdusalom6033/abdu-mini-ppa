import { describe, expect, it } from "vitest";
import { TelegramError, createBot } from "./telegram";

const TOKEN = "123456:SECRET-token-value";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("createBot", () => {
  it("so'rovni to'g'ri manzilga yuboradi va natijani qaytaradi", async () => {
    let seenUrl = "";
    let seenBody: unknown;
    const bot = createBot({
      token: TOKEN,
      apiBase: "http://tg.test/",
      fetchImpl: (async (url: string, init?: RequestInit) => {
        seenUrl = url;
        seenBody = JSON.parse(String(init?.body));
        return jsonResponse({ ok: true, result: { message_id: 42, chat: { id: 1, type: "private" }, date: 0 } });
      }) as typeof fetch,
    });
    const msg = await bot.sendMessage(1, "salom", { disable_notification: true });
    expect(msg.message_id).toBe(42);
    expect(seenUrl).toBe(`http://tg.test/bot${TOKEN}/sendMessage`);
    expect(seenBody).toMatchObject({ chat_id: 1, text: "salom", parse_mode: "HTML", disable_notification: true });
  });

  it("Telegram xatosini TelegramError ga aylantiradi", async () => {
    const bot = createBot({
      token: TOKEN,
      fetchImpl: (async () =>
        jsonResponse({ ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" }, 403)) as typeof fetch,
    });
    const err = await bot.sendMessage(1, "x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TelegramError);
    expect(err).toMatchObject({ code: 403, cannotMessageUser: true });
  });

  it("'message is not modified' ni taniydi", async () => {
    const e = new TelegramError("editMessageReplyMarkup", 400, "Bad Request: message is not modified");
    expect(e.notModified).toBe(true);
    expect(e.cannotMessageUser).toBe(false);
  });

  it("tarmoq xatosida token xabarga tushmaydi", async () => {
    const bot = createBot({
      token: TOKEN,
      fetchImpl: (async () => {
        throw new TypeError(`fetch failed: https://api.telegram.org/bot${TOKEN}/sendMessage`);
      }) as typeof fetch,
    });
    const err = (await bot.sendMessage(1, "x").catch((e: unknown) => e)) as TelegramError;
    expect(err).toBeInstanceOf(TelegramError);
    expect(err.message).not.toContain(TOKEN);
    expect(String(err.stack)).not.toContain(TOKEN);
  });

  it("yaroqsiz javobni xato sifatida qaytaradi", async () => {
    const bot = createBot({ token: TOKEN, fetchImpl: (async () => new Response("<html>", { status: 502 })) as typeof fetch });
    await expect(bot.sendMessage(1, "x")).rejects.toMatchObject({ code: 502 });
  });

  it("invoice havolasini qaytaradi", async () => {
    const bot = createBot({
      token: TOKEN,
      fetchImpl: (async () => jsonResponse({ ok: true, result: "https://t.me/$abc" })) as typeof fetch,
    });
    await expect(
      bot.createInvoiceLink({
        title: "t",
        description: "d",
        payload: "p",
        provider_token: "x",
        currency: "UZS",
        prices: [{ label: "a", amount: 100 }],
      }),
    ).resolves.toBe("https://t.me/$abc");
  });
});
