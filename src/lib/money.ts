/** 1234567 -> "1 234 567" (ajralmas probel bilan, qator bo'linib ketmasligi uchun). */
export function groupDigits(n: number, sep = " "): string {
  const rounded = Math.round(Math.abs(n));
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return n < 0 && rounded !== 0 ? `-${grouped}` : grouped;
}

/** 45000 -> "45 000 so'm" */
export function formatSom(n: number, sep?: string): string {
  return `${groupDigits(n, sep)} so'm`;
}
