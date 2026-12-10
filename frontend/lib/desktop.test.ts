import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPortfolio } from "./portfolio.ts";
import {
  ALL_LABEL,
  CASCADE,
  CONTEXT_LABELS,
  countByCategory,
  filterProjects,
  initialWindows,
  initials,
  listFontPx,
  monitorFills,
  screenSize,
  screenRect,
  SCREEN_ASPECT,
  topWindow,
  windowsReducer,
  WINDOW_SIZE,
  type WindowsState,
} from "./desktop.ts";

const { projects } = buildPortfolio({
  projects: [
    { _id: "a", category: "web-apps" },
    { _id: "b", category: "web-apps" },
    { _id: "c" },
  ],
});

test("filterProjects keeps CMS order; uncategorized only under all", () => {
  assert.deepEqual(filterProjects(projects, "all").map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(filterProjects(projects, "web-apps").map((p) => p.id), ["a", "b"]);
  assert.deepEqual(filterProjects(projects, "dashboards"), []);
});

test("countByCategory counts every category, zeros included", () => {
  assert.deepEqual(countByCategory(projects), { all: 3, "web-apps": 2, dashboards: 0, "e-learning": 0, websites: 0 });
});

test("initials takes the first letters of the first two words", () => {
  assert.equal(initials("Cengli — Group Expense"), "CG");
  assert.equal(initials("ACFC"), "A");
  assert.equal(initials(""), "?");
});

test("screenRect on a wide viewport is width-limited and centered", () => {
  const r = screenRect(1920, 1080);
  assert.ok(Math.abs(r.width - 1651.2) < 1e-9);
  assert.ok(Math.abs(r.height - 1651.2 / SCREEN_ASPECT) < 1e-9);
  assert.ok(Math.abs(r.left - (1920 - 1651.2) / 2) < 1e-9);
  assert.ok(Math.abs(r.top - (1080 - r.height) / 2) < 1e-9);
});

test("screenRect grows past the bezel to a readable minimum on small viewports", () => {
  assert.deepEqual(screenRect(800, 700), { left: 80, top: 90, width: 640, height: 520 });
});

const area = { width: 1000, height: 600 };
const open = (s: WindowsState, id: string) => windowsReducer(s, { type: "open", id });

test("open stacks new windows on top with a cascade offset", () => {
  const s = open(open(initialWindows(area), "a"), "b");
  const [a, b] = s.windows;
  assert.ok(b.z > a.z);
  assert.equal(b.x - a.x, CASCADE);
  assert.equal(b.y - a.y, CASCADE);
  assert.equal(topWindow(s)?.id, "b");
});

test("opening an already open project focuses it instead of duplicating", () => {
  const s = open(open(open(initialWindows(area), "a"), "b"), "a");
  assert.equal(s.windows.length, 2);
  assert.equal(topWindow(s)?.id, "a");
});

test("closeTop removes the highest window, and is a no-op when empty", () => {
  const s = windowsReducer(open(open(initialWindows(area), "a"), "b"), { type: "closeTop" });
  assert.deepEqual(s.windows.map((w) => w.id), ["a"]);
  const empty = initialWindows(area);
  assert.equal(windowsReducer(empty, { type: "closeTop" }), empty);
});

test("close removes the named window", () => {
  const s = windowsReducer(open(open(initialWindows(area), "a"), "b"), { type: "close", id: "a" });
  assert.deepEqual(s.windows.map((w) => w.id), ["b"]);
});

test("move clamps the window inside the desktop area", () => {
  const s = windowsReducer(open(initialWindows(area), "a"), { type: "move", id: "a", x: -50, y: 9999 });
  assert.equal(s.windows[0].x, 0);
  assert.equal(s.windows[0].y, area.height - Math.min(WINDOW_SIZE.height, area.height));
});

test("toggleMax flips maximized and brings the window to the front", () => {
  const s0 = open(open(initialWindows(area), "a"), "b");
  const s = windowsReducer(s0, { type: "toggleMax", id: "a" });
  assert.equal(s.windows.find((w) => w.id === "a")?.maximized, true);
  assert.equal(topWindow(s)?.id, "a");
  assert.equal(windowsReducer(s, { type: "toggleMax", id: "a" }).windows.find((w) => w.id === "a")?.maximized, false);
});

test("resize re-clamps every window into the smaller area", () => {
  const s0 = windowsReducer(open(initialWindows(area), "a"), { type: "move", id: "a", x: 440, y: 180 });
  const s = windowsReducer(s0, { type: "resize", width: 700, height: 500 });
  assert.deepEqual(s.area, { width: 700, height: 500 });
  assert.equal(s.windows[0].x, 700 - WINDOW_SIZE.width);
  assert.equal(s.windows[0].y, 500 - WINDOW_SIZE.height);
});

test("desktop labels are English like the rest of the site", () => {
  assert.equal(ALL_LABEL, "All");
  assert.deepEqual(CONTEXT_LABELS, { office: "Office", freelance: "Freelance", personal: "Personal" });
});

test("monitorFills: list half-size, detail near-full, on a laptop", () => {
  assert.deepEqual(monitorFills(1920, 1080), { list: 0.48, detail: 0.86 });
});
for (const [vw, vh] of [[768, 600], [800, 700], [1366, 768], [1440, 900], [2560, 1080]]) {
  test(`screen fits and list text stays readable at ${vw}x${vh}`, () => {
    const { list, detail } = monitorFills(vw, vh);
    const size = screenSize(vw, vh);
    assert.ok(list <= detail);
    assert.ok(size.width <= vw - 160 + 1e-9 && size.height <= vh - 144 + 1e-9);
    assert.ok(Math.abs(size.width / size.height - SCREEN_ASPECT) < 1e-9);
    const listWidth = list * Math.min(vw, (vh * 16) / 9);
    assert.ok(listFontPx(vw, vh) * (listWidth / size.width) >= 13 - 1e-9);
  });
}
