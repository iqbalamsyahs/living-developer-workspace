import { snap, type Size } from "./desktop.ts";
import { categoryLabel, type SiteConfig, type StackCategory, type StackItem } from "./portfolio.ts";

export type PcPart = "cpu" | "gpu" | "npu" | "ram" | "ssd" | "fan";

/** The skills each component stands for, in reading order. */
export const PC_SLOTS: { part: PcPart; category: StackCategory }[] = [
  { part: "cpu", category: "language" },
  { part: "gpu", category: "framework" },
  { part: "npu", category: "ai" },
  { part: "ram", category: "tool" },
  { part: "ssd", category: "database" },
  { part: "fan", category: "cloud" },
];

/** The component whose skills show when the PC opens: the frameworks, or the first that has any. */
export function firstPart(rows: StackRow[]): PcPart | null {
  return (rows.find((r) => r.part === "gpu") ?? rows[0])?.part ?? null;
}

/** Width / height of the casing's opening (PC_OPENING in lib/room.ts). */
export const PC_ASPECT = 0.81 / 0.78;

/** Size (px) of the open casing on screen, and the share of the limiting viewport axis it fills. Leaves the HUD's edges clear. */
export function pcSize(vw: number, vh: number): Size & { fill: number } {
  const base = Math.min(vh, vw / PC_ASPECT);
  const height = snap(Math.min(0.86, 1 - 160 / vw, 1 - 144 / vh) * base, vh);
  return { width: snap(height * PC_ASPECT, vw), height, fill: height / base };
}

export interface StackRow {
  part: PcPart;
  label: string;
  items: string[];
}

/** The skills by component, top to bottom; empty groups are left out and unknown categories read as tools. */
export function stackRows(stack: StackItem[] | null | undefined, labels: SiteConfig["categoryLabels"]): StackRow[] {
  const known = new Set<string>(PC_SLOTS.map((s) => s.category));
  return PC_SLOTS.map(({ part, category }) => ({
    part,
    label: categoryLabel(labels, category),
    items: (stack ?? [])
      .filter((i) => (known.has(i.category) ? i.category : "tool") === category)
      .map((i) => (i.name ?? "").trim())
      .filter(Boolean),
  })).filter((row) => row.items.length > 0);
}
