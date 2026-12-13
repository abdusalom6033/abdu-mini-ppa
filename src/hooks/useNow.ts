// Hozirgi vaqt (server vaqtiga to'g'rilangan). Har 15 soniyada yangilanadi.
import { useSyncExternalStore } from "react";
import { useServer } from "@/store/server";

let tick = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    tick = Date.now();
    timer = setInterval(() => {
      tick = Date.now();
      listeners.forEach((l) => l());
    }, 15_000);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const getSnapshot = () => tick || (tick = Date.now());
const getServerSnapshot = () => 0;

export function useNow(): number {
  const t = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const skew = useServer((s) => s.skew);
  return t + skew;
}

/** Hodisa ichida (tugma bosilganda) aniq hozirgi vaqt kerak bo'lsa */
export function nowMs(): number {
  return Date.now() + useServer.getState().skew;
}
