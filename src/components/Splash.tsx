import { cafe } from "@/data/config";

/** Ilova yuklanguncha ko'rinadigan ekran */
export function Splash() {
  return (
    <div className="app-root grid place-items-center">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="grid size-24 place-items-center rounded-[32px] bg-accent-soft text-[48px] shadow-card">{cafe.emoji}</div>
        <div>
          <p className="text-[22px] font-extrabold tracking-tight text-ink">{cafe.name}</p>
          <p className="mt-1 text-[14px] text-mute">{cafe.tagline}</p>
        </div>
        <div className="mt-2 h-1 w-28 overflow-hidden rounded-full bg-fill">
          <div className="skeleton h-full w-full" />
        </div>
      </div>
    </div>
  );
}
