// E2E uchun umumiy qismlar: soxta Telegram, haqiqiy server (production build), brauzer sahifasi.
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const path = require("node:path");
const { chromium } = require("playwright");
const { startMockTelegram } = require("./mock-telegram.cjs");

const ROOT = path.resolve(__dirname, "..");
const BOT_TOKEN = "123456:TEST-bot-token-for-e2e";
const ADMIN_CHAT_ID = "-1001234567";
const PORT = 3100;
const MOCK_PORT = 8787;
const BASE = `http://127.0.0.1:${PORT}`;

/** Kafe koordinatasi src/data/config.ts dan: kafe joyi o'zgarsa ham sinov nuqtalari unga nisbatan qoladi */
function readCafeLocation() {
  const src = require("node:fs").readFileSync(path.join(ROOT, "src/data/config.ts"), "utf8");
  const m = src.match(/location:\s*\{\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+)\s*\}/);
  if (!m) throw new Error("src/data/config.ts da location topilmadi");
  return { lat: Number(m[1]), lng: Number(m[2]) };
}
const CAFE_LOCATION = readCafeLocation();
/** Kafedan shimolga to'g'ri chiziqda `km` uzoqlikdagi nuqta (yo'l masofasi = km x roadFactor) */
function pointNorthKm(km) {
  return { lat: Number((CAFE_LOCATION.lat + km / 111.195).toFixed(6)), lng: CAFE_LOCATION.lng };
}
/** Soxta GPS shu joyni beradi: kafedan 2.6 km, yo'l bo'yicha ~3.4 km */
const GPS_POINT = pointNorthKm(2.6);

function signInitData(user, authDate = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams({ auth_date: String(authDate), user: JSON.stringify(user) });
  const dcs = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  params.set("hash", crypto.createHmac("sha256", secret).update(dcs).digest("hex"));
  return params.toString();
}

function webhookSecret() {
  // server/auth.ts dagi webhookSecret bilan bir xil formula
  return crypto.createHmac("sha256", "webhook-secret").update(BOT_TOKEN).digest("base64url");
}

async function waitFor(url, ms = 30_000) {
  const t0 = Date.now();
  for (;;) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {
      // hali ishga tushmagan
    }
    if (Date.now() - t0 > ms) throw new Error(`Server ${url} ${ms}ms ichida javob bermadi`);
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function startStack(extraEnv = {}) {
  const mock = await startMockTelegram(MOCK_PORT);
  const server = spawn(process.execPath, [path.join(ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: {
      ...process.env,
      BOT_TOKEN,
      ADMIN_CHAT_ID,
      SETUP_KEY: "e2e-setup-key",
      PAYME_PROVIDER_TOKEN: "398062629:TEST:e2e",
      CLICK_PROVIDER_TOKEN: "",
      TELEGRAM_API_BASE: `http://127.0.0.1:${MOCK_PORT}`,
      APP_URL: BASE,
      NEXT_TELEMETRY_DISABLED: "1",
      ORDER_RATE_LIMIT: "0",
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  await waitFor(`${BASE}/api/config`);
  return {
    mock,
    base: BASE,
    log: () => log,
    async stop() {
      const exited = new Promise((resolve) => server.once("exit", resolve));
      server.kill("SIGTERM");
      await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
      await mock.close();
    },
  };
}

const TILE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAAAXklEQVR4nO3BAQ0AAADCoPdPbQ8HFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8GQHxAAGCIg5zAAAAAElFTkSuQmCC",
  "base64",
);

/** Telegram ichidagidek sahifa: soxta window.Telegram.WebApp bilan */
async function openApp(browser, opts = {}) {
  const user = opts.user || { id: 777001, first_name: "Abdu", last_name: "Test", username: "abdu_test" };
  const scheme = opts.scheme || "light";
  const inTelegram = opts.inTelegram !== false;
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 390, height: 844 },
    deviceScaleFactor: opts.scale || 1,
    isMobile: true,
    hasTouch: true,
    locale: "uz-UZ",
    timezoneId: "Asia/Tashkent",
    ...(opts.contextOptions || {}),
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });

  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE)) return route.continue();
    if (url.includes("telegram.org/js/telegram-web-app.js")) {
      const initData = inTelegram ? signInitData(user, opts.authDate) : "";
      return route.fulfill({
        contentType: "application/javascript",
        body: `(${mockWebApp.toString()})(${JSON.stringify({ initData, user: inTelegram ? user : undefined, scheme, gps: GPS_POINT })});`,
      });
    }
    if (url.includes("tile.openstreetmap.org")) return route.fulfill({ contentType: "image/png", body: TILE_PNG });
    return route.abort();
  });
  return { context, page, errors };
}

// Brauzer ichida ishlaydigan soxta Telegram WebApp
function mockWebApp(cfg) {
  const handlers = {};
  let backHandlers = [];
  const state = { backVisible: false, invoices: [], links: [], haptics: [], confirms: 0 };
  window.__tg = state;
  window.__invoiceResult = "paid";
  window.Telegram = {
    WebApp: {
      initData: cfg.initData,
      initDataUnsafe: cfg.user ? { user: cfg.user } : {},
      version: "9.1",
      platform: "android",
      colorScheme: cfg.scheme,
      ready() {},
      expand() {},
      close() {},
      isVersionAtLeast() {
        return true;
      },
      setHeaderColor() {},
      setBackgroundColor() {},
      setBottomBarColor() {},
      disableVerticalSwipes() {},
      onEvent(name, cb) {
        (handlers[name] = handlers[name] || []).push(cb);
      },
      offEvent(name, cb) {
        handlers[name] = (handlers[name] || []).filter((x) => x !== cb);
      },
      BackButton: {
        show() {
          state.backVisible = true;
        },
        hide() {
          state.backVisible = false;
        },
        onClick(cb) {
          backHandlers.push(cb);
        },
        offClick(cb) {
          backHandlers = backHandlers.filter((x) => x !== cb);
        },
      },
      HapticFeedback: {
        impactOccurred(s) {
          state.haptics.push("impact:" + s);
        },
        notificationOccurred(t) {
          state.haptics.push("notify:" + t);
        },
        selectionChanged() {
          state.haptics.push("select");
        },
      },
      openLink(u) {
        state.links.push(u);
      },
      openTelegramLink(u) {
        state.links.push(u);
      },
      openInvoice(url, cb) {
        state.invoices.push(url);
        setTimeout(() => cb && cb(window.__invoiceResult), 60);
      },
      showConfirm(_m, cb) {
        state.confirms++;
        cb(true);
      },
      LocationManager: {
        isInited: true,
        init(cb) {
          cb && cb();
        },
        getLocation(cb) {
          cb({ latitude: cfg.gps.lat, longitude: cfg.gps.lng });
        },
      },
    },
  };
  window.__pressBack = () => backHandlers.forEach((cb) => cb());
}

async function launch() {
  return chromium.launch();
}

module.exports = { startStack, openApp, launch, BASE, BOT_TOKEN, ADMIN_CHAT_ID, signInitData, webhookSecret, pointNorthKm, GPS_POINT };
