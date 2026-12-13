# Architecture (working notes for Claude sessions)

Keep this file short and current. User-facing decisions live in `BRIEF.md`; the owner's guide is `BOTGA_ULASH.md`.

## Stack
- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) + Tailwind CSS v4 (CSS variables via `@theme inline`). State: zustand (persisted to localStorage). Validation: zod. Map: Leaflet + OpenStreetMap tiles (lazy loaded). Font: Manrope (self-hosted via `@fontsource-variable`).
- Deployed on Vercel (region `fra1`, see `vercel.json`).
- No database. Telegram is the state store: the admin chat holds the orders, inline buttons carry the state in `callback_data`.
- Telegram script is loaded from `https://telegram.org/js/telegram-web-app.js` (required by Telegram, `beforeInteractive`). Outside Telegram the app runs in "preview mode" (menu visible, ordering disabled, "Botni ochish" button).

## Server (Next.js route handlers, Node runtime, `src/app/api/*`, logic in `src/server/*`)
- `POST /api/orders`: authenticates `Authorization: tma <initData>` (HMAC "WebAppData" with the bot token, `auth_date` max age 48h), validates the body (zod), re-prices the cart from `src/data/menu.ts` (client prices are never trusted), checks delivery radius, fee tier, minimum order, working hours and lead times, then:
  1. sends the order to `ADMIN_CHAT_ID` (cash: with buttons, audible; card: silent, only a "waiting" label) and, for delivery, the map pin as a reply. If the admin message fails, the customer gets an error, never a success.
  2. cash: DMs a receipt to the customer (best effort, `dmAllowed=false` if the customer never started the bot).
  3. card: `createInvoiceLink` (UZS amounts x100, payload `i:<no>:<uid>:<adminMsgId>:<d|p>:<m|k>`), returns `invoiceUrl` + a signed `cancelToken`; the client opens it with `WebApp.openInvoice`.
  Best-effort rate limit per Telegram user (`src/server/rate-limit.ts`, default 8 orders per 10 minutes, `ORDER_RATE_LIMIT` env, `0` disables). It lives in the memory of each serverless instance (no DB), so it stops casual spam and accidental repeats, not a determined attacker with many accounts.
- `POST /api/orders/cancel`: customer closed the invoice unpaid. Signed token (HMAC of order no + user + message id). Edits the admin keyboard to "To'lov amalga oshmadi" (stateless).
- `POST /api/telegram`: bot webhook, verified by `X-Telegram-Bot-Api-Secret-Token` (= HMAC-SHA256("webhook-secret", BOT_TOKEN), base64url; no extra env var). Handles `/start`, `/help`, `/id`, admin `callback_query` (only from the admin chat; stale presses are ignored by checking the button is still on the message), `pre_checkout_query` (ok only for UZS and a parseable payload), `successful_payment` (keyboard becomes "new" + "paid", notices to admin and customer; returns 500 on failure so Telegram retries).
- `GET /api/config`: server time (the client corrects its clock skew for open/closed logic), enabled payment methods, `ordersEnabled`.
- `GET /api/health`: public: booleans of what is configured. With `?key=SETUP_KEY`: `getMe`, `getWebhookInfo`, admin chat reachability; `&action=ping|setup|invoice`.
- `scripts/setup-telegram.ts` runs after `next build` (see `package.json`) on Vercel production builds with `BOT_TOKEN`: sets webhook, commands, menu button, descriptions. It never fails the build.
- `TELEGRAM_API_BASE` env var (default `https://api.telegram.org`) lets tests point the real server code at a mock Telegram.

### Admin message state machine (no DB)
Status is encoded in the buttons: `callback_data = o:<ok|go|dn|no>:<d|p>:<c|mw|mp|kw|kp>:<customerId>:<orderNo>` (<= 64 bytes). `new` -> `accepted` -> `onway` (delivery) / ready (pickup) -> `done`; `rejected` from new/accepted. Card orders start as `waiting` (label only), become `new` after payment. Each press edits the keyboard and DMs the customer. Changing this format breaks buttons on old messages.

