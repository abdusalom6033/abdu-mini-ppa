import type { CafeConfig, DayHours, Weekday } from "./types";

const MIN_MS = 60_000;
export const DAY_MINUTES = 1440;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "10:30" -> 630 */
export function parseHHMM(value: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) throw new Error(`Noto'g'ri vaqt formati: "${value}"`);
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (mm > 59 || h > 24 || (h === 24 && mm > 0)) throw new Error(`Noto'g'ri vaqt: "${value}"`);
  return h * 60 + mm;
}

/** 630 -> "10:30" (sutkadan oshsa, 24:00 dan keyingisini 00:00 ga aylantiradi) */
export function formatHHMM(totalMinutes: number): string {
  const t = ((Math.round(totalMinutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
}

export interface LocalTime {
  year: number;
  month: number;
  day: number;
  weekday: Weekday;
  /** Mahalliy yarim tundan beri daqiqa */
  minutes: number;
  dateKey: string;
}

/** UTC millisekundni kafe vaqt zonasidagi sana va vaqtga aylantiradi (DST yo'q, doimiy siljish). */
export function toLocal(ms: number, offsetMinutes: number): LocalTime {
  const d = new Date(ms + offsetMinutes * MIN_MS);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return {
    year,
    month,
    day,
    weekday: d.getUTCDay() as Weekday,
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/** Berilgan vaqt kuni mahalliy yarim tunining UTC millisekundi */
export function localMidnight(ms: number, offsetMinutes: number): number {
  const t = toLocal(ms, offsetMinutes);
  return Date.UTC(t.year, t.month - 1, t.day) - offsetMinutes * MIN_MS;
}

export interface DayWindow {
  start: number;
  /** 1440 dan katta bo'lishi mumkin (ertasi kuni yopiladigan kafe) */
  end: number;
}

export function windowOf(hours: DayHours | null | undefined): DayWindow | null {
  if (!hours) return null;
  const start = parseHHMM(hours.open);
  let end = parseHHMM(hours.close);
  if (end <= start) end += DAY_MINUTES;
  return { start, end };
}

export interface OpenStatus {
  open: boolean;
  /** Ochiq bo'lsa: yopilish vaqti (mahalliy daqiqa; sutkadan oshishi mumkin) */
  closesAtMinutes?: number;
  /** Ochiq bo'lsa: yopilishgacha qolgan daqiqalar */
  minutesUntilClose?: number;
  /** Yopiq bo'lsa: keyingi ochilish */
  nextOpen?: { ms: number; dayOffset: number; minutes: number };
}

export function getOpenStatus(cafe: CafeConfig, nowMs: number): OpenStatus {
  const off = cafe.utcOffsetMinutes;
  const t = toLocal(nowMs, off);

  const today = windowOf(cafe.hours[t.weekday]);
  if (today && t.minutes >= today.start && t.minutes < today.end) {
    return { open: true, closesAtMinutes: today.end, minutesUntilClose: today.end - t.minutes };
  }

  // Kecha boshlanib, bugun tongda yopiladigan smena
  const prev = windowOf(cafe.hours[((t.weekday + 6) % 7) as Weekday]);
  if (prev && prev.end > DAY_MINUTES && t.minutes + DAY_MINUTES < prev.end) {
    return {
      open: true,
      closesAtMinutes: prev.end - DAY_MINUTES,
      minutesUntilClose: prev.end - DAY_MINUTES - t.minutes,
    };
  }

  const midnight = localMidnight(nowMs, off);
  for (let i = 0; i <= 7; i++) {
    const w = windowOf(cafe.hours[((t.weekday + i) % 7) as Weekday]);
    if (!w) continue;
    if (i === 0 && t.minutes >= w.start) continue;
    return {
      open: false,
      nextOpen: { ms: midnight + (i * DAY_MINUTES + w.start) * MIN_MS, dayOffset: i, minutes: w.start },
    };
  }
  return { open: false };
}

export function isOpenAt(cafe: CafeConfig, nowMs: number): boolean {
  return getOpenStatus(cafe, nowMs).open;
}

/**
 * "Imkon qadar tez" buyurtma qabul qilinadimi: kafe ochiq, yopilishga yetarli vaqt bor
 * va savatda oldindan buyurtma talab qiladigan taom yo'q.
 */
export function asapAllowed(cafe: CafeConfig, nowMs: number, leadMinutes: number): boolean {
  if (leadMinutes > 0) return false;
  const s = getOpenStatus(cafe, nowMs);
  return s.open && (s.minutesUntilClose ?? 0) >= cafe.scheduling.closeBufferMinutes;
}

export interface Slot {
  ms: number;
  label: string;
}

export interface SlotDay {
  dayOffset: number;
  dateKey: string;
  weekday: Weekday;
  day: number;
  month: number;
  slots: Slot[];
}

/** Vaqtga buyurtma uchun mavjud kunlar va vaqtlar. Taomlarning oldindan buyurtma talabi (leadMinutes) hisobga olinadi. */
export function getSlotDays(cafe: CafeConfig, nowMs: number, leadMinutes: number): SlotDay[] {
  const s = cafe.scheduling;
  if (!s.enabled) return [];
  const off = cafe.utcOffsetMinutes;
  const step = Math.max(5, s.stepMinutes);
  const earliest = nowMs + Math.max(s.minLeadMinutes, leadMinutes) * MIN_MS;
  const midnightToday = localMidnight(nowMs, off);

  const days: SlotDay[] = [];
  for (let i = 0; i <= s.maxAdvanceDays; i++) {
    const dayStart = midnightToday + i * DAY_MINUTES * MIN_MS;
    const local = toLocal(dayStart, off);
    const w = windowOf(cafe.hours[local.weekday]);
    if (!w) continue;
    const last = w.end - s.closeBufferMinutes;
    const slots: Slot[] = [];
    for (let m = Math.ceil(w.start / step) * step; m <= last; m += step) {
      const ms = dayStart + m * MIN_MS;
      if (ms >= earliest) slots.push({ ms, label: formatHHMM(m) });
    }
    if (slots.length > 0) {
      days.push({
        dayOffset: i,
        dateKey: local.dateKey,
        weekday: local.weekday,
        day: local.day,
        month: local.month,
        slots,
      });
    }
  }
  return days;
}

export function isValidSlot(cafe: CafeConfig, atMs: number, nowMs: number, leadMinutes: number): boolean {
  return getSlotDays(cafe, nowMs, leadMinutes).some((d) => d.slots.some((sl) => sl.ms === atMs));
}
