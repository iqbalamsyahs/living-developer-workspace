import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPortfolio } from "./portfolio.ts";
import { activeRoomIds, clampTarget, fitDistance, fromSketch, MONITOR_SCREEN, OBJECTS, ORBIT_LIMITS, OVERVIEW, ROOM_ORDER, screenFacingPose } from "./room.ts";

test("fromSketch maps sketch (x,y floor; z up) to a centered three.js box", () => {
  const b = fromSketch(0, 0, -0.2, 6, 6, 0.2, "#6b4a3a");
  assert.deepEqual([b.position, b.size, b.color, !!b.glow], [[3, -0.1, 3], [6, 0.2, 6], "#6b4a3a", false]);
});

test("empty CMS: nothing is clickable", () => {
  assert.deepEqual(activeRoomIds(buildPortfolio({})), []);
});

test("each object turns on only with its own content, in nav order", () => {
  const p = buildPortfolio({
    profile: {
      _id: "profile",
      bio: [{ _type: "block", children: [{ _type: "span", text: "hi" }] }] as never,
      stack: [{ name: "React", category: "framework" }],
      experiences: [{ position: "Dev", company: "X", startDate: "2020-01", description: [] }],
      contact: { email: "a@b.co" },
    },
    projects: [{ _id: "p1" }],
    journalEntries: [{ _id: "j1" }],
  });
  assert.deepEqual(activeRoomIds(p), ROOM_ORDER);
  assert.deepEqual(activeRoomIds(buildPortfolio({ profile: { _id: "profile", services: [{ name: "a", description: "b" }] } })), ["stack"]);
  assert.deepEqual(activeRoomIds(buildPortfolio({ profile: { _id: "profile", philosophy: "x" } })), ["about"]);
  assert.deepEqual(activeRoomIds(buildPortfolio({ profile: { _id: "profile", contact: { email: "" } } })), []);
});

test("contact stays inert when no social has a url (the phone would open to an empty home)", () => {
  const p = buildPortfolio({ profile: { _id: "profile", contact: { email: "", socials: [{ platform: "x", url: "" }] } } });
  assert.deepEqual(activeRoomIds(p), []);
});

test("clampTarget keeps the orbit target inside the room", () => {
  assert.deepEqual(clampTarget([-5, -5, 99]), [1, 0.5, 5]);
  assert.deepEqual(clampTarget([3, 1.5, 3]), [3, 1.5, 3]);
});

test("every pose looks from the open side and overview obeys the orbit limits", () => {
  for (const pose of [OVERVIEW, ...Object.values(OBJECTS).map((o) => o.camera)]) {
    assert.ok(pose.position[0] > pose.target[0] && pose.position[2] > pose.target[2], "camera on +x/+z side");
    assert.ok(pose.position[1] > 0, "camera above floor");
  }
  const [dx, dy, dz] = OVERVIEW.position.map((v, i) => v - OVERVIEW.target[i]);
  const dist = Math.hypot(dx, dy, dz);
  const azimuth = Math.atan2(dx, dz);
  const polar = Math.acos(dy / dist);
  assert.ok(dist >= ORBIT_LIMITS.minDistance && dist <= ORBIT_LIMITS.maxDistance);
  assert.ok(azimuth >= ORBIT_LIMITS.minAzimuth && azimuth <= ORBIT_LIMITS.maxAzimuth);
  assert.ok(polar >= ORBIT_LIMITS.minPolar && polar <= ORBIT_LIMITS.maxPolar);
});

test("screenFacingPose looks straight at the monitor screen, sized by the limiting axis", () => {
  const t = Math.tan((35 * Math.PI) / 360);
  const [w, h, depth] = MONITOR_SCREEN.size;
  const wide = screenFacingPose(MONITOR_SCREEN, 35, 16 / 9, 0.86);
  assert.deepEqual(wide.target, MONITOR_SCREEN.position);
  assert.deepEqual(wide.position.slice(0, 2), MONITOR_SCREEN.position.slice(0, 2));
  const dist = (p: typeof wide) => p.position[2] - MONITOR_SCREEN.position[2] - depth / 2;
  assert.ok(Math.abs(dist(wide) - w / 2 / (t * (16 / 9) * 0.86)) < 1e-9);
  const ultra = screenFacingPose(MONITOR_SCREEN, 35, 2.4, 0.86);
  assert.ok(Math.abs(dist(ultra) - h / 2 / (t * 0.86)) < 1e-9);
});

test("fitDistance frames a portrait phone screen by its height", () => {
  const t = Math.tan((35 * Math.PI) / 360);
  assert.ok(Math.abs(fitDistance(0.15, 0.29, 35, 16 / 9, 0.8) - 0.145 / (t * 0.8)) < 1e-9);
});
