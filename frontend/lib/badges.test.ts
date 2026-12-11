import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGE_ASPECT, badgeOffset, jobYears, sortJobs } from "./badges.ts";
import { heldSize } from "./held.ts";
import type { Experience } from "./portfolio.ts";

const job = (startDate?: string, endDate?: string) => ({ position: "p", company: "c", startDate, endDate, description: [] }) as unknown as Experience;

test("sortJobs puts current jobs first, then the latest start", () => {
  const a = job("2018-01", "2019-01"), b = job("2021-01"), c = job("2020-01", "2021-01"), d = job(undefined, "2015-01");
  assert.deepEqual(sortJobs([d, a, b, c]), [b, c, a, d]);
  assert.deepEqual(sortJobs(null), []);
});

test("jobYears", () => {
  assert.equal(jobYears(job("2021-03")), "2021 – Present");
  assert.equal(jobYears(job("2018-01", "2019-06")), "2018 – 2019");
  assert.equal(jobYears(job("2018-01", "2018-06")), "2018");
  assert.equal(jobYears(job(undefined, "2019-06")), "2019");
  assert.equal(jobYears(job()), "");
});

test("badges hang centred, evenly, inside the rail", () => {
  assert.deepEqual([badgeOffset(0, 1)], [0]);
  assert.deepEqual([badgeOffset(0, 2), badgeOffset(1, 2)], [-0.15, 0.15]);
  for (const n of [1, 2, 3, 6]) for (let i = 0; i < n; i++) assert.ok(Math.abs(badgeOffset(i, n)) <= 0.36);
});

test("heldSize centres on whole pixels for any aspect", () => {
  for (const [vw, vh] of [[800, 700], [1366, 768], [1440, 900]]) {
    const { width, height } = heldSize(vw, vh, BADGE_ASPECT);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
  }
});
