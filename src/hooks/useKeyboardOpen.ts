// Matn kiritish maydoni fokusda bo'lsa (klaviatura ochiq): pastdagi tugmalar yashirinadi.
import { useSyncExternalStore } from "react";

let open = false;
let installed = false;
const listeners = new Set<() => void>();

const isTextField = (el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range"].includes(el.type));

function set(next: boolean) {
  if (next === open) return;
  open = next;
  listeners.forEach((l) => l());
}

function install() {
  if (installed) return;
  installed = true;
  document.addEventListener("focusin", (e) => {
    if (!isTextField(e.target)) return;
    set(true);
    const el = e.target;
    // Klaviatura ochilib bo'lgach, maydon ko'rinib turishi uchun
    setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => set(isTextField(document.activeElement)), 60);
  });
}

function subscribe(listener: () => void): () => void {
  install();
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, () => false);
}
