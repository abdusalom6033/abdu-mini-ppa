// Mijoz va server o'rtasida umumiy bo'lgan tiplar. Faqat tiplar: hech qanday mantiq yo'q.

/** 0 = yakshanba, 1 = dushanba ... 6 = shanba (JavaScript getUTCDay bilan bir xil) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface LatLng {
  lat: number;
  lng: number;
}

export type OrderMode = "delivery" | "pickup";
export type PayMethod = "cash" | "payme" | "click";
export type Badge = "hit" | "new" | "spicy" | "veg" | "sweet";
export type Tone = "cream" | "rose" | "choco" | "berry" | "caramel" | "mint" | "coffee" | "lemon";

/** Majburiy tanlov guruhi (masalan "O'lcham") ichidagi variant. price = asosiy narxga qo'shiladigan farq. */
export interface Choice {
  id: string;
  name: string;
  price: number;
}

/** Majburiy, bittasi tanlanadigan guruh (masalan "O'lcham", "Vazni"). */
export interface OptionGroup {
  id: string;
  name: string;
  choices: Choice[];
}

/** Ixtiyoriy qo'shimcha (masalan "Qo'shimcha pishloq"). Bir nechtasini tanlash mumkin. */
export interface Addon {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string;
  /** Asosiy narx (so'm). O'lcham bo'lsa, eng kichik o'lcham narxi. */
  price: number;
  emoji: string;
  tone: Tone;
  /** Rasm yo'li, masalan "/menu/medovik-v1.webp". Bo'lmasa rangli kartochka ko'rinadi. */
  image?: string;
  badges?: Badge[];
  options?: OptionGroup[];
  addons?: Addon[];
  /** "Mashhur" bo'limida ko'rinadi */
  featured?: boolean;
  /** Savatda "Yana qo'shing" qatorida taklif qilinadi */
  upsell?: boolean;
  /** Oldindan buyurtma kerak bo'lgan vaqt (daqiqa). Masalan tort uchun 1440 = 24 soat. */
  leadMinutes?: number;
  soldOut?: boolean;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
}

export interface Menu {
  categories: Category[];
  items: MenuItem[];
}

export interface CartLineInput {
  itemId: string;
  qty: number;
  /** guruh id -> tanlangan variant id */
  options: Record<string, string>;
  addons: string[];
}

export interface DayHours {
  /** "HH:MM" */
  open: string;
  /** "HH:MM". open dan kichik yoki teng bo'lsa, ertasi kuni yopiladi (masalan 02:00) */
  close: string;
}

export interface DeliveryTier {
  /** Shu masofagacha (km, shu jumladan) narx */
  upToKm: number;
  fee: number;
}

/**
 * Yetkazish narxi qanday hisoblanadi:
 * - "perKm": freeKm gacha bepul, undan keyin boshlangan har km uchun perKm so'm; maxKm dan uzoqqa yetkazilmaydi.
 *   Masalan freeKm 2, perKm 3 000: 2 km gacha 0, 2.5 km 3 000, 3.4 km 6 000.
 * - "tiers": pog'onali (0-2 km: 8 000, 2-4 km: 12 000 ...); oxirgi pog'onadan uzoqqa yetkazilmaydi.
 */
export type DeliveryPricing =
  | { kind: "perKm"; freeKm: number; perKm: number; maxKm: number }
  | { kind: "tiers"; tiers: DeliveryTier[] };

export interface CafeConfig {
  name: string;
  tagline: string;
  /** Logo o'rnida ko'rinadigan belgi (rasm yo'q bo'lganda) */
  emoji: string;
  phone: string;
  address: string;
  /** Xaritada ochish uchun havola (ixtiyoriy). Bo'lmasa koordinatadan yasaladi. */
  mapUrl?: string;
  location: LatLng;
  botUsername: string;
  /**
   * Telegram'da ko'rinadigan bot nomi. Berilsa, production build'da bot nomi shunga o'rnatiladi
   * (BotFather'da boshqacha nom qo'yilsa, keyingi deploy'da yana shu nomga qaytadi). Berilmasa nomga tegilmaydi.
   */
  botName?: string;
  /** UTC dan farq (daqiqa). Toshkent = 300. */
  utcOffsetMinutes: number;
  hours: Record<Weekday, DayHours | null>;
  delivery: {
    enabled: boolean;
    pricing: DeliveryPricing;
    /** To'g'ri chiziq masofasini yo'l masofasiga aylantirish koeffitsienti */
    roadFactor: number;
    /** Shu summadan oshsa yetkazish bepul. null = hech qachon bepul emas */
    freeFrom: number | null;
    minOrder: number;
    etaMinutes: [number, number];
  };
  pickup: { enabled: boolean; prepMinutes: number };
  scheduling: {
    enabled: boolean;
    stepMinutes: number;
    /** Bugundan necha kun keyingacha buyurtma berish mumkin */
    maxAdvanceDays: number;
    /** Hozirdan kamida necha daqiqa keyin */
    minLeadMinutes: number;
    /** Yopilishdan necha daqiqa oldin oxirgi vaqt */
    closeBufferMinutes: number;
  };
  limits: { maxLines: number; maxQtyPerLine: number; maxTotalQty: number };
  social: { instagram?: string; telegram?: string };
}
