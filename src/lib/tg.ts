// Telegram Mini App (WebApp) bilan xavfsiz ishlash.
// Telegram tashqarisida (oddiy brauzerda) hamma funksiya jim ishlaydi va hech narsa buzilmaydi.
import type { LatLng } from "./types";

export type InvoiceStatus = "paid" | "cancelled" | "failed" | "pending";

interface TgButton {
  show(): void;
  hide(): void;
  onClick(cb: () => void): void;
  offClick(cb: () => void): void;
}

interface TgLocationManager {
  isInited: boolean;
  init(cb?: () => void): void;
  getLocation(cb: (data: { latitude: number; longitude: number } | null) => void): void;
}

export interface TgWebApp {
  initData: string;
  initDataUnsafe: { user?: { id: number; first_name: string; last_name?: string; username?: string } };
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  ready(): void;
  expand(): void;
  close(): void;
  isVersionAtLeast(version: string): boolean;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  disableVerticalSwipes?(): void;
  onEvent(event: string, cb: () => void): void;
  offEvent(event: string, cb: () => void): void;
  BackButton: TgButton;
  HapticFeedback?: {
    impactOccurred(style: "light" | "medium" | "heavy" | "rigid" | "soft"): void;
    notificationOccurred(type: "error" | "success" | "warning"): void;
    selectionChanged(): void;
  };
  openLink(url: string, options?: { try_instant_view?: boolean }): void;
  openTelegramLink(url: string): void;
  openInvoice(url: string, cb?: (status: InvoiceStatus) => void): void;
  showConfirm?(message: string, cb: (ok: boolean) => void): void;
  LocationManager?: TgLocationManager;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

export function webApp(): TgWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

/** Imzolangan ma'lumot: server shu orqali foydalanuvchini taniydi. Telegram tashqarisida bo'sh. */
export function getInitData(): string {
  return webApp()?.initData ?? "";
}

export function isTelegram(): boolean {
  return getInitData().length > 0;
}

export function telegramUser(): { id: number; name: string } | null {
  const u = webApp()?.initDataUnsafe?.user;
  if (!u) return null;
  return { id: u.id, name: [u.first_name, u.last_name].filter(Boolean).join(" ") };
}

function safely(fn: () => void): void {
  try {
    fn();
  } catch {
    // Telegram'ning eski versiyalarida ba'zi funksiyalar yo'q: bu xato emas
  }
}

/** Ilova ochilganda bir marta chaqiriladi */
export function initTelegram(): void {
  const app = webApp();
  if (!app) return;
  safely(() => app.ready());
  safely(() => app.expand());
  // Ro'yxatni pastga tortganda ilova yopilib ketmasligi uchun
  safely(() => app.disableVerticalSwipes?.());
}

/** Telegram'ning tepa va past qismlarini ilova rangiga moslaydi */
export function setChrome(bg: string, surface: string): void {
  const app = webApp();
  if (!app) return;
  safely(() => app.setHeaderColor?.(bg));
  safely(() => app.setBackgroundColor?.(bg));
  safely(() => app.setBottomBarColor?.(surface));
}

export function telegramColorScheme(): "light" | "dark" | null {
  const scheme = webApp()?.colorScheme;
  return scheme === "light" || scheme === "dark" ? scheme : null;
}

export const haptic = {
  /** Yengil bosish: tugmalar, +/- */
  tap() {
    safely(() => webApp()?.HapticFeedback?.impactOccurred("light"));
  },
  /** Tanlov o'zgardi */
  select() {
    safely(() => webApp()?.HapticFeedback?.selectionChanged());
  },
  success() {
    safely(() => webApp()?.HapticFeedback?.notificationOccurred("success"));
  },
  warning() {
    safely(() => webApp()?.HapticFeedback?.notificationOccurred("warning"));
  },
  error() {
    safely(() => webApp()?.HapticFeedback?.notificationOccurred("error"));
  },
};

/** Tashqi havolani ochadi (xarita, Instagram...). t.me havolalari Telegram ichida ochiladi. */
export function openExternal(url: string): void {
  const app = webApp();
  if (app) {
    if (/^https:\/\/t\.me\//.test(url)) safely(() => app.openTelegramLink(url));
    else safely(() => app.openLink(url));
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Telegram to'lov oynasini ochadi va natijani qaytaradi */
export function openInvoice(url: string): Promise<InvoiceStatus> {
  return new Promise((resolve) => {
    const app = webApp();
    if (!app) return resolve("failed");
    try {
      app.openInvoice(url, resolve);
    } catch {
      resolve("failed");
    }
  });
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    const app = webApp();
    if (app?.showConfirm) {
      try {
        app.showConfirm(message, resolve);
        return;
      } catch {
        // pastga tushadi
      }
    }
    resolve(window.confirm(message));
  });
}

function browserLocation(): Promise<LatLng | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}

/** Qurilma joylashuvi: avval Telegram'ning o'z so'rovi, bo'lmasa brauzerniki. Ruxsat berilmasa null. */
export async function getDeviceLocation(): Promise<LatLng | null> {
  const app = webApp();
  const lm = app?.LocationManager;
  if (app && lm && app.isVersionAtLeast("8.0")) {
    const fromTelegram = await new Promise<LatLng | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 15_000);
      const done = (p: LatLng | null) => {
        clearTimeout(timer);
        resolve(p);
      };
      const get = () => lm.getLocation((d) => done(d ? { lat: d.latitude, lng: d.longitude } : null));
      try {
        if (lm.isInited) get();
        else lm.init(get);
      } catch {
        done(null);
      }
    });
    if (fromTelegram) return fromTelegram;
  }
  return browserLocation();
}
