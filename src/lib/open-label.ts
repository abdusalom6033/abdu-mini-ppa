// "Ochiq · 22:00 gacha" kabi qisqa holat yozuvi.
import { WEEKDAY_NAMES } from "./datetime";
import { formatHHMM, toLocal, type OpenStatus } from "./hours";
import type { CafeConfig } from "./types";

export interface StatusLabel {
  text: string;
  tone: "ok" | "warn" | "bad";
}

export function describeStatus(status: OpenStatus, cafe: CafeConfig): StatusLabel {
  if (status.open) {
    const left = status.minutesUntilClose ?? 0;
    if (left <= 30) return { text: `Ochiq · ${Math.max(1, left)} daqiqadan keyin yopiladi`, tone: "warn" };
    return { text: `Ochiq · ${formatHHMM(status.closesAtMinutes ?? 0)} gacha`, tone: "ok" };
  }
  const next = status.nextOpen;
  if (!next) return { text: "Yopiq", tone: "bad" };
  const time = formatHHMM(next.minutes);
  if (next.dayOffset === 0) return { text: `Yopiq · bugun ${time} da ochiladi`, tone: "bad" };
  if (next.dayOffset === 1) return { text: `Yopiq · ertaga ${time} da ochiladi`, tone: "bad" };
  const weekday = WEEKDAY_NAMES[toLocal(next.ms, cafe.utcOffsetMinutes).weekday].toLowerCase();
  return { text: `Yopiq · ${weekday} ${time} da ochiladi`, tone: "bad" };
}

/** Oldindan buyurtma vaqti: 1440 -> "24 soat", 90 -> "1.5 soat", 45 -> "45 daqiqa" */
export function describeLead(minutes: number): string {
  if (minutes < 60) return `${minutes} daqiqa`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} soat`;
}
