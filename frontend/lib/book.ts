import type { FaqItem } from "./portfolio";

/** Width / height of the open book's two pages (BOOK_PAGE in lib/room.ts). */
export const BOOK_ASPECT = 0.68 / 0.46;

/** Smooth 0..1 as `p` goes from `a` to `b`. */
function ramp(p: number, a: number, b: number): number {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** How far the book is out of the shelf, on its way to the hand, and open, at progress `p` between shelf (0) and hand (1). */
export function bookPath(p: number): { pull: number; fly: number; open: number } {
  return { pull: ramp(p, 0, 0.3), fly: ramp(p, 0.25, 1), open: ramp(p, 0.45, 1) };
}

/** The questions on the left and the right page; entries missing a question or an answer are left out. */
export function splitFaq(faq?: FaqItem[] | null): [FaqItem[], FaqItem[]] {
  const full = (faq ?? []).filter((f) => f?.question?.trim() && f.answer?.trim());
  const half = Math.ceil(full.length / 2);
  return [full.slice(0, half), full.slice(half)];
}
