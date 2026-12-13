"use client";

import { Heart, Plus } from "lucide-react";
import { memo } from "react";
import { BADGE_LABEL, CART_LIMIT_MSG } from "@/data/labels";
import { cn } from "@/lib/cn";
import { fromPrice, lineKey } from "@/lib/pricing";
import { haptic } from "@/lib/tg";
import type { MenuItem } from "@/lib/types";
import { useCart } from "@/store/cart";
import { useFavorites } from "@/store/favorites";
import { toast } from "@/store/toast";
import { useUi } from "@/store/ui";
import { ItemArt } from "./ItemArt";
import { Price } from "./ui/Price";
import { Stepper } from "./ui/Stepper";

interface ProductCardProps {
  item: MenuItem;
  className?: string;
}

export const ProductCard = memo(function ProductCard({ item, className }: ProductCardProps) {
  const openSheet = useUi((s) => s.openSheet);
  const isFav = useFavorites((s) => s.ids.includes(item.id));
  const inCart = useCart((s) => s.lines.reduce((n, l) => (l.itemId === item.id ? n + l.qty : n), 0));

  // Variant va qo'shimchasi yo'q taom: kartochkaning o'zidan qo'shiladi
  const simple = !item.options?.length && !item.addons?.length;
  const simpleInput = { itemId: item.id, options: {}, addons: [] };
  const simpleKey = lineKey(simpleInput);
  const { price, isFrom } = fromPrice(item);

  const open = () => {
    haptic.tap();
    openSheet({ type: "product", itemId: item.id });
  };

  const addSimple = () => {
    if (useCart.getState().add(simpleInput, 1) === "limit") {
      haptic.warning();
      toast.error(CART_LIMIT_MSG);
    } else haptic.tap();
  };

  const changeSimple = (next: number) => {
    if (useCart.getState().setQty(simpleKey, next) === "limit") {
      haptic.warning();
      toast.error(CART_LIMIT_MSG);
    }
  };

  const badge = item.badges?.[0];

  return (
    <article className={cn("flex flex-col rounded-[24px] bg-surface p-2.5 shadow-card", className)}>
      <div className="relative">
        <button type="button" onClick={open} className="press block w-full" aria-label={`${item.name}: batafsil`}>
          <ItemArt item={item} className="aspect-[4/3] w-full rounded-[18px]" muted={item.soldOut} emojiSize={52} />
        </button>
        {badge && !item.soldOut ? (
          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-surface/90 px-2 py-1 text-[11px] font-extrabold leading-none text-ink shadow-sm backdrop-blur">
            {BADGE_LABEL[badge]}
          </span>
        ) : null}
        {item.soldOut ? (
          <span className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="rounded-full bg-ink px-3 py-1.5 text-[12px] font-extrabold text-bg">Tugagan</span>
          </span>
        ) : null}
        <button
          type="button"
          aria-label={isFav ? `${item.name}: sevimlilardan olib tashlash` : `${item.name}: sevimlilarga qo'shish`}
          aria-pressed={isFav}
          onClick={() => {
            haptic.select();
            useFavorites.getState().toggle(item.id);
          }}
          className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-surface/85 shadow-sm backdrop-blur transition-transform active:scale-90"
        >
          <Heart className={cn("size-[17px]", isFav ? "fill-accent text-accent" : "text-mute")} aria-hidden />
        </button>
        {item.soldOut ? null : (
          <div className="absolute bottom-2 right-2">
            {simple && inCart > 0 ? (
              <Stepper size="sm" removable onSurface value={inCart} onChange={changeSimple} label={item.name} />
            ) : (
              <button
                type="button"
                aria-label={`${item.name}: savatga qo'shish`}
                onClick={simple ? addSimple : open}
                className="relative grid size-10 flex-none place-items-center rounded-full bg-accent text-accent-ink shadow-float transition-transform active:scale-90"
              >
                <Plus className="size-5" strokeWidth={2.6} aria-hidden />
                {inCart > 0 ? (
                  <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-extrabold leading-5 text-bg">
                    {inCart}
                  </span>
                ) : null}
              </button>
            )}
          </div>
        )}
      </div>

      <button type="button" onClick={open} className="mt-2.5 block w-full px-0.5 text-left">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-5">{item.name}</h3>
        {item.description ? (
          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[17px] text-mute">{item.description}</p>
        ) : null}
      </button>

      <div className="mt-auto px-0.5 pt-2.5 leading-tight">
        <span className="whitespace-nowrap">
          {isFrom ? <span className="mr-1 text-[11px] font-semibold text-mute">dan</span> : null}
          <Price value={price} className="text-[15px]" />
        </span>
      </div>
    </article>
  );
});
