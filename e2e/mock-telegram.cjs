// Soxta Telegram Bot API serveri: haqiqiy Telegram'ga bormasdan server kodini sinash uchun.
// Har bir chaqiruv `calls` ro'yxatiga yoziladi (method, params, result).
// `failNext(method, { code, description, chatId })`: keyingi chaqiruv xato qaytaradi (masalan, bot bloklangan).
const http = require("node:http");

function startMockTelegram(port) {
  const calls = [];
  const failures = [];
  let nextId = 1000;

  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const m = /^\/bot([^/]+)\/(\w+)$/.exec(req.url || "");
      const method = m ? m[2] : "unknown";
      let params = {};
      try {
        params = body ? JSON.parse(body) : {};
      } catch {
        // bo'sh
      }
      const call = { method, params, at: Date.now(), result: undefined, error: undefined };
      calls.push(call);
      res.setHeader("content-type", "application/json");

      const fi = failures.findIndex(
        (f) => f.method === method && (f.chatId === undefined || String(f.chatId) === String(params.chat_id)),
      );
      if (fi >= 0) {
        const f = failures[fi];
        if (!f.always) failures.splice(fi, 1);
        call.error = f.description;
        res.statusCode = f.code;
        return res.end(JSON.stringify({ ok: false, error_code: f.code, description: f.description }));
      }

      const ok = (result) => {
        call.result = result;
        res.end(JSON.stringify({ ok: true, result }));
      };
      switch (method) {
        case "sendMessage":
        case "sendLocation":
          return ok({ message_id: nextId++, chat: { id: Number(params.chat_id), type: "private" }, date: 0, text: params.text });
        case "createInvoiceLink":
          return ok(`https://t.me/$mock-invoice-${calls.length}`);
        case "getMe":
          return ok({ id: 123456, is_bot: true, first_name: "Test", username: "sweet_cakesdd_bot" });
        case "getWebhookInfo":
          return ok({ url: "", pending_update_count: 0 });
        case "getChat":
          return ok({ id: Number(params.chat_id), type: "supergroup", title: "Test" });
        default:
          return ok(true);
      }
    });
  });

  return new Promise((resolve) =>
    server.listen(port, "127.0.0.1", () =>
      resolve({
        calls,
        of: (method) => calls.filter((c) => c.method === method),
        clear: () => {
          calls.splice(0, calls.length);
          failures.splice(0, failures.length);
        },
        failNext: (method, { code = 403, description = "Forbidden: bot was blocked by the user", chatId, always = false } = {}) =>
          failures.push({ method, code, description, chatId, always }),
        close: () => new Promise((r) => server.close(() => r())),
      }),
    ),
  );
}

module.exports = { startMockTelegram };
