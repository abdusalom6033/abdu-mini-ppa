"use client";

import { ExternalLink, History, MapPin, Moon, Phone, Sun, SunMoon, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { cafe } from "@/data/config";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import { WEEKDAY_NAMES } from "@/lib/datetime";
import { maxDeliveryKm } from "@/lib/geo";
import { getOpenStatus, toLocal } from "@/lib/hours";
import { formatSom } from "@/lib/money";
import { describeStatus } from "@/lib/open-label";
import { formatUzPhone } from "@/lib/phone";
import { haptic, openExternal } from "@/lib/tg";
import type { DayHours, DeliveryPricing, Weekday } from "@/lib/types";
import { useTheme, type ThemeMode } from "@/store/theme";
import { useUi } from "@/store/ui";
import { InstagramIcon, TelegramIcon } from "./ui/Icons";
import { Sheet } from "./ui/Sheet";

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

const hoursText = (h: DayHours | null) => (h ? `${h.open}–${h.close}` : "Dam olish");

function Row({ icon, title, sub, onClick, href }: { icon: ReactNode; title: string; sub?: string; onClick?: () => void; href?: string }) {
  const body = (
    <>
      <span className="grid size-10 flex-none place-items-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[15px] font-bold leading-5">{title}</span>
        {sub ? <span className="block text-[13px] leading-[18px] text-mute">{sub}</span> : null}
      </span>
      {onClick || href ? <ExternalLink className="size-4 flex-none text-mute" aria-hidden /> : null}
    </>
  );
  const cls = "flex w-full items-center gap-3 py-2.5";
  if (href) {
    return (
      <a href={href} className={cls}>
        {body}
      </a>
    );
  }
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function socialUrl(kind: "instagram" | "telegram", value: string): string {
  if (/^https?:\/\//.test(value)) return value;
  const handle = value.replace(/^@/, "");
  return kind === "instagram" ? `https://instagram.com/${handle}` : `https://t.me/${handle}`;
}

const THEMES: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: "auto", label: "Avto", icon: SunMoon },
  { id: "light", label: "Yorug'", icon: Sun },
  { id: "dark", label: "Qorong'i", icon: Moon },
];

export function InfoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const now = useNow();
  const status = describeStatus(getOpenStatus(cafe, now), cafe);
  const today = toLocal(now, cafe.utcOffsetMinutes).weekday;
  const themeMode = useTheme((s) => s.mode);
  const mapHref =
    cafe.mapUrl ?? `https://www.google.com/maps?q=${cafe.location.lat.toFixed(6)},${cafe.location.lng.toFixed(6)}`;

  const first = cafe.hours[WEEK[0] ?? 1];
  const uniform = WEEK.every((d) => hoursText(cafe.hours[d]) === hoursText(first));

  const priceRows = deliveryPriceRows(cafe.delivery.pricing);

  return (
    <Sheet open={open} onClose={onClose} label={`${cafe.name}: ma'lumot`} title={cafe.name}>
      <div className="px-5 pb-8">
        <p className="-mt-1 text-[14px] text-mute">{cafe.tagline}</p>
        <span
          className={cn(
            "mt-3 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold",
            status.tone === "ok" && "bg-ok-soft text-ok",
            status.tone === "warn" && "bg-warn-soft text-warn",
            status.tone === "bad" && "bg-bad-soft text-bad",
          )}
        >
          <span className="size-2 rounded-full bg-current" aria-hidden />
          {status.text}
        </span>

        <div className="mt-3 divide-y divide-line">
          <Row icon={<MapPin className="size-5" aria-hidden />} title="Manzil" sub={cafe.address} onClick={() => openExternal(mapHref)} />
          <Row icon={<Phone className="size-5" aria-hidden />} title={formatUzPhone(cafe.phone)} sub="Qo'ng'iroq qilish" href={`tel:${cafe.phone}`} />
          {cafe.social.instagram ? (
            <Row
              icon={<InstagramIcon className="size-5" />}
              title="Instagram"
              sub={cafe.social.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@")}
              onClick={() => openExternal(socialUrl("instagram", cafe.social.instagram ?? ""))}
            />
          ) : null}
          {cafe.social.telegram ? (
            <Row
              icon={<TelegramIcon className="size-5" />}
              title="Telegram kanal"
              sub={cafe.social.telegram.replace(/^https?:\/\/t\.me\//, "@")}
              onClick={() => openExternal(socialUrl("telegram", cafe.social.telegram ?? ""))}
            />
          ) : null}
        </div>

        <h3 className="mb-2 mt-6 text-[16px] font-extrabold">Ish vaqti</h3>
        <div className="overflow-hidden rounded-2xl bg-fill">
          {uniform ? (
            <div className="flex items-center justify-between px-4 py-3 text-[14.5px]">
              <span className="font-bold">Har kuni</span>
              <span className="font-bold tabular-nums">{hoursText(first)}</span>
            </div>
          ) : (
            WEEK.map((d) => (
              <div
                key={d}
                className={cn("flex items-center justify-between px-4 py-2.5 text-[14.5px]", d === today && "bg-accent-soft font-extrabold text-accent")}
              >
                <span className="font-semibold">{WEEKDAY_NAMES[d]}</span>
                <span className="tabular-nums">{hoursText(cafe.hours[d])}</span>
              </div>
            ))
          )}
        </div>

        {cafe.delivery.enabled ? (
          <>
            <h3 className="mb-2 mt-6 flex items-center gap-2 text-[16px] font-extrabold">
              <Truck className="size-5 text-accent" aria-hidden /> Yetkazib berish
            </h3>
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-fill">
              {priceRows.map((r) => (
                <div key={r.range} className="flex items-center justify-between px-4 py-2.5 text-[14.5px]">
                  <span className="font-semibold">{r.range}</span>
                  <span className={cn("font-bold tabular-nums", r.free && "text-ok")}>{r.price}</span>
                </div>
              ))}
            </div>
            <ul className="mt-3 space-y-1 text-[13.5px] leading-5 text-mute">
              <li>Masofa kafedan yo&apos;l bo&apos;yicha taxminan hisoblanadi. Eng uzoq: {maxDeliveryKm(cafe)} km</li>
              {cafe.delivery.minOrder > 0 ? <li>Minimal buyurtma: {formatSom(cafe.delivery.minOrder)}</li> : null}
              {cafe.delivery.freeFrom !== null ? <li>{formatSom(cafe.delivery.freeFrom)} dan yuqori buyurtmada yetkazish bepul</li> : null}
              <li>
                Taxminiy vaqt: {cafe.delivery.etaMinutes[0]}–{cafe.delivery.etaMinutes[1]} daqiqa
              </li>
            </ul>
          </>
        ) : null}

        <h3 className="mb-2 mt-6 text-[16px] font-extrabold">Ko&apos;rinish</h3>
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-fill p-1.5" role="radiogroup" aria-label="Ko'rinish">
          {THEMES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={themeMode === id}
              onClick={() => {
                haptic.select();
                useTheme.getState().setMode(id);
              }}
              className={cn(
                "flex h-11 items-center justify-center gap-1.5 rounded-xl text-[14px] font-bold transition-all",
                themeMode === id ? "bg-surface text-ink shadow-card" : "text-mute",
              )}
            >
              <Icon className="size-[17px]" aria-hidden />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            haptic.tap();
            onClose();
            useUi.getState().push("orders");
          }}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-fill text-[15px] font-bold"
        >
          <History className="size-5" aria-hidden />
          Buyurtmalarim
        </button>
      </div>
    </Sheet>
  );
}

/** Ma'lumot oynasidagi yetkazish narxlari jadvali */
function deliveryPriceRows(pricing: DeliveryPricing): { range: string; price: string; free: boolean }[] {
  const fee = (n: number) => ({ price: n === 0 ? "Bepul" : formatSom(n), free: n === 0 });
  if (pricing.kind === "perKm") {
    const rows = [];
    if (pricing.freeKm > 0) rows.push({ range: `${pricing.freeKm} km gacha`, ...fee(0) });
    rows.push({
      range: pricing.freeKm > 0 ? `${pricing.freeKm} km dan keyin` : "Har km",
      price: `har km ${formatSom(pricing.perKm)}`,
      free: false,
    });
    return rows;
  }
  const sorted = [...pricing.tiers].sort((a, b) => a.upToKm - b.upToKm);
  return sorted.map((t, i) => ({ range: `${sorted[i - 1]?.upToKm ?? 0}–${t.upToKm} km`, ...fee(t.fee) }));
}
