import { test } from "node:test";
import assert from "node:assert/strict";
import { firstPart, PC_ASPECT, pcSize, stackRows } from "./pc.ts";
import { defaultSiteConfig, type StackItem } from "./portfolio.ts";

const labels = defaultSiteConfig.categoryLabels;
const item = (name: unknown, category: unknown) => ({ name, category }) as StackItem;

test("stackRows groups skills per component, top to bottom, skipping empty groups", () => {
  assert.deepEqual(stackRows([item("Git", "tool"), item("Claude Code", "ai"), item("PHP", "language")], labels), [
    { part: "cpu", label: "Languages", items: ["PHP"] },
    { part: "npu", label: "AI", items: ["Claude Code"] },
    { part: "ram", label: "Tools", items: ["Git"] },
  ]);
  assert.deepEqual(stackRows(null, labels), []);
});

test("stackRows survives odd CMS data", () => {
  assert.deepEqual(stackRows([item(" Git ", "banana"), item("  ", "tool"), item(null, "tool"), item("Jira", null)], labels), [
    { part: "ram", label: "Tools", items: ["Git", "Jira"] },
  ]);
});

test("the PC opens on the frameworks, or the first group there is", () => {
  const rows = (...cats: string[]) => stackRows(cats.map((c) => item("x", c)), labels);
  assert.equal(firstPart(rows("language", "framework")), "gpu");
  assert.equal(firstPart(rows("tool", "language")), "cpu");
  assert.equal(firstPart([]), null);
});

for (const [vw, vh] of [[800, 700], [1366, 768], [1440, 900], [2560, 1080]]) {
  test(`pcSize is pixel-aligned and clears the HUD at ${vw}x${vh}`, () => {
    const { width, height, fill } = pcSize(vw, vh);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
    assert.ok((vh - height) / 2 >= 71 && (vw - width) / 2 >= 79);
    assert.ok(Math.abs(fill * Math.min(vh, vw / PC_ASPECT) - height) < 1e-9);
  });
}
