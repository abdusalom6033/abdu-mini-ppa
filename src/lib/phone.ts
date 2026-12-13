/**
 * O'zbekiston telefon raqamlari.
 * normalizeUzPhone("90 123 45 67") -> "+998901234567"; noto'g'ri bo'lsa null.
 */
export function normalizeUzPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let national: string;
  if (digits.startsWith("998") && digits.length === 12) national = digits.slice(3);
  else if (digits.length === 9) national = digits;
  else return null;
  return /^[2-9]\d{8}$/.test(national) ? `+998${national}` : null;
}

/** Yozilayotgan raqamni "+998 90 123 45 67" ko'rinishida chiroyli qiladi (kiritish maydoni uchun). */
export function maskUzPhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("998")) digits = digits.slice(3);
  digits = digits.slice(0, 9);
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean);
  return parts.length ? `+998 ${parts.join(" ")}` : "";
}

/** "+998901234567" -> "+998 90 123 45 67" */
export function formatUzPhone(normalized: string): string {
  return maskUzPhone(normalized);
}
