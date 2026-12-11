import type { Experience } from "./portfolio";

/** Width / height of the badge's card (BADGE_FACE in lib/room.ts). */
export const BADGE_ASPECT = 0.22 / 0.34;

/** Strip colours, newest job first; ink on them is `primary-ink`. */
export const BADGE_STRIPS = ["#ffb86b", "#b39ddb", "#9be7c4", "#c9665e"];

const SPACING = 0.3;
const RAIL_REACH = 0.6;

/** Jobs still held first, then by latest start. */
export function sortJobs(jobs?: Experience[] | null): Experience[] {
  const key = (j: Experience) => `${j.endDate ? 0 : 1}${j.startDate ?? ""}`;
  return (jobs ?? []).slice().sort((a, b) => key(b).localeCompare(key(a)));
}

/** "2021 – Present", "2018 – 2019", "2018", or "" without dates. */
export function jobYears({ startDate, endDate }: Experience): string {
  const start = startDate?.slice(0, 4);
  const end = endDate?.slice(0, 4) ?? (start ? "Present" : undefined);
  return [...new Set([start, end].filter(Boolean))].join(" – ");
}

/** Where badge `i` of `n` hangs along the rail (m from its middle). */
export function badgeOffset(i: number, n: number): number {
  const step = n > 1 ? Math.min(SPACING, RAIL_REACH / (n - 1)) : 0;
  return (i - (n - 1) / 2) * step;
}
