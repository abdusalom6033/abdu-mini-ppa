import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { isTelegram } from "@/lib/tg";
import { IconButton } from "./ui/IconButton";

interface ViewHeaderProps {
  title: string;
  onBack: () => void;
  right?: ReactNode;
}

/** Ekran sarlavhasi. Telegram ichida "orqaga" tugmasi Telegram'ning o'zida, shuning uchun bu yerda ko'rsatilmaydi. */
export function ViewHeader({ title, onBack, right }: ViewHeaderProps) {
  return (
    <header className="flex flex-none items-center gap-3 px-4 pb-2 pt-4">
      {isTelegram() ? null : (
        <IconButton label="Orqaga" onClick={onBack}>
          <ChevronLeft className="size-6" aria-hidden />
        </IconButton>
      )}
      <h1 className="flex-1 truncate text-[26px] font-extrabold leading-8 tracking-tight">{title}</h1>
      {right}
    </header>
  );
}