## Client (`src/components`, `src/store`, `src/lib`)
- Single page `/` loaded via `AppLoader` (`next/dynamic`, `ssr:false`) with a server-rendered `Splash`. Navigation is a "view stack" (`src/store/ui.ts`): views `menu | cart | checkout | success | orders`, each an absolute full-screen column with its own scroll container (so the menu scroll position survives). Bottom sheets: `product | info | map | slots` (drag to dismiss). Telegram's native BackButton maps 1:1 to the stack (`goBack()` closes a sheet first, else pops a view); the in-app back arrow is hidden inside Telegram.
- Persisted stores (localStorage via `safeStorage`): cart `abdu-cart-v1`, checkout profile `abdu-checkout-v1` (name, phone, mode, payment, address, entrance, landmark, location; schedule and comment are not persisted), order history `abdu-orders-v1` (max 20), favorites `abdu-favorites-v1`.
- Pure shared logic in `src/lib` (used by client and server): `pricing`, `geo` (haversine x road factor; per-km pricing with a free radius, or tiers), `hours`, `datetime`, `money`, `phone`, `checkout-validation`, `open-label`.
- Keyboard: `useKeyboardOpen` hides bottom bars while a text field is focused, wires the keyboard's Next/Done key, and restores the bar when the viewport grows back (Android "back" closes the keyboard without blurring).
- Layout: on screens wider than 480 px the app is a centered phone-width column (`.app-root` max-width) over an outer background; buttons never wrap (narrow phones hide the "so'm" suffix / chevron, see `Button.tsx`, `ProductSheet.tsx`).
- Map tiles come from the public OpenStreetMap server (fine for a cafe's traffic; if usage grows, switch to a tile provider with an API key per OSM's tile usage policy).
- Theme: `<html data-theme>` set by an inline script (`localStorage["abdu-theme"]`, Telegram colorScheme, system). Tokens in `src/app/globals.css`.
- Time: business logic uses `Asia/Tashkent` (UTC+5, no DST) from `src/data/config.ts` (`utcOffsetMinutes`), never the device zone. `useNow` ticks every 15 s and is corrected by server time.

## Money and time
- Currency UZS (whole so'm). Telegram invoices want the smallest unit, so amounts are multiplied by 100 for `createInvoiceLink` only.
- Delivery distance: haversine from the cafe to the customer pin multiplied by `roadFactor` (default 1.3). The same pure function runs on the client (preview) and the server (authoritative).

## Env vars (names only, never values; see `.env.example`)
`BOT_TOKEN` (secret, owner sets in Vercel), `ADMIN_CHAT_ID`, `SETUP_KEY`, `PAYME_PROVIDER_TOKEN` (optional, secret), `CLICK_PROVIDER_TOKEN` (optional, secret), `APP_URL` (optional override of `VERCEL_PROJECT_PRODUCTION_URL`), `ORDER_RATE_LIMIT` (optional), `TELEGRAM_API_BASE` (tests only).

## Content
- `src/data/config.ts`: cafe name, phone, address, coordinates, hours, delivery pricing, minimum order, scheduling, limits.
- `src/data/menu.ts`: categories, items, size options, add-ons. Single source of truth for client and server (`menu-index.ts` is the lookup).
- `src/data/labels.ts` and the components: Uzbek UI copy. `src/server/order-message.ts`: Telegram message texts.
- `public/menu/`: photos (cached as immutable: rename the file when the photo changes).

## Testing
- `npm run check`: tsc, eslint, vitest (pure logic and server with a fake bot: auth, pricing, geo, hours, order messages, place-order, webhook, validation).
- `npm run e2e` (after `npm run build`): starts the real production server on port 3100 plus a mock Telegram Bot API on 8787 (`e2e/mock-telegram.cjs`, records every call, can inject failures) and drives Chromium (Playwright) with a mocked `window.Telegram.WebApp` and correctly signed `initData` (`e2e/harness.cjs`). 37 checks: API security, order rules, rate limit, admin buttons, Payme flow (paid / cancelled), full customer journey, keyboard, preview mode, closed state, dark mode.
- `e2e/shots.cjs`, `e2e/shots2.cjs`: screenshots for visual review (set `SHOTS_DIR`).
- Deploy: Vercel is connected to GitHub; every push to `claude/sleepy-sagan-qa4dxn` builds production (https://abdu-mini-ppa.vercel.app). After a deploy: smoke test `/api/health` and the main page there.
