"use client";

import { BellRing, Clock, CreditCard, Store, Truck } from "lucide-react";
import { cafe } from "@/data/config";
import { MODE_LABEL, PAY_LABEL } from "@/data/labels";
import { formatSom } from "@/lib/money";
import { haptic, openExternal } from "@/lib/tg";
import { useUi } from "@/store/ui";
import { Button } from "./ui/Button";

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="grid size-9 flex-none place-items-center rounded-full bg-fill text-mute">{icon}</span>
      <span className="flex-1 text-[14px] text-mute">{label}</span>
      <span className="text-right text-[14.5px] font-bold">{value}</span>
    </div>
  );
}

/** Buyurtma yuborilgach */
export function SuccessView() {
  const info = useUi((s) => s.success);
  const replaceStack = useUi((s) => s.replaceStack);

  if (!info) {
    return (
      <div className="view-scroll grid place-items-center px-8">
        <Button onClick={() => replaceStack(["menu"])}>Menyuga qaytish</Button>
      </div>
    );
  }
  const { order, dmAllowed } = info;
  const card = order.payment !== "cash";

  return (
    <>
      <div className="view-scroll px-5 pb-6 pt-10">
        <div className="flex flex-col items-center text-center">
          <svg width="92" height="92" viewBox="0 0 56 56" fill="none" aria-hidden className="pop-in">
            <circle className="check-circle" cx="28" cy="28" r="26.5" stroke="var(--c-ok)" strokeWidth="3" strokeLinecap="round" />
            <path className="check-mark" d="M16.5 29.5 24.5 37.5 40 20.5" stroke="var(--c-ok)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="rise-in mt-5 text-[26px] font-extrabold leading-8 tracking-tight [animation-delay:0.5s]">
            {order.paid ? "To'lov qabul qilindi" : card ? "To'lov tekshirilmoqda" : "Buyurtmangiz qabul qilindi"}
          </h1>
          <p className="rise-in mt-1.5 text-[15px] text-mute [animation-delay:0.6s]">Buyurtma raqami</p>
          <p className="rise-in mt-1 rounded-2xl bg-accent-soft px-5 py-1.5 text-[34px] font-extrabold tracking-[0.12em] text-accent [animation-delay:0.65s]">
            #{order.no}
          </p>
        </div>

        <section className="rise-in mt-8 rounded-3xl bg-surface p-4 shadow-card [animation-delay:0.75s]" aria-label="Buyurtma ma'lumoti">
          <div className="divide-y divide-line">
            <InfoRow
              icon={order.mode === "delivery" ? <Truck className="size-[18px]" aria-hidden /> : <Store className="size-[18px]" aria-hidden />}
              label="Turi"
              value={MODE_LABEL[order.mode]}
            />
            <InfoRow icon={<Clock className="size-[18px]" aria-hidden />} label="Vaqti" value={order.when} />
            <InfoRow icon={<CreditCard className="size-[18px]" aria-hidden />} label="To'lov" value={PAY_LABEL[order.payment]} />
          </div>
          <ul className="mt-2 space-y-1.5 border-t border-line pt-3 text-[14px]">
            {order.lines.map((l) => (
              <li key={`${l.input.itemId}-${l.name}-${l.details.join()}`} className="flex justify-between gap-3">
                <span className="min-w-0">
                  {l.qty} × {l.name}
                  {l.details.length ? <span className="text-mute"> ({l.details.join(", ")})</span> : null}
                </span>
                <span className="flex-none tabular-nums text-mute">{formatSom(l.total)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <span className="text-[16px] font-extrabold">Jami</span>
            <span className="text-[20px] font-extrabold tabular-nums">{formatSom(order.total)}</span>
          </div>
        </section>

        <p className="rise-in mt-5 px-2 text-center text-[14px] leading-[21px] text-mute [animation-delay:0.85s]">
          Kafe buyurtmani tasdiqlashi bilan sizga <b className="text-ink">Telegram&apos;dagi bot orqali</b> xabar beramiz. Savollar
          bo&apos;lsa: <a className="font-bold text-accent" href={`tel:${cafe.phone}`}>{cafe.phone}</a>
        </p>

        {!dmAllowed ? (
          <div className="rise-in mt-4 flex items-start gap-3 rounded-3xl bg-warn-soft p-4 text-warn [animation-delay:0.95s]">
            <BellRing className="mt-0.5 size-5 flex-none" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-extrabold leading-5">Xabarlarni olish uchun botni ishga tushiring</p>
              <p className="mt-1 text-[13px] leading-[18px]">
                Bot sizga hali yozolmaydi. Botni bir marta oching va &laquo;Start&raquo; tugmasini bosing.
              </p>
              <button
                type="button"
                onClick={() => openExternal(`https://t.me/${cafe.botUsername}?start=order`)}
                className="mt-2.5 rounded-full bg-warn/15 px-4 py-2 text-[13.5px] font-extrabold"
              >
                Botni ochish
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="bar flex flex-col gap-2">
        <Button
          full
          onClick={() => {
            haptic.tap();
            replaceStack(["menu"]);
          }}
        >
          Menyuga qaytish
        </Button>
        <Button
          full
          variant="ghost"
          size="md"
          onClick={() => {
            haptic.tap();
            replaceStack(["menu", "orders"]);
          }}
        >
          Buyurtmalarim
        </Button>
      </div>
    </>
  );
}
