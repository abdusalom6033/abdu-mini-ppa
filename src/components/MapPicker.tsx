"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { LatLng } from "@/lib/types";

export interface MapApi {
  flyTo: (p: LatLng, zoom?: number) => void;
}

interface MapPickerProps {
  initial: LatLng;
  cafe: LatLng;
  cafeEmoji: string;
  /** Yetkazish hududining to'g'ri chiziqdagi radiusi (km) */
  radiusKm: number;
  /** Bepul yetkazish hududining to'g'ri chiziqdagi radiusi (km); 0 = ko'rsatilmaydi */
  freeRadiusKm: number;
  zoom: number;
  onCenter: (p: LatLng) => void;
  onMoving: (moving: boolean) => void;
  onReady: (api: MapApi) => void;
}

/** Xarita: markazdagi pin joyni ko'rsatadi, foydalanuvchi xaritani suradi. (Leaflet + OpenStreetMap) */
export default function MapPicker({
  initial,
  cafe,
  cafeEmoji,
  radiusKm,
  freeRadiusKm,
  zoom,
  onCenter,
  onMoving,
  onReady,
}: MapPickerProps) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onCenter, onMoving, onReady });

  useEffect(() => {
    callbacks.current = { onCenter, onMoving, onReady };
  });

  useEffect(() => {
    const node = host.current;
    if (!node) return;

    const map = L.map(node, { zoomControl: false, attributionControl: true, preferCanvas: true }).setView(
      [initial.lat, initial.lng],
      zoom,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    const accent = getComputedStyle(document.documentElement).getPropertyValue("--c-accent").trim() || "#d4400f";
    L.circle([cafe.lat, cafe.lng], {
      radius: radiusKm * 1000,
      color: accent,
      weight: 2,
      dashArray: "6 8",
      fillColor: accent,
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(map);
    if (freeRadiusKm > 0) {
      const ok = getComputedStyle(document.documentElement).getPropertyValue("--c-ok").trim() || "#1f7a46";
      L.circle([cafe.lat, cafe.lng], {
        radius: freeRadiusKm * 1000,
        color: ok,
        weight: 1.5,
        fillColor: ok,
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(map);
    }
    L.marker([cafe.lat, cafe.lng], {
      icon: L.divIcon({
        className: "",
        html: `<div class="cafe-pin">${cafeEmoji}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      }),
      interactive: false,
      keyboard: false,
    }).addTo(map);

    let frame = 0;
    const emit = () => {
      frame = 0;
      const c = map.getCenter();
      callbacks.current.onCenter({ lat: c.lat, lng: c.lng });
    };
    map.on("movestart", () => callbacks.current.onMoving(true));
    map.on("move", () => {
      if (!frame) frame = requestAnimationFrame(emit);
    });
    map.on("moveend", () => {
      callbacks.current.onMoving(false);
      emit();
    });

    callbacks.current.onReady({
      flyTo: (p, z = 17) => map.flyTo([p.lat, p.lng], Math.max(z, map.getZoom()), { duration: 0.8 }),
    });
    callbacks.current.onCenter(initial);

    // Oyna ochilish animatsiyasi tugagach va o'lcham o'zgarganda xarita o'lchamini yangilaymiz
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(node);
    const settle = window.setTimeout(() => map.invalidateSize(), 420);

    return () => {
      window.clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      map.remove();
    };
    // Xarita bir marta yaratiladi: boshlang'ich qiymatlar o'zgarsa ham qayta yaratilmaydi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={host} className="absolute inset-0" />;
}
