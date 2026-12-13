"use client";

import { Banknote, CalendarClock, ChevronRight, CircleAlert, CreditCard, MapPin, Store, Truck, Zap } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { cafe } from "@/data/config";
import { PAY_LABEL } from "@/data/labels";
import { useCartPricing } from "@/hooks/useCartPricing";
import { nowMs, useNow } from "@/hooks/useNow";
import type { OrderRequest, Schedule } from "@/lib/api-types";
import { reportPaymentCancelled, sendOrder } from "@/lib/api-client";
import { firstErrorKey, validateCheckout } from "@/lib/checkout-validation";
import { cn } from "@/lib/cn";
import { describeScheduled } from "@/lib/datetime";
import { computeTotals, quoteDelivery } from "@/lib/geo";
import { asapAllowed, getSlotDays } from "@/lib/hours";
import { formatSom } from "@/lib/money";
import { describeLead } from "@/lib/open-label";
import { maskUzPhone, normalizeUzPhone } from "@/lib/phone";
import { haptic, isTelegram, openExternal, openInvoice } from "@/lib/tg";
import type { OrderMode, PayMethod } from "@/lib/types";
import { useCart } from "@/store/cart";
import { useCheckout } from "@/store/checkout";
import { useHistory, type SavedOrder } from "@/store/history";
import { useServer } from "@/store/server";
import { toast } from "@/store/toast";
import { useUi } from "@/store/ui";
import { ViewHeader } from "./ViewHeader";
import { Button } from "./ui/Button";
import { Field, Section, inputClass } from "./ui/Field";
import { Price } from "./ui/Price";

const choiceClass = (selected: boolean) =>
  cn(
    "flex flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition-colors",
    selected ? "border-accent bg-accent-soft" : "border-transparent bg-fill",
  );

const mapUrl = () =>
  cafe.mapUrl ?? `https://www.google.com/maps?q=${cafe.location.lat.toFixed(6)},${cafe.location.lng.toFixed(6)}`;

