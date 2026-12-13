"use client";

import { Gift, Plus, ShoppingBag, Sparkles, Trash2, Truck } from "lucide-react";
import { cafe } from "@/data/config";
import { CART_LIMIT_MSG } from "@/data/labels";
import { menu } from "@/data/menu";
import { useCartPricing } from "@/hooks/useCartPricing";
import { cn } from "@/lib/cn";
import { formatSom } from "@/lib/money";
import { fromPrice } from "@/lib/pricing";
import { confirmDialog, haptic } from "@/lib/tg";
import type { MenuItem } from "@/lib/types";
import { useCart } from "@/store/cart";
import { useCheckout } from "@/store/checkout";
import { toast } from "@/store/toast";
import { useUi } from "@/store/ui";
import { ItemArt } from "./ItemArt";
import { ViewHeader } from "./ViewHeader";
import { Button } from "./ui/Button";
import { Price } from "./ui/Price";
import { Stepper } from "./ui/Stepper";

function DeliveryProgress({ subtotal }: { subtotal: number }) {
  const { minOrder, freeFrom } = cafe.delivery;

  if (subtotal < minOrder) {
    return (
      <Progress
        tone="warn"
        icon={<Truck className="size-5" aria-hidden />}
        title={`Yetkazib berish uchun yana ${formatSom(minOrder - subtotal)} qo'shing`}
        hint={`Minimal buyurtma: ${formatSom(minOrder)}. Olib ketish uchun cheklov yo'q.`}
        value={subtotal / minOrder}
      />
    );
  }
  if (freeFrom !== null && subtotal < freeFrom) {
    return (
      <Progress
        tone="accent"
        icon={<Gift className="size-5" aria-hidden />}
        title={`Bepul yetkazishgacha yana ${formatSom(freeFrom - subtotal)}`}
        hint={`${formatSom(freeFrom)} dan yuqori buyurtmada yetkazish bepul.`}
        value={subtotal / freeFrom}
      />
    );
  }
  if (freeFrom !== null) {
    return (
      <Progress tone="ok" icon={<Sparkles className="size-5" aria-hidden />} title="Yetkazib berish bepul!" hint="Siz bepul yetkazish shartini bajardingiz." value={1} />
    );
  }
  return null;
}

