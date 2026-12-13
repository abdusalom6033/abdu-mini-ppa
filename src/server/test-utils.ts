// Faqat testlar uchun: Telegram'ga bormaydigan soxta bot.
import { createHmac } from "node:crypto";
import type { Bot } from "./telegram";
import type { TgMessage } from "./tg-types";

export interface Call {
  fn: string;
  args: unknown[];
}

export function makeFakeBot() {
  const calls: Call[] = [];
  const failures: Array<{ fn: string; error: Error; when?: (args: unknown[]) => boolean }> = [];
  let nextMsgId = 500;

  async function record<T>(fn: string, args: unknown[], result: T): Promise<T> {
    calls.push({ fn, args });
    const failure = failures.find((f) => f.fn === fn && (!f.when || f.when(args)));
    if (failure) throw failure.error;
    return result;
  }

  const bot: Bot = {
    call: ((method: string, params?: Record<string, unknown>) =>
      record(`call:${method}`, [params], {})) as Bot["call"],
    sendMessage: (chatId, text, opts) =>
      record("sendMessage", [chatId, text, opts], {
        message_id: nextMsgId++,
        chat: { id: Number(chatId), type: "private" },
        date: 0,
      } as TgMessage),
    sendLocation: (chatId, lat, lng, opts) =>
      record("sendLocation", [chatId, lat, lng, opts], {
        message_id: nextMsgId++,
        chat: { id: Number(chatId), type: "private" },
        date: 0,
      } as TgMessage),
    sendChatAction: (chatId, action) => record("sendChatAction", [chatId, action], true),
    editReplyMarkup: (chatId, messageId, markup) => record("editReplyMarkup", [chatId, messageId, markup], undefined),
    deleteMessage: (chatId, messageId) => record("deleteMessage", [chatId, messageId], undefined),
    answerCallback: (id, text, alert) => record("answerCallback", [id, text, alert], undefined),
    answerPreCheckout: (id, ok, err) => record("answerPreCheckout", [id, ok, err], undefined),
    createInvoiceLink: (params) => record("createInvoiceLink", [params], "https://t.me/$fake-invoice"),
  };

  return {
    bot,
    calls,
    of: (fn: string) => calls.filter((c) => c.fn === fn),
    failOn(fn: string, error: Error, when?: (args: unknown[]) => boolean) {
      failures.push({ fn, error, when });
    },
  };
}

/** Telegram Mini App initData ni haqiqiydek imzolaydi (testlar va e2e uchun) */
export function signInitData(
  botToken: string,
  user: Record<string, unknown>,
  authDateSec: number,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams({ auth_date: String(authDateSec), user: JSON.stringify(user), ...extra });
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  params.set("hash", createHmac("sha256", secret).update(dataCheckString).digest("hex"));
  return params.toString();
}