export function CheckoutView() {
  const pop = useUi((s) => s.pop);
  const openSheet = useUi((s) => s.openSheet);
  const form = useCheckout();
  const patch = form.patch;
  const pricing = useCartPricing();
  const payments = useServer((s) => s.payments);
  const ordersEnabled = useServer((s) => s.ordersEnabled);
  const now = useNow();

  const [showErrors, setShowErrors] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const mode: OrderMode = !cafe.delivery.enabled ? "pickup" : !cafe.pickup.enabled ? "delivery" : form.mode;
  const bothModes = cafe.delivery.enabled && cafe.pickup.enabled;

  // Vaqt: mijoz tanlagani hali yaroqli bo'lsa o'sha, bo'lmasa eng mosi
  const slotDays = useMemo(() => getSlotDays(cafe, now, pricing.leadMinutes), [now, pricing.leadMinutes]);
  const asapOk = asapAllowed(cafe, now, pricing.leadMinutes);
  const schedule = useMemo<Schedule | null>(() => {
    const chosen = form.schedule;
    if (chosen?.type === "time" && slotDays.some((d) => d.slots.some((s) => s.ms === chosen.at))) return chosen;
    if (chosen?.type === "asap" && asapOk) return chosen;
    if (asapOk) return { type: "asap" };
    const first = slotDays[0]?.slots[0];
    return first ? { type: "time", at: first.ms } : null;
  }, [form.schedule, slotDays, asapOk]);

  const quote = mode === "delivery" && form.location ? quoteDelivery(cafe, form.location) : null;
  const totals = computeTotals(cafe, pricing.subtotal, mode, quote);
  const payment: PayMethod = form.payment !== "cash" && !payments[form.payment] ? "cash" : form.payment;
  const errors = validateCheckout(cafe, {
    mode,
    name: form.name,
    phone: form.phone,
    addressText: form.addressText,
    location: form.location,
    subtotal: pricing.subtotal,
    schedule,
  });

  // Tizim cheklovlari (hudud, minimal summa) darrov ko'rinadi; qolgan xatolar "Buyurtma berish" bosilgach
  const visible = (key: keyof typeof errors): string | undefined =>
    errors[key] && (showErrors || key === "min" || (key === "location" && form.location)) ? errors[key] : undefined;

  const whenLabel = schedule?.type === "time" ? describeScheduled(schedule.at, now, cafe.utcOffsetMinutes) : "Imkon qadar tez";
  const inTelegram = isTelegram();

  async function submit() {
    if (submitting) return;
    setShowErrors(true);
    const first = firstErrorKey(errors);
    if (first || !schedule) {
      haptic.error();
      setShakeKey((k) => k + 1);
      document.getElementById(first === "min" ? "field-min" : `field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const phone = normalizeUzPhone(form.phone);
    if (!phone || pricing.valid.length === 0) return;

    const request: OrderRequest = {
      lines: pricing.rows.flatMap((r) =>
        r.resolved ? [{ itemId: r.line.itemId, qty: r.line.qty, options: r.line.options, addons: r.line.addons }] : [],
      ),
      mode,
      name: form.name.trim(),
      phone,
      address:
        mode === "delivery"
          ? {
              text: form.addressText.trim(),
              entrance: form.entrance.trim() || undefined,
              landmark: form.landmark.trim() || undefined,
            }
          : undefined,
      location: mode === "delivery" && form.location ? { lat: form.location.lat, lng: form.location.lng } : undefined,
      schedule,
      payment,
      comment: form.comment.trim() || undefined,
    };

    setSubmitting(true);
    haptic.tap();
    const res = await sendOrder(request);
    if (!res.ok) {
      setSubmitting(false);
      haptic.error();
      toast.error(res.message);
      return;
    }

    let paid = false;
    if (res.invoiceUrl) {
      const status = await openInvoice(res.invoiceUrl);
      if (status === "cancelled" || status === "failed") {
        if (res.cancelToken && res.adminMsgId) {
          void reportPaymentCancelled({ orderNo: res.orderNo, adminMsgId: res.adminMsgId, token: res.cancelToken });
        }
        setSubmitting(false);
        haptic.warning();
        toast.error("To'lov amalga oshmadi, buyurtma qabul qilinmadi. Yana urinib ko'ring yoki naqd pulni tanlang.");
        return;
      }
      paid = status === "paid";
    }

    const saved: SavedOrder = {
      no: res.orderNo,
      at: nowMs(),
      mode,
      payment,
      paid,
      total: res.total,
      when: whenLabel,
      lines: pricing.rows.flatMap((r) =>
        r.resolved
          ? [
              {
                input: { itemId: r.line.itemId, qty: r.line.qty, options: r.line.options, addons: r.line.addons },
                name: r.resolved.name,
                details: r.resolved.details,
                qty: r.line.qty,
                total: r.resolved.total,
              },
            ]
          : [],
      ),
    };
    useHistory.getState().add(saved);
    useCart.getState().clear();
    useCheckout.getState().resetOneOff();
    useUi.getState().setSuccess({ order: saved, dmAllowed: res.dmAllowed });
    haptic.success();
    useUi.getState().replaceStack(["menu", "success"]);
    setSubmitting(false);
  }

  const timeSub =
    schedule?.type === "time"
      ? describeScheduled(schedule.at, now, cafe.utcOffsetMinutes)
      : slotDays.length > 0
        ? "Kun va soatni tanlang"
        : "Vaqt yo'q";

  return (
    <>
      <ViewHeader title="Buyurtma" onBack={pop} />

      <div ref={scroller} className="view-scroll">
        <div className="flex flex-col gap-3 px-4 pb-6 pt-1">
          {bothModes ? (
            <div className="grid grid-cols-2 gap-1.5 rounded-[22px] bg-fill p-1.5" role="radiogroup" aria-label="Buyurtma turi">
              {(
                [
                  { id: "delivery", label: "Yetkazib berish", sub: `${cafe.delivery.etaMinutes[0]}–${cafe.delivery.etaMinutes[1]} daqiqa`, icon: Truck },
                  { id: "pickup", label: "Olib ketish", sub: `${cafe.pickup.prepMinutes} daqiqada tayyor`, icon: Store },
                ] as const
              ).map(({ id, label, sub, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  onClick={() => {
                    haptic.select();
                    patch({ mode: id });
                  }}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-2xl px-3 py-3 text-center transition-all",
                    mode === id ? "bg-surface shadow-card" : "text-mute",
                  )}
                >
                  <Icon className={cn("mb-0.5 size-6", mode === id && "text-accent")} aria-hidden />
                  <span className={cn("text-[15px] font-extrabold", mode === id && "text-ink")}>{label}</span>
                  <span className="text-[12px]">{sub}</span>
                </button>
              ))}
            </div>
          ) : null}

          {mode === "delivery" ? (
            <Section title="Yetkazish manzili">
              <div id="field-location" className={cn("scroll-mt-24", visible("location") && "shake")} key={visible("location") ? `l${shakeKey}` : "l"}>
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap();
                    openSheet({ type: "map" });
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors",
                    visible("location") ? "border-bad bg-bad-soft" : form.location ? "border-transparent bg-fill" : "border-dashed border-accent bg-accent-soft",
                  )}
                >
                  <span className="grid size-11 flex-none place-items-center rounded-full bg-surface text-accent shadow-card">
                    <MapPin className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    {form.location && quote?.deliverable ? (
                      <>
                        <span className="block text-[15px] font-extrabold leading-5">Joy xaritada belgilangan</span>
                        <span className="block text-[13px] leading-[18px] text-mute">
                          {quote.distanceKm} km ·{" "}
                          {totals.freeDelivery || totals.deliveryFee === 0 ? "yetkazish bepul" : `yetkazish ${formatSom(totals.deliveryFee)}`}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="block text-[15px] font-extrabold leading-5">
                          {form.location ? "Boshqa joyni belgilang" : "Xaritadan joyni belgilang"}
                        </span>
                        <span className="block text-[13px] leading-[18px] text-mute">Kuryer aniq topishi uchun kerak</span>
                      </>
                    )}
                  </span>
                  <span className="flex-none text-[13px] font-bold text-accent">{form.location ? "O'zgartirish" : "Belgilash"}</span>
                </button>
                {visible("location") ? (
                  <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold leading-[18px] text-bad">
                    <CircleAlert className="mt-px size-4 flex-none" aria-hidden />
                    {visible("location")}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-3">
                <Field id="address" label="Manzil" error={visible("address")} shakeKey={shakeKey}>
                  <input
                    id="address"
                    className={inputClass(!!visible("address"))}
                    value={form.addressText}
                    onChange={(e) => patch({ addressText: e.target.value })}
                    placeholder="Ko'cha nomi, uy raqami"
                    autoComplete="street-address"
                    enterKeyHint="next"
                    maxLength={240}
                    aria-invalid={!!visible("address")}
                    aria-describedby={visible("address") ? "address-error" : undefined}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="entrance" label="Kirish, qavat, xonadon">
                    <input
                      id="entrance"
                      className={inputClass()}
                      value={form.entrance}
                      onChange={(e) => patch({ entrance: e.target.value })}
                      placeholder="2-kirish, 5-qavat"
                      enterKeyHint="next"
                      maxLength={80}
                    />
                  </Field>
                  <Field id="landmark" label="Mo'ljal">
                    <input
                      id="landmark"
                      className={inputClass()}
                      value={form.landmark}
                      onChange={(e) => patch({ landmark: e.target.value })}
                      placeholder="Bank yonida"
                      enterKeyHint="next"
                      maxLength={120}
                    />
                  </Field>
                </div>
              </div>

              {visible("min") ? (
                <div id="field-min" key={`m${shakeKey}`} className="shake mt-4 flex items-start gap-3 rounded-2xl bg-warn-soft p-3.5 text-warn" role="alert">
                  <CircleAlert className="mt-0.5 size-[18px] flex-none" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold leading-5">{visible("min")}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={pop}
                        className="rounded-full bg-warn/15 px-3.5 py-1.5 text-[13px] font-extrabold"
                      >
                        Taom qo&apos;shish
                      </button>
                      {cafe.pickup.enabled ? (
                        <button
                          type="button"
                          onClick={() => patch({ mode: "pickup" })}
                          className="rounded-full bg-warn/15 px-3.5 py-1.5 text-[13px] font-extrabold"
                        >
                          Olib ketaman
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </Section>
          ) : (
            <Section title="Olib ketish manzili">
              <div className="flex items-start gap-3">
                <span className="grid size-11 flex-none place-items-center rounded-full bg-accent-soft text-accent">
                  <Store className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-extrabold leading-5">{cafe.name}</p>
                  <p className="mt-0.5 text-[13.5px] leading-5 text-mute">{cafe.address}</p>
                  <button
                    type="button"
                    onClick={() => openExternal(mapUrl())}
                    className="mt-1.5 text-[13.5px] font-bold text-accent underline underline-offset-2"
                  >
                    Xaritada ko&apos;rish
                  </button>
                </div>
              </div>
            </Section>
          )}

          <Section id="field-time" title="Qachonga kerak?">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!asapOk}
                aria-pressed={schedule?.type === "asap"}
                onClick={() => {
                  haptic.select();
                  patch({ schedule: { type: "asap" } });
                }}
                className={cn(choiceClass(schedule?.type === "asap"), !asapOk && "opacity-45")}
              >
                <Zap className={cn("size-5", schedule?.type === "asap" ? "text-accent" : "text-mute")} aria-hidden />
                <span className="text-[15px] font-extrabold leading-5">Imkon qadar tez</span>
                <span className="text-[12.5px] leading-4 text-mute">
                  {mode === "delivery"
                    ? `${cafe.delivery.etaMinutes[0]}–${cafe.delivery.etaMinutes[1]} daqiqada`
                    : `${cafe.pickup.prepMinutes} daqiqada tayyor`}
                </span>
              </button>
              <button
                type="button"
                disabled={slotDays.length === 0}
                aria-pressed={schedule?.type === "time"}
                onClick={() => {
                  haptic.tap();
                  openSheet({ type: "slots" });
                }}
                className={cn(choiceClass(schedule?.type === "time"), slotDays.length === 0 && "opacity-45")}
              >
                <CalendarClock className={cn("size-5", schedule?.type === "time" ? "text-accent" : "text-mute")} aria-hidden />
                <span className="text-[15px] font-extrabold leading-5">Vaqtni tanlash</span>
                <span className="text-[12.5px] leading-4 text-mute">{timeSub}</span>
              </button>
            </div>
            {!asapOk ? (
              <p className="mt-3 text-[13px] leading-[18px] text-mute">
                {pricing.leadMinutes > 0
                  ? `Savatda oldindan buyurtma qilinadigan taom bor (kamida ${describeLead(pricing.leadMinutes)} oldin), shuning uchun vaqt tanlang.`
                  : "Hozir kafe buyurtma qabul qilmaydi. Ish vaqti ichidagi istalgan vaqtni tanlang."}
              </p>
            ) : null}
            {visible("time") ? (
              <p role="alert" className="mt-3 flex items-start gap-1.5 text-[13px] font-semibold leading-[18px] text-bad">
                <CircleAlert className="mt-px size-4 flex-none" aria-hidden />
                {visible("time")}
              </p>
            ) : null}
          </Section>

          <Section title="Siz haqingizda">
            <div className="flex flex-col gap-3">
              <Field id="name" label="Ismingiz" error={visible("name")} shakeKey={shakeKey}>
                <input
                  id="name"
                  className={inputClass(!!visible("name"))}
                  value={form.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder="Ismingiz"
                  autoComplete="name"
                  enterKeyHint="next"
                  maxLength={60}
                  aria-invalid={!!visible("name")}
                  aria-describedby={visible("name") ? "name-error" : undefined}
                />
              </Field>
              <Field id="phone" label="Telefon raqamingiz" error={visible("phone")} shakeKey={shakeKey}>
                <input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  className={inputClass(!!visible("phone"))}
                  value={form.phone}
                  onChange={(e) => patch({ phone: maskUzPhone(e.target.value) })}
                  placeholder="+998 90 123 45 67"
                  autoComplete="tel"
                  enterKeyHint="done"
                  aria-invalid={!!visible("phone")}
                  aria-describedby={visible("phone") ? "phone-error" : undefined}
                />
              </Field>
            </div>
          </Section>

          <Section title="To'lov usuli">
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="To'lov usuli">
              {(["cash", "payme", "click"] as const)
                .filter((m) => m === "cash" || payments[m])
                .map((m) => {
                  const selected = payment === m;
                  const Icon = m === "cash" ? Banknote : CreditCard;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        haptic.select();
                        patch({ payment: m });
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors",
                        selected ? "border-accent bg-accent-soft" : "border-transparent bg-fill",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 flex-none place-items-center rounded-full",
                          selected ? "bg-accent text-accent-ink" : "bg-surface text-mute",
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-extrabold leading-5">
                          {m === "cash" ? PAY_LABEL.cash : `${PAY_LABEL[m]} (karta)`}
                        </span>
                        <span className="block text-[12.5px] leading-4 text-mute">
                          {m === "cash"
                            ? mode === "delivery"
                              ? "Kuryerga topshirasiz"
                              : "Kafeda to'laysiz"
                            : "Telegram ichida xavfsiz to'lov oynasi ochiladi"}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "grid size-[22px] flex-none place-items-center rounded-full border-2",
                          selected ? "border-accent bg-accent" : "border-line bg-surface",
                        )}
                        aria-hidden
                      >
                        {selected ? <span className="size-2 rounded-full bg-accent-ink" /> : null}
                      </span>
                    </button>
                  );
                })}
            </div>
          </Section>

          <Section title="Izoh" aside={<span className="text-[12px] font-semibold text-mute">ixtiyoriy</span>}>
            <label htmlFor="comment" className="sr-only">
              Izoh
            </label>
            <textarea
              id="comment"
              rows={2}
              maxLength={300}
              value={form.comment}
              onChange={(e) => patch({ comment: e.target.value })}
              placeholder="Masalan: shirinroq bo'lsin, qo'ng'iroq qilmang, tabrik yozuvi..."
              className="w-full resize-none rounded-2xl border-2 border-transparent bg-fill px-4 py-3 text-[16px] font-semibold leading-6 outline-none transition-colors placeholder:font-medium placeholder:text-mute/70 focus:border-accent focus:bg-surface"
            />
          </Section>

          <Section title="Hisob">
            <div className="flex flex-col gap-2 text-[15px]">
              <div className="flex items-center justify-between">
                <span className="text-mute">Taomlar ({pricing.count} ta)</span>
                <Price value={totals.subtotal} className="text-[15px]" />
              </div>
              {mode === "delivery" ? (
                <div className="flex items-center justify-between">
                  <span className="text-mute">Yetkazib berish{quote?.deliverable ? ` (${quote.distanceKm} km)` : ""}</span>
                  {!totals.feeKnown ? (
                    <span className="text-[13px] font-semibold text-mute">joy belgilangach</span>
                  ) : totals.deliveryFee === 0 ? (
                    <span className="font-extrabold text-ok">Bepul 🎉</span>
                  ) : (
                    <Price value={totals.deliveryFee} className="text-[15px]" />
                  )}
                </div>
              ) : null}
              <div className="mt-1 flex items-center justify-between border-t border-line pt-3">
                <span className="text-[16px] font-extrabold">Jami</span>
                <Price value={totals.total} className="text-[20px]" />
              </div>
            </div>
          </Section>
        </div>
      </div>

      <div className="bar">
        {!inTelegram ? (
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-mute">
              Buyurtma berish uchun ilovani Telegram ichidan, bot orqali oching.
            </p>
            <Button size="md" onClick={() => openExternal(`https://t.me/${cafe.botUsername}`)}>
              Botni ochish
            </Button>
          </div>
        ) : !ordersEnabled ? (
          <p className="text-center text-[13.5px] font-semibold leading-5 text-bad">
            Buyurtma qabul qilish hozircha sozlanmagan. Kafe bilan bog&apos;laning: {cafe.phone}
          </p>
        ) : (
          <Button full loading={submitting} onClick={submit}>
            {payment === "cash" ? "Buyurtma berish" : "To'lash"}
            <span className="opacity-60" aria-hidden>
              ·
            </span>
            <span className="tabular-nums">{formatSom(totals.total)}</span>
            {!submitting ? <ChevronRight className="-mr-1 size-5 opacity-70 max-[339px]:hidden" aria-hidden /> : null}
          </Button>
        )}
      </div>
    </>
  );
}