function Progress({
  tone,
  icon,
  title,
  hint,
  value,
}: {
  tone: "warn" | "accent" | "ok";
  icon: React.ReactNode;
  title: string;
  hint: string;
  value: number;
}) {
  return (
    <div
      className={cn(
        "mt-4 rounded-3xl p-4",
        tone === "warn" && "bg-warn-soft text-warn",
        tone === "accent" && "bg-accent-soft text-accent",
        tone === "ok" && "bg-ok-soft text-ok",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex-none">{icon}</span>
        <div className="min-w-0">
          <p className="text-[15px] font-extrabold leading-5">{title}</p>
          <p className="mt-0.5 text-[12.5px] leading-[17px] opacity-85">{hint}</p>
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-current/15">
        <div
          className="h-full rounded-full bg-current transition-[width] duration-500 ease-out"
          style={{ width: `${Math.max(6, Math.min(100, Math.round(value * 100)))}%` }}
        />
      </div>
    </div>
  );
}

function UpsellCard({ item }: { item: MenuItem }) {
  const openSheet = useUi((s) => s.openSheet);
  const simple = !item.options?.length && !item.addons?.length;
  const { price, isFrom } = fromPrice(item);

  const add = () => {
    if (!simple) {
      haptic.tap();
      openSheet({ type: "product", itemId: item.id });
      return;
    }
    if (useCart.getState().add({ itemId: item.id, options: {}, addons: [] }, 1) === "limit") {
      haptic.warning();
      toast.error(CART_LIMIT_MSG);
    } else haptic.tap();
  };

  return (
    <div className="flex w-[232px] flex-none snap-start items-center gap-3 rounded-2xl bg-surface p-2.5 shadow-card">
      <ItemArt item={item} className="size-14 flex-none rounded-xl" emojiSize={30} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-[14px] font-bold leading-5">{item.name}</p>
        <p className="text-[13px] text-mute">
          {isFrom ? "dan " : ""}
          <Price value={price} className="text-[13px] text-ink" unit={false} />
        </p>
      </div>
      <button
        type="button"
        aria-label={`${item.name}: savatga qo'shish`}
        onClick={add}
        className="grid size-9 flex-none place-items-center rounded-full bg-accent-soft text-accent transition-transform active:scale-90"
      >
        <Plus className="size-5" strokeWidth={2.6} aria-hidden />
      </button>
    </div>
  );
}

export function CartView() {
  const { rows, subtotal, count } = useCartPricing();
  const mode = useCheckout((s) => s.mode);
  const pop = useUi((s) => s.pop);
  const push = useUi((s) => s.push);

  const shown = rows.filter((r) => r.resolved);

  const inCart = new Set(shown.map((r) => r.line.itemId));
  const upsell = menu.items.filter((i) => i.upsell && !i.soldOut && !inCart.has(i.id)).slice(0, 6);

  const clearCart = async () => {
    if (await confirmDialog("Savatdagi hamma narsa o'chiriladi. Davom etamizmi?")) {
      useCart.getState().clear();
      haptic.warning();
      pop();
    }
  };

  const change = (key: string, next: number) => {
    if (useCart.getState().setQty(key, next) === "limit") {
      haptic.warning();
      toast.error(CART_LIMIT_MSG);
    }
  };

  if (shown.length === 0) {
    return (
      <>
        <ViewHeader title="Savat" onBack={pop} />
        <div className="view-scroll grid place-items-center px-8">
          <div className="flex flex-col items-center gap-3 pb-24 text-center">
            <span className="grid size-24 place-items-center rounded-[32px] bg-accent-soft text-accent">
              <ShoppingBag className="size-11" aria-hidden />
            </span>
            <p className="mt-2 text-[22px] font-extrabold tracking-tight">Savat bo&apos;sh</p>
            <p className="max-w-[260px] text-[15px] leading-[22px] text-mute">
              Menyudan o&apos;zingizga yoqqan taomlarni tanlang. Biz tez va issiq yetkazamiz.
            </p>
            <Button className="mt-3" onClick={pop}>
              Menyuga qaytish
            </Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <ViewHeader
        title="Savat"
        onBack={pop}
        right={
          <button
            type="button"
            onClick={clearCart}
            className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-bold text-mute transition-colors active:bg-fill"
          >
            <Trash2 className="size-4" aria-hidden />
            Tozalash
          </button>
        }
      />

      <div className="view-scroll px-4 pb-6">
        <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-surface shadow-card">
          {shown.map(({ line, item, resolved }) =>
            resolved && item ? (
              <li key={line.key} className="flex gap-3 p-3">
                <ItemArt item={item} className="size-[72px] flex-none rounded-2xl" emojiSize={38} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-[15px] font-bold leading-5">{item.name}</p>
                    <Price value={resolved.total} className="mt-0.5 flex-none text-[15px]" unit={false} />
                  </div>
                  {resolved.details.length > 0 ? (
                    <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[17px] text-mute">{resolved.details.join(" · ")}</p>
                  ) : null}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <span className="text-[12.5px] text-mute">{formatSom(resolved.unitPrice)} / dona</span>
                    <Stepper
                      size="sm"
                      removable
                      value={line.qty}
                      onChange={(n) => change(line.key, n)}
                      label={item.name}
                    />
                  </div>
                </div>
              </li>
            ) : null,
          )}
        </ul>

        {mode === "delivery" && cafe.delivery.enabled ? <DeliveryProgress subtotal={subtotal} /> : null}

        {upsell.length > 0 ? (
          <section className="mt-6" aria-label="Yana qo'shing">
            <h2 className="mb-3 text-[18px] font-extrabold tracking-tight">Yana qo&apos;shing</h2>
            <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-2">
              {upsell.map((item) => (
                <UpsellCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-6 rounded-3xl bg-surface p-4 shadow-card" aria-label="Hisob">
          <div className="flex items-center justify-between text-[15px]">
            <span className="text-mute">Taomlar ({count} ta)</span>
            <Price value={subtotal} className="text-[15px]" />
          </div>
          {mode === "delivery" && cafe.delivery.enabled ? (
            <div className="mt-2 flex items-center justify-between text-[15px]">
              <span className="text-mute">Yetkazib berish</span>
              <span className="text-[13px] font-semibold text-mute">manzilga qarab</span>
            </div>
          ) : null}
        </section>
      </div>

      <div className="bar">
        <Button
          full
          onClick={() => {
            haptic.tap();
            push("checkout");
          }}
        >
          Rasmiylashtirish
          <span className="opacity-60" aria-hidden>
            ·
          </span>
          <span className="tabular-nums">{formatSom(subtotal)}</span>
        </Button>
      </div>
    </>
  );
}

