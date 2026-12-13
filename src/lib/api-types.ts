import type { CartLineInput, LatLng, OrderMode, PayMethod } from "./types";

export type Schedule = { type: "asap" } | { type: "time"; at: number };

export interface OrderRequest {
  lines: CartLineInput[];
  mode: OrderMode;
  name: string;
  phone: string;
  address?: { text: string; entrance?: string; landmark?: string };
  location?: LatLng;
  schedule: Schedule;
  payment: PayMethod;
  comment?: string;
}

export interface OrderSuccess {
  ok: true;
  orderNo: string;
  total: number;
  /** Karta bilan to'lov uchun Telegram invoice havolasi */
  invoiceUrl?: string;
  /** Karta to'lovi bekor qilinsa, kafe xabarini belgilash uchun imzolangan kalit */
  cancelToken?: string;
  adminMsgId?: number;
  /** Bot mijozga xabar yubora olganmi (aks holda "botni ishga tushiring" deb taklif qilinadi) */
  dmAllowed: boolean;
}

export interface ApiFailure {
  ok: false;
  code: string;
  message: string;
}

export interface ConfigResponse {
  ok: true;
  /** Serverning hozirgi vaqti (ms): foydalanuvchi qurilmasi soatidagi xatoni tuzatish uchun */
  now: number;
  payments: { cash: true; payme: boolean; click: boolean };
  /** Buyurtma qabul qilish sozlanganmi (admin chat ID va bot token bor) */
  ordersEnabled: boolean;
}
