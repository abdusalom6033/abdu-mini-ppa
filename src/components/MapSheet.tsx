"use client";

import dynamic from "next/dynamic";
import { Loader2, LocateFixed, TriangleAlert, Truck } from "lucide-react";
import { useRef, useState } from "react";
import { cafe } from "@/data/config";
import { useCartPricing } from "@/hooks/useCartPricing";
import { computeTotals, freeDeliveryKm, maxDeliveryKm, quoteDelivery } from "@/lib/geo";
import { formatSom } from "@/lib/money";
import { getDeviceLocation, haptic } from "@/lib/tg";
import type { LatLng } from "@/lib/types";
import { useCheckout } from "@/store/checkout";
import { toast } from "@/store/toast";
import type { MapApi } from "./MapPicker";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";

// Xarita kutubxonasi og'ir: faqat oyna ochilganda yuklanadi
const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
  loading: () => <div className="skeleton absolute inset-0" />,
});

const DELIVERY_RADIUS_KM = maxDeliveryKm(cafe) / cafe.delivery.roadFactor;
const FREE_KM = freeDeliveryKm(cafe);

/** Yetkazish joyini xaritadan belgilash */
export function MapSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const saved = useCheckout((s) => s.location);
  const { subtotal } = useCartPricing();

  const [start] = useState<LatLng>(() => saved ?? cafe.location);
  const [center, setCenter] = useState<LatLng>(start);
  const [moving, setMoving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [locating, setLocating] = useState(false);
  const api = useRef<MapApi | null>(null);

  const quote = quoteDelivery(cafe, center);
  const totals = computeTotals(cafe, subtotal, "delivery", quote);

  const locate = async () => {
    haptic.tap();
    setLocating(true);
    const p = await getDeviceLocation();
    setLocating(false);
    if (!p) {
      haptic.warning();
      toast.error("Joylashuvni aniqlab bo'lmadi. Xaritani surib, joyni o'zingiz belgilang.");
      return;
    }
    api.current?.flyTo(p, 17);
  };

  const confirm = () => {
    if (!quote.deliverable) return;
    haptic.success();
    useCheckout.getState().patch({ location: { lat: center.lat, lng: center.lng } });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Yetkazish joyini belgilang"
      title="Yetkazish joyi"
      tall
      flush
      footer={
        <div>
          {quote.deliverable ? (
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-fill p-3">
              <span className="grid size-10 flex-none place-items-center rounded-full bg-accent-soft text-accent">
                <Truck className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold leading-5">
                  {quote.distanceKm} km ·{" "}
                  {totals.freeDelivery || totals.deliveryFee === 0 ? "yetkazish bepul 🎉" : `yetkazish ${formatSom(totals.deliveryFee)}`}
                </p>
                <p className="text-[12.5px] leading-[17px] text-mute">
                  Kafedan taxminiy yo&apos;l masofasi{FREE_KM > 0 ? ` · ${FREE_KM} km gacha bepul` : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-3 flex items-start gap-3 rounded-2xl bg-bad-soft p-3 text-bad" role="alert">
              <TriangleAlert className="mt-0.5 size-5 flex-none" aria-hidden />
              <p className="text-[13.5px] font-semibold leading-5">
                Bu joyga yetkazib bera olmaymiz ({quote.distanceKm} km). Eng uzoq masofa: {quote.maxKm} km. Boshqa joyni belgilang yoki
                olib ketishni tanlang.
              </p>
            </div>
          )}
          <Button full disabled={!quote.deliverable} onClick={confirm}>
            Shu joyni tanlash
          </Button>
        </div>
      }
    >
      <div className="relative isolate min-h-0 flex-1 overflow-hidden bg-fill">
        <MapPicker
          initial={start}
          cafe={cafe.location}
          cafeEmoji={cafe.emoji}
          radiusKm={DELIVERY_RADIUS_KM}
          freeRadiusKm={FREE_KM / cafe.delivery.roadFactor}
          zoom={saved ? 17 : 14}
          onCenter={setCenter}
          onMoving={(m) => {
            setMoving(m);
            if (m) setTouched(true);
          }}
          onReady={(a) => {
            api.current = a;
          }}
        />

        {/* Markazdagi pin: uchi aynan xaritaning markazini ko'rsatadi */}
        <div data-moving={moving} className="pointer-events-none absolute left-1/2 top-1/2 z-10">
          <span className="map-pin-shadow absolute left-0 top-0 block h-2 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/35 blur-[2px]" />
          <svg className="map-pin absolute left-0 top-0 -translate-x-1/2 -translate-y-full" width="44" height="56" viewBox="0 0 44 56" aria-hidden>
            <path d="M22 54C22 54 4 33.5 4 21a18 18 0 0 1 36 0c0 12.5-18 33-18 33Z" fill="var(--c-accent)" />
            <circle cx="22" cy="21" r="7" fill="var(--c-accent-ink)" />
          </svg>
        </div>

        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="absolute left-3 top-3 z-10 flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-bold shadow-card transition-transform active:scale-95"
        >
          {locating ? <Loader2 className="size-[18px] animate-spin text-accent" aria-hidden /> : <LocateFixed className="size-[18px] text-accent" aria-hidden />}
          Mening joylashuvim
        </button>

        {!touched ? (
          <p className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto w-fit max-w-[88%] rounded-full bg-ink/85 px-4 py-2 text-center text-[13px] font-semibold text-bg backdrop-blur">
            Xaritani suring: pin yetkazish joyini ko&apos;rsatadi
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
