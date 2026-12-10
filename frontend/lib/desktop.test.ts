import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPortfolio } from "./portfolio.ts";
import {
  ALL_LABEL,
  CONTEXT_LABELS,
  countByCategory,
  filterProjects,
  growFrom,
  growStart,
  initials,
  listFontPx,
  monitorFills,
  screenSize,
  SCREEN_ASPECT,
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

test("desktop labels are English like the rest of the site", () => {
  assert.equal(ALL_LABEL, "All");
  assert.deepEqual(CONTEXT_LABELS, { office: "Office", freelance: "Freelance", personal: "Personal" });
});

test("monitorFills: list half-size, detail near-full, on a laptop", () => {
  const { list, detail } = monitorFills(1920, 1080);
  assert.equal(list, 0.48);
  assert.ok(Math.abs(detail - 0.86) < 0.002);
});
for (const [vw, vh] of [[768, 600], [800, 700], [1365, 767], [1366, 768], [1440, 900], [2560, 1080]]) {
  test(`screen fits and list text stays readable at ${vw}x${vh}`, () => {
    const { list, detail } = monitorFills(vw, vh);
    const size = screenSize(vw, vh);
    assert.ok(list <= detail);
    assert.ok(size.width <= vw - 160 + 1 && size.height <= vh - 144 + 1);
    assert.ok(Math.abs(size.height - size.width / SCREEN_ASPECT) <= 2);
    // Centred on whole pixels, at exactly the size the camera shows it: otherwise text blurs.
    assert.ok(Number.isInteger((vw - size.width) / 2) && Number.isInteger((vh - size.height) / 2));
    assert.ok(Math.abs(detail * Math.min(vw, vh * SCREEN_ASPECT) - size.width) < 1e-9);
    const listWidth = list * Math.min(vw, (vh * 16) / 9);
    assert.ok(listFontPx(vw, vh) * (listWidth / size.width) >= 13 - 1e-9);
  });
}

test("growFrom maps the full screen onto the cover, in percentages so camera scale cancels out", () => {
  const screen = { left: 100, top: 50, width: 1000, height: 500 };
  assert.equal(growFrom({ left: 300, top: 150, width: 250, height: 125 }, screen), "translate(20%, 20%) scale(0.25, 0.25)");
});

test("a project shrinks into its thumbnail, or fades when the thumbnail is out of view", () => {
  const screen = { left: 0, top: 0, width: 1000, height: 500 };
  const list = { left: 0, top: 50, width: 1000, height: 450 };
  const cover = (top: number) => ({ left: 0, top, width: 250, height: 125 });
  assert.deepEqual(growStart(cover(480), list, screen), { transform: growFrom(cover(480), screen) }); // partly visible
  assert.deepEqual(growStart(cover(520), list, screen), { opacity: 0 }); // below the list
  assert.deepEqual(growStart(cover(-80), list, screen), { opacity: 0 }); // scrolled up under the filter bar
  assert.deepEqual(growStart(null, list, screen), { opacity: 0 });
});
