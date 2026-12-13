import { serverEnv } from "./env";
import type { InlineKeyboard, LabeledPrice, TgMessage } from "./tg-types";

/** Telegram xatosi. Xabarda token HECH QACHON bo'lmaydi. */
export class TelegramError extends Error {
  constructor(
    readonly method: string,
    readonly code: number,
    readonly description: string,
    readonly retryAfter?: number,
  ) {
    super(`Telegram ${method}: ${code} ${description}`);
    this.name = "TelegramError";
  }

  /** Bot foydalanuvchiga yoza olmaydi (u botni bloklagan yoki hali Start bosmagan) */
  get cannotMessageUser(): boolean {
    return this.code === 403 || /chat not found|bot was blocked|user is deactivated|can't initiate/i.test(this.description);
  }

  /** editMessageReplyMarkup: o'zgarish yo'q */
  get notModified(): boolean {
    return /message is not modified/i.test(this.description);
  }
}

export interface SendOptions {
  reply_markup?: InlineKeyboard;
  disable_notification?: boolean;
  reply_parameters?: { message_id: number; allow_sending_without_reply?: boolean };
}

export interface InvoiceParams {
  title: string;
  description: string;
  payload: string;
  provider_token: string;
  currency: string;
  prices: LabeledPrice[];
}

export interface Bot {
  call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
  sendMessage(chatId: string | number, text: string, opts?: SendOptions): Promise<TgMessage>;
  sendLocation(chatId: string | number, lat: number, lng: number, opts?: SendOptions): Promise<TgMessage>;
  sendChatAction(chatId: string | number, action: "typing"): Promise<boolean>;
  editReplyMarkup(chatId: string | number, messageId: number, markup: InlineKeyboard): Promise<void>;
  deleteMessage(chatId: string | number, messageId: number): Promise<void>;
  answerCallback(id: string, text?: string, alert?: boolean): Promise<void>;
  answerPreCheckout(id: string, ok: boolean, errorMessage?: string): Promise<void>;
  createInvoiceLink(params: InvoiceParams): Promise<string>;
}

interface BotOptions {
  token: string;
  apiBase?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createBot(options: BotOptions): Bot {
  const base = (options.apiBase ?? "https://api.telegram.org").replace(/\/+$/, "");
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;

  async function call<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    let res: Response;
    try {
      res = await doFetch(`${base}/bot${options.token}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      // Asl xatoda URL (ya'ni token) bo'lishi mumkin, shuning uchun uni tashlab yuboramiz.
      throw new TelegramError(method, 0, "network error");
    }

    let data: {
      ok?: boolean;
      result?: T;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    };
    try {
      data = await res.json();
    } catch {
      throw new TelegramError(method, res.status, "invalid response");
    }
    if (!data.ok) {
      throw new TelegramError(
        method,
        data.error_code ?? res.status,
        data.description ?? "unknown error",
        data.parameters?.retry_after,
      );
    }
    return data.result as T;
  }

  const htmlOpts = (o: SendOptions = {}) => ({
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...o,
  });

  return {
    call,
    sendMessage: (chatId, text, opts) => call<TgMessage>("sendMessage", { chat_id: chatId, text, ...htmlOpts(opts) }),
    sendLocation: (chatId, latitude, longitude, opts) =>
      call<TgMessage>("sendLocation", { chat_id: chatId, latitude, longitude, ...opts }),
    sendChatAction: (chatId, action) => call<boolean>("sendChatAction", { chat_id: chatId, action }),
    editReplyMarkup: async (chatId, messageId, markup) => {
      await call("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: markup });
    },
    deleteMessage: async (chatId, messageId) => {
      await call("deleteMessage", { chat_id: chatId, message_id: messageId });
    },
    answerCallback: async (id, text, alert) => {
      await call("answerCallbackQuery", { callback_query_id: id, text, show_alert: alert });
    },
    answerPreCheckout: async (id, ok, errorMessage) => {
      await call("answerPreCheckoutQuery", {
        pre_checkout_query_id: id,
        ok,
        ...(ok ? {} : { error_message: errorMessage ?? "To'lovni amalga oshirib bo'lmadi" }),
      });
    },
    createInvoiceLink: (params) => call<string>("createInvoiceLink", { ...params }),
  };
}

/** Muhit o'zgaruvchilaridan bot yaratadi. Token yo'q bo'lsa null. */
export function botFromEnv(): Bot | null {
  const token = serverEnv.botToken();
  if (!token) return null;
  return createBot({ token, apiBase: serverEnv.apiBase() });
}
