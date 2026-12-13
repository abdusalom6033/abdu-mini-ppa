import { formatHHMM, localMidnight, toLocal } from "./hours";
import type { Weekday } from "./types";

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  0: "Yakshanba",
  1: "Dushanba",
  2: "Seshanba",
  3: "Chorshanba",
  4: "Payshanba",
  5: "Juma",
  6: "Shanba",
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  0: "Yak",
  1: "Dush",
  2: "Sesh",
  3: "Chor",
  4: "Pay",
  5: "Juma",
  6: "Shan",
};

const MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];

export function monthShort(month1to12: number): string {
  return MONTHS_SHORT[month1to12 - 1] ?? "";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "13-dek, 19:42" (berilgan vaqt zonasida) */
export function formatDateTime(ms: number, offsetMinutes: number): string {
  const d = new Date(ms + offsetMinutes * 60_000);
  return `${d.getUTCDate()}-${monthShort(d.getUTCMonth() + 1)}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** "19:42" */
export function formatClock(ms: number, offsetMinutes: number): string {
  const d = new Date(ms + offsetMinutes * 60_000);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** Belgilangan vaqt matni: "Bugun, 19:30", "Ertaga, 14:00", "Dushanba, 21-dek, 12:00" */
export function describeScheduled(atMs: number, nowMs: number, offsetMinutes: number): string {
  const at = toLocal(atMs, offsetMinutes);
  const diffDays = Math.round(
    (localMidnight(atMs, offsetMinutes) - localMidnight(nowMs, offsetMinutes)) / 86_400_000,
  );
  const day =
    diffDays === 0
      ? "Bugun"
      : diffDays === 1
        ? "Ertaga"
        : `${WEEKDAY_NAMES[at.weekday]}, ${at.day}-${monthShort(at.month)}`;
  return `${day}, ${formatHHMM(at.minutes)}`;
}
