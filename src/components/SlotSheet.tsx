"use client";

import { useMemo, useState } from "react";
import { cafe } from "@/data/config";
import { useCartPricing } from "@/hooks/useCartPricing";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import { WEEKDAY_SHORT, monthShort } from "@/lib/datetime";
import { getSlotDays } from "@/lib/hours";
import { describeLead } from "@/lib/open-label";
import { haptic } from "@/lib/tg";
import { useCheckout } from "@/store/checkout";
import { Sheet } from "./ui/Sheet";

/** Vaqtga buyurtma: kun va soatni tanlash */
export function SlotSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const now = useNow();
  const { leadMinutes } = useCartPricing();
  const schedule = useCheckout((s) => s.schedule);
  const days = useMemo(() => getSlotDays(cafe, now, leadMinutes), [now, leadMinutes]);
  const selectedAt = schedule?.type === "time" ? schedule.at : null;

  const [picked, setPicked] = useState(() => {
    const i = days.findIndex((d) => d.slots.some((s) => s.ms === selectedAt));
    return Math.max(0, i);
  });
  const day = days[Math.min(picked, Math.max(0, days.length - 1))];

  return (
    <Sheet open={open} onClose={onClose} label="Vaqtni tanlang" title="Vaqtni tanlang">
      <div className="px-5 pb-8">
        {days.length === 0 || !day ? (
          <div className="rounded-2xl bg-warn-soft p-4 text-[14px] leading-5 text-warn">
            Hozircha tanlash uchun bo&apos;sh vaqt yo&apos;q. Iltimos, keyinroq urinib ko&apos;ring yoki kafe bilan bog&apos;laning:{" "}
            <b>{cafe.phone}</b>
          </div>
        ) : (
          <>
            {leadMinutes > 0 ? (
              <p className="mb-4 rounded-2xl bg-warn-soft px-4 py-3 text-[13.5px] leading-5 text-warn">
                Savatdagi taomlar kamida <b>{describeLead(leadMinutes)}</b> oldin buyurtma qilinadi, shuning uchun eng yaqin vaqtlar
                ko&apos;rsatilmaydi.
              </p>
            ) : null}

            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist" aria-label="Kun">
              {days.map((d, i) => (
                <button
                  key={d.dateKey}
                  type="button"
                  role="tab"
                  aria-selected={i === picked}
                  onClick={() => {
                    haptic.select();
                    setPicked(i);
                  }}
                  className={cn(
                    "flex min-w-[78px] flex-none flex-col items-center rounded-2xl px-3 py-2.5 transition-colors",
                    i === picked ? "bg-ink text-bg" : "bg-fill text-ink",
                  )}
                >
                  <span className="text-[14px] font-extrabold">
                    {d.dayOffset === 0 ? "Bugun" : d.dayOffset === 1 ? "Ertaga" : WEEKDAY_SHORT[d.weekday]}
                  </span>
                  <span className={cn("text-[12px]", i === picked ? "opacity-70" : "text-mute")}>
                    {d.day}-{monthShort(d.month)}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2" role="listbox" aria-label="Soat">
              {day.slots.map((slot) => {
                const selected = slot.ms === selectedAt;
                return (
                  <button
                    key={slot.ms}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      haptic.select();
                      useCheckout.getState().patch({ schedule: { type: "time", at: slot.ms } });
                      onClose();
                    }}
                    className={cn(
                      "h-12 rounded-xl text-[15px] font-bold tabular-nums transition-colors active:scale-95",
                      selected ? "bg-accent text-accent-ink shadow-float" : "bg-fill text-ink",
                    )}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
