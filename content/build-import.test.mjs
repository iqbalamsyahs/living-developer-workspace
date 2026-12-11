import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raw = readFileSync(new URL("./content.ndjson", import.meta.url), "utf8");
const docs = raw.trim().split("\n").map((l) => JSON.parse(l));
const ofType = (t) => docs.filter((d) => d._type === t);

const CATEGORIES = ["framework", "language", "tool", "cloud", "database", "ai"];
const PUBLIC_URLS = [
  "https://vyneapple.com/",
  "https://apps.vyneapple.com/",
  "https://mindtrexacademy.com/",
  "https://github.com/iqbalamsyahs/cengli",
  "https://acfcapitals.com/",
];
const PROJECT_CATEGORIES = ["dashboards", "web-apps", "e-learning", "websites"];
const PROJECT_CONTEXTS = ["office", "freelance", "personal"];

test("document counts", () => {
  assert.equal(ofType("profile").length, 1);
  assert.equal(ofType("experience").length, 2);
  assert.equal(ofType("project").length, 8);
});

test("images use the importer's _sanityAsset shape, not a nested asset", () => {
  for (const p of ofType("project")) {
    assert.match(p.coverImage._sanityAsset, /^image@(https:\/\/|file:\/\/\.\/images\/)/, p.title);
    assert.equal(p.coverImage.asset, undefined, p.title);
  }
  assert.match(ofType("profile")[0].photo._sanityAsset, /^image@https:\/\//);
});

test("bio is two blocks with unique keys, philosophy is set", () => {
  const p = ofType("profile")[0];
  assert.equal(p.bio.length, 2);
  assert.equal(new Set(p.bio.map((b) => b._key)).size, 2);
  assert.ok(p.philosophy);
});

test("profile is the pinned singleton", () => {
  assert.equal(ofType("profile")[0]._id, "profile");
});

test("project slugs are unique", () => {
  const slugs = ofType("project").map((p) => p.slug.current);
  assert.equal(new Set(slugs).size, 8);
});

test("every stack item has a known category and there are 26", () => {
  const stack = ofType("profile")[0].stack;
  assert.equal(stack.length, 26);
  for (const s of stack) assert.ok(CATEGORIES.includes(s.category), `${s.name}: ${s.category}`);
});

test("profile has 8 FAQ items, 4 services and availability", () => {
  const p = ofType("profile")[0];
  assert.equal(p.faq.length, 8);
  assert.equal(p.services.length, 4);
  assert.deepEqual(p.availability, { isAvailable: true, statusText: "Available for work", timezone: "Asia/Jakarta" });
});

test("stale or unwanted copy is not imported", () => {
  for (const banned of ["cal.com", "Followers", "Happy Clients", "IT Consultant"]) {
    assert.ok(!raw.includes(banned), `contains ${banned}`);
  }
});

test("project links only use approved public URLs", () => {
  for (const p of ofType("project")) for (const l of p.links ?? []) assert.ok(PUBLIC_URLS.includes(l.href), l.href);
});

test("dates are ISO yyyy-mm-dd", () => {
  for (const e of ofType("experience")) assert.match(e.startDate, /^\d{4}-\d{2}-\d{2}$/);
});

test("profile references every experience, newest first", () => {
  const refs = ofType("profile")[0].experiences.map((r) => r._ref);
  assert.deepEqual(refs, ofType("experience").map((e) => e._id));
  const starts = ofType("experience").map((e) => e.startDate);
  assert.deepEqual(starts, [...starts].sort().reverse());
});

test("every project has a known category and work context", () => {
  for (const p of ofType("project")) {
    assert.ok(PROJECT_CATEGORIES.includes(p.category), `${p.title}: ${p.category}`);
    assert.ok(PROJECT_CONTEXTS.includes(p.context), `${p.title}: ${p.context}`);
  }
});

test("Cengli and ACFC carry full case-study fields", () => {
  for (const id of ["project-cengli", "project-acfc-corporate-group-website"]) {
    const p = docs.find((d) => d._id === id);
    assert.ok(p, id);
    assert.ok(p.body.length > 0 && p.role && p.techStack.length && p.highlights.length, id);
    assert.ok(p.gallery.length >= 3, id);
    for (const g of p.gallery) assert.match(g._sanityAsset, /^image@file:\/\//, id);
  }
});
