# Architecture (working notes for Claude sessions)

Keep this file short and current. User-facing decisions live in `BRIEF.md`.

## Stack
- Next.js (App Router) + React + TypeScript + Tailwind CSS v4. Deployed on Vercel (region `fra1`, closest to both Uzbekistan users and Telegram servers).
- No database. Telegram is the state store: the admin chat holds the orders, inline buttons carry the state in `callback_data`.
- Client is a single-page "view stack" inside `/` (no route changes), so menu scroll position survives going to cart/checkout and Telegram's native BackButton maps 1:1 to the stack.
- Telegram script is loaded from `https://telegram.org/js/telegram-web-app.js` (required by Telegram). Outside Telegram the app runs in "preview mode" (ordering disabled).

## Server (Next.js route handlers, Node runtime)
- `POST /api/orders`: validates `initData` (HMAC with bot token, `auth_date` freshness), re-prices the cart from `src/data/menu.ts` (client prices are never trusted), checks working hours, minimum order, delivery radius and fee tiers, then sends the order to `ADMIN_CHAT_ID` with status buttons and DMs a receipt to the customer (best effort). For card payment it also creates an invoice link and returns it.
- `POST /api/orders/cancel`: customer closed the invoice without paying; deletes the pending admin message (signed token, stateless).
- `POST /api/telegram`: bot webhook. Handles `/start`, `/id`, `callback_query` (admin status buttons, only from the admin chat), `pre_checkout_query` (always ok), `successful_payment` (mark paid, notify admin and customer). Verified with `X-Telegram-Bot-Api-Secret-Token` (derived from the bot token, no extra env var).
- `GET /api/health`: public: which env vars are configured (booleans only). With `?key=SETUP_KEY`: calls Telegram `getMe`/`getWebhookInfo`, can send a test message to the admin chat.
- `scripts/setup-telegram.mjs` runs after `next build` on Vercel production builds: sets webhook, bot commands, menu button. It never fails the build.
- `TELEGRAM_API_BASE` env var (default `https://api.telegram.org`) lets tests point the real server code at a local mock Telegram.

## Money and time
- Currency UZS. Telegram invoices want the smallest unit, so amounts are multiplied by 100 for `createInvoiceLink` only.
- Time zone for all business logic: `Asia/Tashkent` (UTC+5, no DST).
- Delivery distance: haversine from the cafe to the customer pin multiplied by a road factor from config (default 1.3). Same pure function is used on the client (preview) and the server (authoritative).

## Env vars (names only, never values)
`BOT_TOKEN` (secret, owner sets in Vercel), `ADMIN_CHAT_ID`, `SETUP_KEY`, `PAYME_PROVIDER_TOKEN` (optional, secret), `CLICK_PROVIDER_TOKEN` (optional, secret), `TELEGRAM_API_BASE` (tests only), `APP_URL` (optional override of `VERCEL_PROJECT_PRODUCTION_URL`).

## Content
- `src/data/config.ts`: cafe name, phone, address, coordinates, hours, delivery tiers, minimum order, lead times.
- `src/data/menu.ts`: categories, items, size options, add-ons. Single source of truth for client and server.
- `src/data/strings.ts`: all Uzbek UI copy.

## Testing approach
- Vitest for pure logic (auth, pricing, geo, hours, message formatting).
- Playwright against a locally running production build with a mocked `window.Telegram.WebApp` and a mock Telegram server (via `TELEGRAM_API_BASE`) so the real server code runs end to end.
- After deploy: smoke test `/api/health` and the main page on the production alias.
