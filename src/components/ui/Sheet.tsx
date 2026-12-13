"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface SheetProps {
  /** false bo'lsa, yopilish animatsiyasi ketadi */
  open: boolean;
  onClose: () => void;
  label: string;
  /** Doim 92% balandlikda (xarita kabi) */
  tall?: boolean;
  /** Ichi o'zi scroll qilmaydi (xarita kabi to'liq joyni egallaydi) */
  flush?: boolean;
  /** Sarlavha qatori (chiroyli yopish tugmasi bilan) */
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** Pastdan chiqadigan oyna. Tutqichdan pastga tortib yopish mumkin. */
export function Sheet({ open, onClose, label, tall, flush, title, children, footer }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; t0: number; dy: number } | null>(null);

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  function onDown(e: React.PointerEvent) {
    drag.current = { y0: e.clientY, t0: e.timeStamp, dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (panel.current) panel.current.style.transition = "none";
  }

  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !panel.current) return;
    d.dy = Math.max(0, e.clientY - d.y0);
    panel.current.style.transform = `translateY(${d.dy}px)`;
  }

  function onUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    const el = panel.current;
    if (!d || !el) return;
    const velocity = d.dy / Math.max(1, e.timeStamp - d.t0);
    if (d.dy > 110 || (d.dy > 40 && velocity > 0.55)) {
      el.style.setProperty("--drag", `${d.dy}px`);
      onClose();
    } else {
      el.style.transition = "transform 0.22s cubic-bezier(0.2, 0.9, 0.25, 1)";
      el.style.transform = "";
    }
  }

  return (
    <div className="sheet-root" data-open={open}>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-tall={tall || undefined} className="sheet-panel">
        <div className="sheet-grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span className="sheet-handle" />
        </div>
        {title ? (
          <div className="flex flex-none items-center justify-between gap-3 px-5 pb-2">
            <h2 className="text-[20px] font-extrabold tracking-tight">{title}</h2>
            <button
              type="button"
              aria-label="Yopish"
              onClick={onClose}
              className="grid size-9 place-items-center rounded-full bg-fill text-mute transition-transform active:scale-90"
            >
              <X className="size-[18px]" aria-hidden />
            </button>
          </div>
        ) : null}
        <div className="sheet-body" data-flush={flush || undefined}>
          {children}
        </div>
        {footer ? <div className="sheet-footer">{footer}</div> : null}
      </div>
    </div>
  );
}
