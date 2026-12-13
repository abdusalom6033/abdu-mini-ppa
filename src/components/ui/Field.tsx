import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Matn kiritish maydoni uchun umumiy ko'rinish */
export const inputClass = (invalid?: boolean) =>
  cn(
    "h-[52px] w-full rounded-2xl border-2 bg-fill px-4 text-[16px] font-semibold outline-none transition-colors",
    "placeholder:font-medium placeholder:text-mute/70 focus:bg-surface",
    invalid ? "border-bad" : "border-transparent focus:border-accent",
  );

interface FieldProps {
  /** Sahifada shu maydonga o'tish uchun: <div id="field-{id}"> */
  id: string;
  label: string;
  error?: string;
  /** Xato ko'rsatilganda maydon silkinadi; qiymat o'zgarsa yana silkinadi */
  shakeKey?: number;
  children: ReactNode;
}

export function Field({ id, label, error, shakeKey = 0, children }: FieldProps) {
  return (
    <div key={error ? `e${shakeKey}` : "ok"} id={`field-${id}`} className={cn("scroll-mt-24", error && "shake")}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-bold text-mute">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold leading-[18px] text-bad">
          <CircleAlert className="mt-px size-4 flex-none" aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface SectionProps {
  id?: string;
  title: string;
  /** Sarlavhaning o'ng tomonidagi kichik yozuv */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Buyurtma ekranidagi oq kartochka */
export function Section({ id, title, aside, children, className }: SectionProps) {
  return (
    <section id={id} className={cn("scroll-mt-24 rounded-3xl bg-surface p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-extrabold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
