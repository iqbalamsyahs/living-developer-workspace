import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGE_ASPECT } from "./badges.ts";
import { monitorFills } from "./desktop.ts";
import { PC_ASPECT, type PcPart } from "./pc.ts";
import { PHONE_ASPECT } from "./phone.ts";
import { buildPortfolio } from "./portfolio.ts";
import { activeRoomIds, advanceFlight, BADGE, CAMERA_FOV, clampTarget, easeInOut, monitorListPose, fitDistance, fromSketch, MONITOR_SCREEN, OBJECTS, ORBIT_LIMITS, OVERVIEW, PC_CENTER, PC_OPENING, PC_YAW, PC_ZONES, pcPose, pcZone, PHONE_BODY, PHONE_SCREEN, ROOM_ORDER, screenFacingPose, stepFlight } from "./room.ts";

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
  assert.deepEqual(activeRoomIds(buildPortfolio({ profile: { _id: "profile", services: [{ name: "a", description: "b" }] } })), ["contact"]);
  assert.deepEqual(activeRoomIds(buildPortfolio({ profile: { _id: "profile", philosophy: "x" } })), ["about"]);
  assert.deepEqual(activeRoomIds(buildPortfolio({ journalEntries: [{ _id: "j1" }] })), ["about"]);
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
  for (const pose of [OVERVIEW, ...Object.values(OBJECTS).flatMap((o) => ("camera" in o ? [o.camera] : []))]) {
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

test("list pose on 16:9 shows the whole keyboard and clears the HUD bar", () => {
  const p = monitorListPose(16 / 9, 0.48, 900);
  const t = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const ndcY = (y: number, z: number) => (y - p.position[1]) / ((p.position[2] - z) * t);
  assert.equal(p.target[1], p.position[1]); // head-on, no tilt
  assert.ok(ndcY(1.12, 1.06) > -1, "keyboard front edge in view");
  assert.ok(ndcY(2.12, 0.465) < 0.83, "screen top below HUD bar");
});
test("list pose centres the screen again when it must fill the view", () => {
  assert.equal(monitorListPose(1.2, 0.86, 900).position[1], MONITOR_SCREEN.position[1]);
});
test("flight easing starts and ends at rest", () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.equal(easeInOut(0.5), 0.5);
  assert.ok(easeInOut(0.05) < 0.01 && easeInOut(0.95) > 0.99);
});
test("flight clock: idle time before the first frame is ignored, slow frames keep real time", () => {
  assert.equal(advanceFlight(null, 12), 0);
  assert.equal(advanceFlight(0.5, 0.2), 0.7);
  assert.equal(advanceFlight(0.5, 12), 0.75);
});

for (const [vw, vh] of [[1366, 625], [1280, 580], [1366, 768]]) {
  test(`list pose keeps the screen below the HUD bar at ${vw}x${vh}`, () => {
    const p = monitorListPose(vw / vh, monitorFills(vw, vh).list, vh);
    const t = Math.tan((CAMERA_FOV * Math.PI) / 360);
    const ndc = (2.12 - p.position[1]) / ((p.position[2] - 0.465) * t);
    assert.ok(((1 - ndc) / 2) * vh >= 72 - 1e-6);
  });
}

test("stepFlight eases from rest to rest and reports arrival", () => {
  const clock = { elapsed: null, duration: 1 };
  assert.deepEqual(stepFlight(clock, 9), { t: 0, done: false });
  assert.deepEqual(stepFlight(clock, 0.25), { t: easeInOut(0.25), done: false });
  for (let i = 0; i < 2; i++) stepFlight(clock, 0.25);
  assert.deepEqual(stepFlight(clock, 0.25), { t: 1, done: true });
});
test("a zero-length flight arrives on its first frame", () => {
  assert.deepEqual(stepFlight({ elapsed: null, duration: 0 }, 0.016), { t: 1, done: true });
});

test("phone.ts aspect matches the modelled screen, inset evenly in the body", () => {
  const [w, , d] = PHONE_SCREEN.size;
  assert.equal(PHONE_SCREEN.radius, 0.016);
  assert.ok(Math.abs(PHONE_ASPECT - w / d) < 1e-9);
  assert.ok(Math.abs(PHONE_BODY.size[0] - w - (PHONE_BODY.size[2] - d)) < 1e-9);
});

test("badges.ts aspect matches the modelled card, which hangs under the rail", () => {
  const [, h, w] = BADGE[0].size;
  assert.ok(Math.abs(BADGE_ASPECT - w / h) < 1e-9);
  assert.equal(OBJECTS.experience.boxes[0].position[2], BADGE[0].position[2]);
});

test("pcPose faces the opening head-on, clear of the bookshelf", () => {
  for (const aspect of [8 / 7, 16 / 9, 2.4]) {
    const { position: p, target: t } = pcPose(aspect, 0.84);
    assert.deepEqual(t, PC_OPENING.center);
    const d = fitDistance(PC_OPENING.w, PC_OPENING.h, CAMERA_FOV, aspect, 0.84);
    [Math.cos(PC_YAW) * d, 0, -Math.sin(PC_YAW) * d].forEach((v, k) => assert.ok(Math.abs(p[k] - t[k] - v) < 1e-9));
    // Right edge of the view, where it crosses the shelf's front (z 0.7), stays left of the shelf (x 4.6).
    const half = d * Math.tan((CAMERA_FOV * Math.PI) / 360) * aspect;
    const edge = [t[0] - Math.sin(PC_YAW) * half, t[2] - Math.cos(PC_YAW) * half];
    const s = (p[2] - 0.7) / (p[2] - edge[1]);
    assert.ok(p[0] + (edge[0] - p[0]) * s < 4.6);
  }
});

test("the turned PC stays on the desk and off the mouse pad", () => {
  const corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => {
    const dx = a * 0.19, dz = b * 0.425;
    return [PC_CENTER[0] + dx * Math.cos(PC_YAW) + dz * Math.sin(PC_YAW), PC_CENTER[2] - dx * Math.sin(PC_YAW) + dz * Math.cos(PC_YAW)];
  });
  for (const [x, z] of corners) assert.ok(x < 3.6 && x > 2.9 && z > 0.2 && z < 1.4);
  const [rear, front] = corners;
  assert.ok(front[0] + ((rear[0] - front[0]) * (front[1] - 1.08)) / (front[1] - rear[1]) >= 2.98);
});

test("pcZone: in the opening's plane it is plain scale, deeper it shrinks towards the middle", () => {
  for (const part of Object.keys(PC_ZONES) as PcPart[]) {
    const z = PC_ZONES[part];
    const got = pcZone(part, 780, 900);
    assert.ok(got.width < z.w * 1000 && got.width > z.w * 800, part);
    assert.ok(Math.abs(got.x) <= Math.abs(z.u - 0.405) * 1000 && Math.abs(got.y) <= Math.abs(0.39 - z.v) * 1000, part);
    // Stays inside the opening.
    assert.ok(Math.abs(got.x) + got.width / 2 <= 405 && Math.abs(got.y) + got.height / 2 <= 390, part);
  }
});

test("the PC's opening matches pc.ts", () => assert.ok(Math.abs(PC_OPENING.w / PC_OPENING.h - PC_ASPECT) < 1e-9));
