// Klaviatura bilan ishlash:
// 1) matn maydoni fokusda bo'lsa (klaviatura ochiq) pastdagi tugmalar yashirinadi;
// 2) klaviaturadagi "Keyingi" / "Tayyor" tugmasi ishlaydi (keyingi maydonga o'tadi yoki klaviaturani yopadi).
import { useSyncExternalStore } from "react";

let open = false;
let installed = false;
let focusedAt = 0;
/** Klaviaturasiz holatdagi ekran balandligi */
let baseline = 0;
const listeners = new Set<() => void>();

const isTextField = (el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range"].includes(el.type));

function set(next: boolean) {
  if (next === open) return;
  open = next;
  listeners.forEach((l) => l());
}

const fullHeight = () => Math.max(window.innerHeight, window.visualViewport?.height ?? 0);
const currentHeight = () => Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);

const FIELDS = "input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=button]):not([type=submit]):not([type=range]), textarea";

/** Shu ekrandagi keyingi matn maydoni */
function nextField(from: HTMLElement): HTMLElement | null {
  const scope: ParentNode = from.closest(".view") ?? document;
  const all = Array.from(scope.querySelectorAll<HTMLElement>(FIELDS)).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
  const i = all.indexOf(from);
  return i >= 0 ? (all[i + 1] ?? null) : null;
}

function install() {
  if (installed) return;
  installed = true;
  baseline = fullHeight();

  document.addEventListener("focusin", (e) => {
    if (!isTextField(e.target)) return;
    focusedAt = Date.now();
    set(true);
    const el = e.target;
    // Klaviatura ochilib bo'lgach, maydon ko'rinib turishi uchun
    setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => set(isTextField(document.activeElement)), 60);
  });

  // Android'da klaviatura "orqaga" bilan yopilsa maydon fokusda qoladi: ekran balandligi tiklanganini ko'rib tugmalarni qaytaramiz.
  const onViewport = () => {
    if (!isTextField(document.activeElement)) {
      baseline = fullHeight();
      return;
    }
    if (open && Date.now() - focusedAt > 600 && baseline - currentHeight() < 100) set(false);
  };
  window.addEventListener("resize", onViewport);
  window.visualViewport?.addEventListener("resize", onViewport);

  // Fokusdagi maydon yana bosilsa (klaviatura qayta ochiladi)
  document.addEventListener("click", (e) => {
    if (isTextField(e.target) && document.activeElement === e.target && !open) {
      focusedAt = Date.now();
      set(true);
    }
  });

  // "Keyingi" tugmasi: keyingi maydonga o'tadi; "Tayyor" (yoki oxirgi maydon): klaviaturani yopadi
  document.addEventListener("keydown", (e) => {
    const el = e.target;
    if (e.key !== "Enter" || e.isComposing || e.shiftKey || !(el instanceof HTMLInputElement) || !isTextField(el)) return;
    e.preventDefault();
    const next = el.getAttribute("enterkeyhint") === "next" ? nextField(el) : null;
    if (next) next.focus();
    else el.blur();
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
