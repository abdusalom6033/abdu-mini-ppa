"use client";

import { Eye, History, Info, MapPin, Moon, Search, SearchX, ShoppingBag, Truck, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { cafe } from "@/data/config";
import { menu } from "@/data/menu";
import { menuIndex } from "@/data/menu-index";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import { getOpenStatus } from "@/lib/hours";
import { formatSom } from "@/lib/money";
import { describeStatus } from "@/lib/open-label";
import { haptic, isTelegram, openExternal } from "@/lib/tg";
import type { MenuItem } from "@/lib/types";
import { useFavorites } from "@/store/favorites";
import { useUi } from "@/store/ui";
import { CartBar } from "./CartBar";
import { ProductCard } from "./ProductCard";
import { IconButton } from "./ui/IconButton";

interface Section {
  id: string;
  title: string;
  emoji: string;
  items: MenuItem[];
  /** rail = yon tomonga suriladigan qator, grid = 2 ustunli ro'yxat */
  layout: "rail" | "grid";
}

/** Qidiruv uchun: katta-kichik harf va apostrof turlari farqsiz */
const normalize = (s: string) => s.toLocaleLowerCase("uz").replace(/[ʻʼ'’‘`´]/g, "");

const CHIPS_H = 64;

export function MenuView() {
  const now = useNow();
  const status = useMemo(() => describeStatus(getOpenStatus(cafe, now), cafe), [now]);
  const favIds = useFavorites((s) => s.ids);
  const push = useUi((s) => s.push);
  const openSheet = useUi((s) => s.openSheet);

  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [stuck, setStuck] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const sectionEls = useRef(new Map<string, HTMLElement>());
  const programmatic = useRef(false);
  const raf = useRef(0);

  const sections = useMemo<Section[]>(() => {
    const list: Section[] = [];
    const favs = favIds.flatMap((id) => menuIndex.items.get(id) ?? []);
    if (favs.length) list.push({ id: "fav", title: "Sevimlilar", emoji: "❤️", items: favs, layout: "rail" });
    const hot = menu.items.filter((i) => i.featured && !i.soldOut);
    if (hot.length) list.push({ id: "hot", title: "Mashhur", emoji: "🔥", items: hot, layout: "rail" });
    for (const c of menu.categories) {
      const items = menu.items.filter((i) => i.categoryId === c.id);
      if (items.length) list.push({ id: c.id, title: c.name, emoji: c.emoji, items, layout: "grid" });
    }
    return list;
  }, [favIds]);

  const activeId = active && sections.some((s) => s.id === active) ? active : (sections[0]?.id ?? "");

  const found = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    return menu.items.filter((i) => {
      const hay = normalize(`${i.name} ${i.description ?? ""}`);
      return words.every((w) => hay.includes(w));
    });
  }, [query]);

  const centerChip = useCallback((id: string) => {
    const bar = chipsRef.current;
    const chip = bar?.querySelector<HTMLElement>(`[data-chip="${id}"]`);
    if (!bar || !chip) return;
    bar.scrollTo({ left: chip.offsetLeft - (bar.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, []);

  const onScroll = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const root = scrollRef.current;
      if (!root) return;
      const headerH = headerRef.current?.offsetHeight ?? 0;
      setStuck(root.scrollTop > headerH - 2);
      if (programmatic.current) return;
      const line = root.getBoundingClientRect().top + CHIPS_H + 16;
      let current = sections[0]?.id ?? "";
      for (const s of sections) {
        const el = sectionEls.current.get(s.id);
        if (el && el.getBoundingClientRect().top <= line) current = s.id;
      }
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) current = sections.at(-1)?.id ?? current;
      setActive((prev) => {
        if (prev !== current) centerChip(current);
        return current;
      });
    });
  }, [sections, centerChip]);

  const jumpTo = (id: string) => {
    haptic.select();
    const el = sectionEls.current.get(id);
    if (!el) return;
    programmatic.current = true;
    setActive(id);
    centerChip(id);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      programmatic.current = false;
    }, 800);
  };

  const preview = !isTelegram();

  return (
    <>
      <div ref={scrollRef} onScroll={onScroll} className="view-scroll">
        <header ref={headerRef} className="px-4 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openSheet({ type: "info" })}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              aria-label="Kafe haqida"
            >
              <span className="grid size-12 flex-none place-items-center rounded-2xl bg-accent-soft text-[26px]" aria-hidden>
                {cafe.emoji}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[22px] font-extrabold leading-6 tracking-tight">{cafe.name}</span>
                <span className="block truncate text-[13px] text-mute">{cafe.tagline}</span>
              </span>
            </button>
            <IconButton label="Buyurtmalarim" onClick={() => push("orders")}>
              <History className="size-5" aria-hidden />
            </IconButton>
            <IconButton label="Kafe haqida" onClick={() => openSheet({ type: "info" })}>
              <Info className="size-5" aria-hidden />
            </IconButton>
          </div>

          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            <span
              className={cn(
                "inline-flex h-8 flex-none items-center gap-1.5 rounded-full px-3 text-[13px] font-bold",
                status.tone === "ok" && "bg-ok-soft text-ok",
                status.tone === "warn" && "bg-warn-soft text-warn",
                status.tone === "bad" && "bg-bad-soft text-bad",
              )}
            >
              <span className="size-2 rounded-full bg-current" aria-hidden />
              {status.text}
            </span>
            {cafe.delivery.enabled ? (
              <span className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-semibold text-mute shadow-card">
                <Truck className="size-4" aria-hidden />
                {cafe.delivery.etaMinutes[0]}–{cafe.delivery.etaMinutes[1]} daqiqa
              </span>
            ) : null}
            {cafe.delivery.enabled && cafe.delivery.minOrder > 0 ? (
              <span className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-semibold text-mute shadow-card">
                <ShoppingBag className="size-4" aria-hidden />
                Min. {formatSom(cafe.delivery.minOrder)}
              </span>
            ) : null}
          </div>

          {preview ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-warn-soft p-3 text-[13px] leading-[18px] text-warn">
              <Eye className="mt-0.5 size-[18px] flex-none" aria-hidden />
              <p className="flex-1">
                <b>Ko&apos;rish rejimi.</b> Buyurtma berish uchun ilovani Telegram ichidan, botimiz orqali oching.
                <button
                  type="button"
                  onClick={() => openExternal(`https://t.me/${cafe.botUsername}`)}
                  className="ml-1 font-extrabold underline underline-offset-2"
                >
                  Botni ochish
                </button>
              </p>
            </div>
          ) : null}

          {status.tone === "bad" ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-surface p-3.5 text-[13.5px] leading-5 shadow-card">
              <Moon className="mt-0.5 size-[18px] flex-none text-accent" aria-hidden />
              <p className="text-mute">
                Hozir buyurtma qabul qilmaymiz, lekin <b className="text-ink">keyingi ish vaqtiga oldindan buyurtma</b>{" "}
                berishingiz mumkin.
              </p>
            </div>
          ) : null}

          <label className="relative mt-3 block">
            <span className="sr-only">Menyudan qidirish</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-mute" aria-hidden />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Taom qidirish…"
              className="h-12 w-full rounded-2xl border-2 border-transparent bg-surface pl-12 pr-11 text-[16px] font-semibold shadow-card outline-none transition-colors placeholder:font-medium placeholder:text-mute/70 focus:border-accent [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="Qidiruvni tozalash"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-fill text-mute"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </label>
        </header>

        {found ? (
          <section className="px-4 pb-40 pt-5" aria-live="polite">
            <p className="mb-3 text-[14px] font-semibold text-mute">
              {found.length > 0 ? `Topildi: ${found.length} ta` : null}
            </p>
            {found.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <SearchX className="size-12 text-mute/60" aria-hidden />
                <p className="text-[17px] font-extrabold">Hech narsa topilmadi</p>
                <p className="text-[14px] text-mute">Boshqa so&apos;z bilan urinib ko&apos;ring yoki menyuni varaqlang.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {found.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <div
              className={cn(
                "sticky top-0 z-20 mt-3 bg-bg/90 backdrop-blur-md transition-shadow duration-200",
                stuck && "shadow-[0_10px_18px_-16px_rgb(0_0_0/0.55)]",
              )}
              style={{ height: CHIPS_H }}
            >
              <div ref={chipsRef} className="no-scrollbar flex h-full items-center gap-2 overflow-x-auto px-4">
                {sections.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-chip={s.id}
                    aria-current={s.id === activeId ? "true" : undefined}
                    onClick={() => jumpTo(s.id)}
                    className={cn(
                      "h-10 flex-none rounded-full px-4 text-[14px] font-bold transition-colors duration-200",
                      s.id === activeId ? "bg-ink text-bg" : "bg-surface text-ink shadow-card",
                    )}
                  >
                    <span aria-hidden>{s.emoji}</span> {s.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="pb-44">
              {sections.map((s) => (
                <section
                  key={s.id}
                  ref={(el) => {
                    if (el) sectionEls.current.set(s.id, el);
                    else sectionEls.current.delete(s.id);
                  }}
                  style={{ scrollMarginTop: CHIPS_H }}
                  className="px-4 pt-3"
                  aria-label={s.title}
                >
                  <h2 className="mb-3 flex items-baseline gap-2 text-[21px] font-extrabold tracking-tight">
                    <span aria-hidden>{s.emoji}</span>
                    {s.title}
                    <span className="text-[13px] font-semibold text-mute">{s.items.length}</span>
                  </h2>
                  {s.layout === "rail" ? (
                    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-3">
                      {s.items.map((item) => (
                        <ProductCard key={item.id} item={item} className="w-[172px] flex-none snap-start" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 pb-3">
                      {s.items.map((item) => (
                        <ProductCard key={item.id} item={item} />
                      ))}
                    </div>
                  )}
                </section>
              ))}

              <footer className="mt-4 px-6 text-center text-[12.5px] leading-5 text-mute">
                <p className="flex items-center justify-center gap-1.5">
                  <MapPin className="size-3.5" aria-hidden /> {cafe.address}
                </p>
                <p className="mt-1">{cafe.name} · menyudagi narxlar so&apos;mda</p>
              </footer>
            </div>
          </>
        )}
      </div>
      <CartBar />
    </>
  );
}
