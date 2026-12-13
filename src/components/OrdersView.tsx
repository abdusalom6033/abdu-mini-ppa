"use client";

import { Receipt, RotateCcw } from "lucide-react";
import { cafe } from "@/data/config";
import { CART_LIMIT_MSG, MODE_LABEL, PAY_LABEL } from "@/data/labels";
import { menuIndex } from "@/data/menu-index";
import { formatDateTime } from "@/lib/datetime";
import { formatSom } from "@/lib/money";
import { resolveLine } from "@/lib/pricing";
import { haptic } from "@/lib/tg";
import { useCart } from "@/store/cart";
import { useHistory, type SavedOrder } from "@/store/history";
import { toast } from "@/store/toast";
import { useUi } from "@/store/ui";
import { ViewHeader } from "./ViewHeader";
import { Button } from "./ui/Button";

/** Eski buyurtmani savatga qaytaradi: menyuda endi yo'q taomlar o'tkazib yuboriladi */
function reorder(order: SavedOrder): void {
  const cart = useCart.getState();
  let added = 0;
  let skipped = 0;
  let full = false;
  for (const line of order.lines) {
    const r = resolveLine(menuIndex, line.input, cafe.limits.maxQtyPerLine);
    if (!r.ok) {
      skipped += 1;
      continue;
    }
    const { itemId, options, addons } = line.input;
    if (cart.add({ itemId, options, addons }, line.input.qty) === "limit") full = true;
    else added += 1;
  }
  if (added === 0) {
    haptic.error();
    toast.error(full ? CART_LIMIT_MSG : "Bu buyurtmadagi taomlar hozir menyuda yo'q.");
    return;
  }
  haptic.success();
  if (skipped > 0 || full) toast.info(`${added} ta taom savatga qo'shildi, ${skipped + (full ? 1 : 0)} tasi qo'shilmadi.`);
  useUi.getState().push("cart");
}

export function OrdersView() {
  const orders = useHistory((s) => s.orders);
  const pop = useUi((s) => s.pop);

  return (
    <>
      <ViewHeader title="Buyurtmalarim" onBack={pop} />
      {orders.length === 0 ? (
        <div className="view-scroll grid place-items-center px-8">
          <div className="flex flex-col items-center gap-3 pb-24 text-center">
            <span className="grid size-24 place-items-center rounded-[32px] bg-accent-soft text-accent">
              <Receipt className="size-11" aria-hidden />
            </span>
            <p className="mt-2 text-[22px] font-extrabold tracking-tight">Hali buyurtma yo&apos;q</p>
            <p className="max-w-[270px] text-[15px] leading-[22px] text-mute">
              Birinchi buyurtmangizdan keyin u shu yerda ko&apos;rinadi. Keyin bir bosishda takrorlashingiz mumkin.
            </p>
            <Button className="mt-3" onClick={pop}>
              Menyuga o&apos;tish
            </Button>
          </div>
        </div>
      ) : (
        <div className="view-scroll px-4 pb-8 pt-1">
          <ul className="flex flex-col gap-3">
            {orders.map((o) => (
              <li key={o.no} className="rounded-3xl bg-surface p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[17px] font-extrabold tracking-wide">#{o.no}</p>
                    <p className="text-[12.5px] text-mute">{formatDateTime(o.at, cafe.utcOffsetMinutes)}</p>
                  </div>
                  <span className="rounded-full bg-fill px-3 py-1 text-[12px] font-bold text-mute">
                    {MODE_LABEL[o.mode]} · {PAY_LABEL[o.payment]}
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-[14px] leading-5">
                  {o.lines.map((l) => (
                    <li key={`${l.input.itemId}-${l.details.join()}`} className="flex justify-between gap-3">
                      <span className="min-w-0">
                        {l.qty} × {l.name}
                        {l.details.length ? <span className="text-mute"> ({l.details.join(", ")})</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <span className="text-[17px] font-extrabold tabular-nums">{formatSom(o.total)}</span>
                  <Button size="sm" variant="soft" onClick={() => reorder(o)}>
                    <RotateCcw className="size-4" aria-hidden />
                    Takrorlash
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
