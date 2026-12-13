"use client";

import { useEffect } from "react";
import { cafe } from "@/data/config";
import { menuIndex } from "@/data/menu-index";
import { useKeyboardOpen } from "@/hooks/useKeyboardOpen";
import { cn } from "@/lib/cn";
import { resolveLine } from "@/lib/pricing";
import { haptic, initTelegram, telegramUser, webApp } from "@/lib/tg";
import { useCart } from "@/store/cart";
import { useCheckout } from "@/store/checkout";
import { useServer } from "@/store/server";
import { useTheme } from "@/store/theme";
import { toast } from "@/store/toast";
import { activeView, canGoBack, goBack, useUi, type Sheet as SheetState, type View } from "@/store/ui";
import { CartView } from "./CartView";
import { CheckoutView } from "./CheckoutView";
import { InfoSheet } from "./InfoSheet";
import { MapSheet } from "./MapSheet";
import { MenuView } from "./MenuView";
import { OrdersView } from "./OrdersView";
import { ProductSheet } from "./ProductSheet";
import { SlotSheet } from "./SlotSheet";
import { SuccessView } from "./SuccessView";
import { ToastHost } from "./ui/ToastHost";

function ViewBody({ id }: { id: View }) {
  switch (id) {
    case "menu":
      return <MenuView />;
    case "cart":
      return <CartView />;
    case "checkout":
      return <CheckoutView />;
    case "success":
      return <SuccessView />;
    case "orders":
      return <OrdersView />;
  }
}

function SheetHost({ sheet, closing }: { sheet: SheetState; closing: boolean }) {
  const close = useUi((s) => s.closeSheet);
  const open = !closing;
  switch (sheet.type) {
    case "product":
      return <ProductSheet key={sheet.itemId} itemId={sheet.itemId} open={open} onClose={close} />;
    case "info":
      return <InfoSheet open={open} onClose={close} />;
    case "map":
      return <MapSheet open={open} onClose={close} />;
    case "slots":
      return <SlotSheet open={open} onClose={close} />;
  }
}

export default function App() {
  const stack = useUi((s) => s.stack);
  const sheet = useUi((s) => s.sheet);
  const sheetClosing = useUi((s) => s.sheetClosing);
  const backVisible = useUi((s) => canGoBack(s));
  const keyboardOpen = useKeyboardOpen();

  // Ilova ochilganda: Telegram, rejim, server sozlamalari, savatni tozalash
  useEffect(() => {
    initTelegram();
    useTheme.getState().refresh();
    void useServer.getState().load();

    const removed = useCart.getState().prune((l) => resolveLine(menuIndex, l, cafe.limits.maxQtyPerLine).ok);
    if (removed > 0) toast.info("Menyuda yo'q bo'lib qolgan taomlar savatdan olib tashlandi.");

    const tg = telegramUser();
    const form = useCheckout.getState();
    if (tg && !form.name) form.patch({ name: tg.name });

    const app = webApp();
    const refreshTheme = () => useTheme.getState().refresh();
    app?.onEvent("themeChanged", refreshTheme);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener("change", refreshTheme);

    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - last > 60_000) {
        last = Date.now();
        void useServer.getState().load();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      app?.offEvent("themeChanged", refreshTheme);
      media?.removeEventListener("change", refreshTheme);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Telegram'ning "Orqaga" tugmasi va klaviaturadagi Esc
  useEffect(() => {
    const app = webApp();
    const onBack = () => {
      haptic.tap();
      goBack();
    };
    app?.BackButton.onClick(onBack);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && canGoBack(useUi.getState())) goBack();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      app?.BackButton.offClick(onBack);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    const app = webApp();
    if (!app) return;
    try {
      if (backVisible) app.BackButton.show();
      else app.BackButton.hide();
    } catch {
      // eski Telegram versiyalarida "Orqaga" tugmasi yo'q
    }
  }, [backVisible]);

  const current = activeView(stack);
  const sheetOpen = sheet !== null && !sheetClosing;

  return (
    <div className={cn("app-root", keyboardOpen && "kb-open")} data-view={current}>
      <div className="absolute inset-0" inert={sheetOpen}>
        {stack.map((entry, i) => {
          const covered = stack.slice(i + 1).some((e) => !e.leaving);
          return (
            <section
              key={entry.id}
              className="view"
              data-enter={i > 0 || undefined}
              data-leaving={entry.leaving || undefined}
              data-covered={covered || undefined}
              inert={covered || entry.leaving}
            >
              <ViewBody id={entry.id} />
            </section>
          );
        })}
      </div>
      {sheet ? <SheetHost sheet={sheet} closing={sheetClosing} /> : null}
      <ToastHost />
    </div>
  );
}
