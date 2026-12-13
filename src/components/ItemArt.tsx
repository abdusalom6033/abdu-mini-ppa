"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { MenuItem } from "@/lib/types";

interface ItemArtProps {
  item: MenuItem;
  className?: string;
  /** Rasm bo'lmaganda ko'rinadigan belgi o'lchami (px) */
  emojiSize?: number;
  /** Tugagan taom: rangi o'chadi */
  muted?: boolean;
}

/** Taom rasmi. Rasm yo'q yoki yuklanmasa, rangli kartochka va belgi ko'rinadi. */
export function ItemArt({ item, className, emojiSize = 56, muted }: ItemArtProps) {
  const [failed, setFailed] = useState(false);
  const dim = muted ? "grayscale opacity-60" : "";

  if (item.image && !failed) {
    return (
      <div className={cn("relative overflow-hidden bg-fill", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={cn("absolute inset-0 size-full object-cover", dim)}
        />
      </div>
    );
  }
  return (
    <div aria-hidden className={cn("tone grid place-items-center overflow-hidden", `tone-${item.tone}`, dim, className)}>
      <span className="art-emoji" style={{ fontSize: emojiSize }}>
        {item.emoji}
      </span>
    </div>
  );
}
