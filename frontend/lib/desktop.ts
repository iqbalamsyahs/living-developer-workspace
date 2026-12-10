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
/** Share of the limiting viewport axis the screen fills; the camera pose uses the same value. */
export const MONITOR_FILL = 0.86;
export const MIN_DESKTOP = { width: 880, height: 520 };
/** Room kept around a grown desktop so the HUD top bar and nav column stay uncovered. */
export const VIEWPORT_MARGIN = 80;

/**
 * Where the desktop overlay sits. The camera faces the screen head-on, so the screen is a centered
 * rect of SCREEN_ASPECT; below MIN_DESKTOP the overlay grows past the bezel (readability over illusion).
 */
export function screenRect(vw: number, vh: number): Rect {
  let width = vw * MONITOR_FILL;
  let height = width / SCREEN_ASPECT;
  if (height > vh * MONITOR_FILL) {
    height = vh * MONITOR_FILL;
    width = height * SCREEN_ASPECT;
  }
  if (width < MIN_DESKTOP.width) width = Math.min(MIN_DESKTOP.width, vw - 2 * VIEWPORT_MARGIN);
  if (height < MIN_DESKTOP.height) height = Math.min(MIN_DESKTOP.height, vh - 2 * VIEWPORT_MARGIN);
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

export interface DesktopWindow {
  id: string;
  /** Position inside the desktop area, px. */
  x: number;
  y: number;
  z: number;
  maximized: boolean;
}

export interface Size {
  width: number;
  height: number;
}

export interface WindowsState {
  windows: DesktopWindow[];
  nextZ: number;
  area: Size;
}

/** Share of the viewport width the monitor takes while browsing the project list. */
export const LIST_FILL = 0.48;
/** The list never renders narrower than this (px), so it stays usable in small windows. */
const MIN_LIST_WIDTH = 640;
/** Rendered size (px) of the list's base text, whatever the camera distance. */
const LIST_TEXT = 13;

/** Width the list pose's fill is a share of: wider than 16:9 adds room around the monitor, not size. */
const listBase = (vw: number, vh: number) => Math.min(vw, (vh * 16) / 9);

/** How much of the view the monitor fills in each pose; the detail pose leaves the HUD's edges clear. */
export function monitorFills(vw: number, vh: number): { list: number; detail: number } {
  const detail = Math.min(MONITOR_FILL, 1 - 160 / vw, 1 - 144 / vh);
  return { list: Math.min(detail, Math.max(LIST_FILL, MIN_LIST_WIDTH / listBase(vw, vh))), detail };
}

/** Layout size (px) of the monitor's HTML: its on-screen size in the detail pose, so text there is 1:1. */
export function screenSize(vw: number, vh: number): Size {
  const { detail } = monitorFills(vw, vh);
  const width = Math.min(detail * vw, detail * vh * SCREEN_ASPECT);
  return { width, height: width / SCREEN_ASPECT };
}

/** Font size (layout px) that comes out as LIST_TEXT once the list pose has scaled it down. */
export function listFontPx(vw: number, vh: number): number {
  return (LIST_TEXT * screenSize(vw, vh).width) / (monitorFills(vw, vh).list * listBase(vw, vh));
}

export const WINDOW_SIZE: Size = { width: 560, height: 420 };
export const CASCADE = 28;

export type WindowAction =
  | { type: "open"; id: string }
  | { type: "focus"; id: string }
  | { type: "close"; id: string }
  | { type: "closeTop" }
  | { type: "toggleMax"; id: string }
  | { type: "move"; id: string; x: number; y: number }
  | { type: "resize"; width: number; height: number };

export function initialWindows(area: Size): WindowsState {
  return { windows: [], nextZ: 1, area };
}

/** Rendered size of a non-maximized window. */
export function windowSize(area: Size): Size {
  return { width: Math.min(WINDOW_SIZE.width, area.width), height: Math.min(WINDOW_SIZE.height, area.height) };
}

function clampTo(area: Size, w: DesktopWindow, x: number, y: number): DesktopWindow {
  const size = windowSize(area);
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), Math.max(max, 0));
  return { ...w, x: clamp(x, area.width - size.width), y: clamp(y, area.height - size.height) };
}

export function topWindow(s: WindowsState): DesktopWindow | undefined {
  return s.windows.reduce<DesktopWindow | undefined>((top, w) => (!top || w.z > top.z ? w : top), undefined);
}

function raise(s: WindowsState, id: string, patch: Partial<DesktopWindow> = {}): WindowsState {
  return { ...s, nextZ: s.nextZ + 1, windows: s.windows.map((w) => (w.id === id ? { ...w, ...patch, z: s.nextZ } : w)) };
}

export function windowsReducer(s: WindowsState, a: WindowAction): WindowsState {
  switch (a.type) {
    case "open": {
      if (s.windows.some((w) => w.id === a.id)) return raise(s, a.id);
      const size = windowSize(s.area);
      let offset = CASCADE * (s.windows.length + 1);
      if (offset + size.width > s.area.width || offset + size.height > s.area.height) offset = CASCADE;
      const w = clampTo(s.area, { id: a.id, x: 0, y: 0, z: s.nextZ, maximized: false }, offset, offset);
      return { ...s, nextZ: s.nextZ + 1, windows: [...s.windows, w] };
    }
    case "focus":
      return s.windows.some((w) => w.id === a.id) ? raise(s, a.id) : s;
    case "close":
      return { ...s, windows: s.windows.filter((w) => w.id !== a.id) };
    case "closeTop": {
      const top = topWindow(s);
      return top ? { ...s, windows: s.windows.filter((w) => w !== top) } : s;
    }
    case "toggleMax": {
      const w = s.windows.find((w) => w.id === a.id);
      return w ? raise(s, a.id, { maximized: !w.maximized }) : s;
    }
    case "move":
      return { ...s, windows: s.windows.map((w) => (w.id === a.id ? clampTo(s.area, w, a.x, a.y) : w)) };
    case "resize": {
      const area = { width: a.width, height: a.height };
      return { ...s, area, windows: s.windows.map((w) => clampTo(area, w, w.x, w.y)) };
    }
  }
}
