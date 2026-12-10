import { PROJECT_CATEGORIES, type ContentItem, type ProjectCategory, type ProjectContext } from "./portfolio.ts";

export const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  dashboards: "Dashboards",
  "web-apps": "Web Apps",
  "e-learning": "E-Learning",
  websites: "Websites",
};

export const CONTEXT_LABELS: Record<ProjectContext, string> = {
  office: "Office",
  freelance: "Freelance",
  personal: "Personal",
};

export const ALL_LABEL = "All";

export type CategoryFilter = ProjectCategory | "all";

export function filterProjects(projects: ContentItem[], filter: CategoryFilter): ContentItem[] {
  return filter === "all" ? projects : projects.filter((p) => p.category === filter);
}

export function countByCategory(projects: ContentItem[]): Record<CategoryFilter, number> {
  const counts = { all: projects.length } as Record<CategoryFilter, number>;
  for (const c of PROJECT_CATEGORIES) counts[c] = 0;
  for (const p of projects) if (p.category) counts[p.category]++;
  return counts;
}

export function initials(title: string): string {
  const words = title.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Width / height of the monitor screen box in `lib/room.ts`. */
export const SCREEN_ASPECT = 1.16 / 0.62;
/** Share of the limiting viewport axis the monitor fills while reading a project. */
export const MONITOR_FILL = 0.86;

export interface Size {
  width: number;
  height: number;
}

/** Share of the viewport width the monitor takes while browsing the project list. */
export const LIST_FILL = 0.48;
/** The list never renders narrower than this (px), so it stays usable in small windows. */
const MIN_LIST_WIDTH = 640;
/** Rendered size (px) of the list's base text, whatever the camera distance. */
const LIST_TEXT = 13;

/** Width the list pose's fill is a share of: wider than 16:9 adds room around the monitor, not size. */
const listBase = (vw: number, vh: number) => Math.min(vw, (vh * 16) / 9);

/** The whole number nearest `n` that centres on whole pixels in `span`. */
export const snap = (n: number, span: number) => span - 2 * Math.round((span - n) / 2);

/**
 * Layout size (px) of the monitor's HTML: its on-screen size in the detail pose, so text there is 1:1. Snapped to
 * whole pixels, or that text blurs; leaves the HUD's edges clear.
 */
export function screenSize(vw: number, vh: number): Size {
  const fill = Math.min(MONITOR_FILL, 1 - 160 / vw, 1 - 144 / vh);
  const width = snap(fill * Math.min(vw, vh * SCREEN_ASPECT), vw);
  return { width, height: snap(width / SCREEN_ASPECT, vh) };
}

/** How much of the view the monitor fills in each pose. */
export function monitorFills(vw: number, vh: number): { list: number; detail: number } {
  const detail = screenSize(vw, vh).width / Math.min(vw, vh * SCREEN_ASPECT);
  return { list: Math.min(detail, Math.max(LIST_FILL, MIN_LIST_WIDTH / listBase(vw, vh))), detail };
}

/** Font size (layout px) that comes out as LIST_TEXT once the list pose has scaled it down. */
export function listFontPx(vw: number, vh: number): number {
  return (LIST_TEXT * screenSize(vw, vh).width) / (monitorFills(vw, vh).list * listBase(vw, vh));
}

/** CSS transform (origin top left) shrinking a layer that fills `screen` onto `cover`; both measured on screen. */
export function growFrom(cover: Rect, screen: Rect): string {
  const x = ((cover.left - screen.left) / screen.width) * 100;
  const y = ((cover.top - screen.top) / screen.height) * 100;
  return `translate(${x}%, ${y}%) scale(${cover.width / screen.width}, ${cover.height / screen.height})`;
}

/** Where a project's page grows from and shrinks to: its cover in the list's visible area `view`, else a plain fade. */
export function growStart(cover: Rect | null, view: Rect, screen: Rect): { transform: string } | { opacity: number } {
  const visible = cover && cover.top < view.top + view.height && cover.top + cover.height > view.top;
  return visible ? { transform: growFrom(cover, screen) } : { opacity: 0 };
}
