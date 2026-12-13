"use client";

import { Check, Heart, Hourglass, X } from "lucide-react";
import { useState } from "react";
import { cafe } from "@/data/config";
import { menuIndex } from "@/data/menu-index";
import { BADGE_LABEL, CART_LIMIT_MSG } from "@/data/labels";
import { cn } from "@/lib/cn";
import { groupDigits } from "@/lib/money";
import { describeLead } from "@/lib/open-label";
import { haptic } from "@/lib/tg";
import type { MenuItem } from "@/lib/types";
import { useCart } from "@/store/cart";
import { useFavorites } from "@/store/favorites";
import { toast } from "@/store/toast";
import { ItemArt } from "./ItemArt";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";
import { Stepper } from "./ui/Stepper";

interface ProductSheetProps {
  itemId: string;
  open: boolean;
  onClose: () => void;
}

export function ProductSheet({ itemId, open, onClose }: ProductSheetProps) {
  const item = menuIndex.items.get(itemId);
  if (!item) return null;
  return <ProductSheetBody key={item.id} item={item} open={open} onClose={onClose} />;
}

function ChoiceRow({
  type,
  name,
  label,
  price,
  checked,
  onChange,
}: {
  type: "radio" | "checkbox";
  name: string;
  label: string;
  price: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-[54px] cursor-pointer items-center gap-3 px-4 py-2 transition-colors has-checked:bg-accent-soft">
      <input type={type} name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={cn(
          "grid size-[22px] flex-none place-items-center border-2 border-line bg-surface text-transparent transition-colors",
          "peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
          type === "radio" ? "rounded-full" : "rounded-md",
        )}
        aria-hidden
      >
        {type === "radio" ? <span className="size-2 rounded-full bg-current" /> : <Check className="size-3.5" strokeWidth={3.6} />}
      </span>
      <span className="flex-1 text-[15px] font-semibold leading-5">{label}</span>
      {price > 0 ? <span className="text-[14px] font-bold tabular-nums text-mute">+{groupDigits(price)}</span> : null}
    </label>
  );
}

function ProductSheetBody({ item, open, onClose }: { item: MenuItem; open: boolean; onClose: () => void }) {
  const [options, setOptions] = useState<Record<string, string>>(() =>
    Object.fromEntries((item.options ?? []).flatMap((g) => (g.choices[0] ? [[g.id, g.choices[0].id] as const] : []))),
  );
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const isFav = useFavorites((s) => s.ids.includes(item.id));

  const unit =
    item.price +
    (item.options ?? []).reduce((n, g) => n + (g.choices.find((c) => c.id === options[g.id])?.price ?? 0), 0) +
    (item.addons ?? []).reduce((n, a) => n + (addons.includes(a.id) ? a.price : 0), 0);
  const total = unit * qty;
  const lead = item.leadMinutes ?? 0;

  const add = () => {
    if (useCart.getState().add({ itemId: item.id, options, addons }, qty) === "limit") {
      haptic.warning();
      toast.error(CART_LIMIT_MSG);
      return;
    }
    haptic.success();
    onClose();
  };

  const toggleAddon = (id: string) => {
    haptic.select();
    setAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={item.name}
      footer={
        <div className="flex items-center gap-3">
          <Stepper value={qty} onChange={setQty} min={1} max={cafe.limits.maxQtyPerLine} label="Soni" />
          <Button className="min-w-0 flex-1" disabled={item.soldOut} onClick={add}>
            {item.soldOut ? (
              "Hozircha tugagan"
            ) : (
              <>
                <span>Qo&apos;shish</span>
                <span className="opacity-60" aria-hidden>
                  ·
                </span>
                <span className="tabular-nums">
                  {groupDigits(total)}
                  <span className="max-[399px]:hidden">&nbsp;so&apos;m</span>
                </span>
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="px-3">
        <div className="relative">
          <ItemArt item={item} className="aspect-[16/10] w-full rounded-[24px]" emojiSize={96} muted={item.soldOut} />
          <button
            type="button"
            aria-label={isFav ? "Sevimlilardan olib tashlash" : "Sevimlilarga qo'shish"}
            aria-pressed={isFav}
            onClick={() => {
              haptic.select();
              useFavorites.getState().toggle(item.id);
            }}
            className="absolute left-3 top-3 grid size-10 place-items-center rounded-full bg-surface/85 shadow-sm backdrop-blur transition-transform active:scale-90"
          >
            <Heart className={cn("size-5", isFav ? "fill-accent text-accent" : "text-mute")} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-surface/85 text-ink shadow-sm backdrop-blur transition-transform active:scale-90"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="px-5 pb-6 pt-4">
        <h2 className="text-[24px] font-extrabold leading-7 tracking-tight">{item.name}</h2>

        {item.badges?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.badges.map((b) => (
              <span key={b} className="rounded-full bg-fill px-2.5 py-1 text-[12px] font-bold text-mute">
                {BADGE_LABEL[b]}
              </span>
            ))}
          </div>
        ) : null}

        {item.description ? <p className="mt-3 text-[15px] leading-[22px] text-mute">{item.description}</p> : null}

        {lead > 0 ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-warn-soft p-3.5 text-[13.5px] leading-5 text-warn">
            <Hourglass className="mt-0.5 size-[18px] flex-none" aria-hidden />
            <p>
              Bu taom <b>oldindan buyurtma</b> qilinadi: kamida <b>{describeLead(lead)}</b> oldin. Keyingi qadamda vaqtni
              tanlaysiz.
            </p>
          </div>
        ) : null}

        {(item.options ?? []).map((group) => (
          <fieldset key={group.id} className="mt-6">
            <legend className="mb-2.5 flex w-full items-center justify-between text-[17px] font-extrabold">
              {group.name}
              <span className="rounded-full bg-fill px-2.5 py-1 text-[11px] font-bold text-mute">Tanlang</span>
            </legend>
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-fill">
              {group.choices.map((c) => (
                <ChoiceRow
                  key={c.id}
                  type="radio"
                  name={`${item.id}-${group.id}`}
                  label={c.name}
                  price={c.price}
                  checked={options[group.id] === c.id}
                  onChange={() => {
                    haptic.select();
                    setOptions((prev) => ({ ...prev, [group.id]: c.id }));
                  }}
                />
              ))}
            </div>
          </fieldset>
        ))}

        {item.addons?.length ? (
          <fieldset className="mt-6">
            <legend className="mb-2.5 flex w-full items-center justify-between text-[17px] font-extrabold">
              Qo&apos;shimchalar
              <span className="rounded-full bg-fill px-2.5 py-1 text-[11px] font-bold text-mute">Ixtiyoriy</span>
            </legend>
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-fill">
              {item.addons.map((a) => (
                <ChoiceRow
                  key={a.id}
                  type="checkbox"
                  name={`${item.id}-addons`}
                  label={a.name}
                  price={a.price}
                  checked={addons.includes(a.id)}
                  onChange={() => toggleAddon(a.id)}
                />
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
    </Sheet>
  );
}
