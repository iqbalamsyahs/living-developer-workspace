import { snap, type Size } from "./desktop.ts";
import { categoryLabel, type SiteConfig, type StackCategory, type StackItem } from "./portfolio.ts";

export type PcPart = "cpu" | "gpu" | "npu" | "ram" | "ssd" | "fan";

interface PcSlot {
  part: PcPart;
  /** The skills it stands for. */
  category: StackCategory;
  /** Share of the casing's height. */
  share: number;
}

/** The components inside the casing, top to bottom. */
export const PC_SLOTS: PcSlot[] = [
  { part: "cpu", category: "language", share: 0.13 },
  { part: "gpu", category: "framework", share: 0.21 },
  { part: "npu", category: "ai", share: 0.24 },
  { part: "ram", category: "tool", share: 0.16 },
  { part: "ssd", category: "database", share: 0.13 },
  { part: "fan", category: "cloud", share: 0.13 },
];

/** Share of the casing's width that the components take, on its left. */
export const PC_PARTS_WIDTH = 0.3;

/** Opening the PC: when the first component and its row light up, and how long after that each next one does (ms). */
export const PC_LIGHT_MS = 600;
export const PC_LIGHT_STEP_MS = 100;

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
