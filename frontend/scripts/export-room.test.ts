import { test } from "node:test";
import assert from "node:assert/strict";
import { DECOR, MONITOR_SCREEN, PHONE_BODY, PHONE_SCREEN, ROOM_ORDER, type Part } from "../lib/room.ts";
import { roomSpec } from "./export-room.ts";

test("roomSpec has decor plus every RoomId, anchors match room.ts", () => {
  const s = roomSpec();
  assert.deepEqual(Object.keys(s.groups).sort(), [...ROOM_ORDER, "decor"].sort());
  assert.equal(s.groups.decor, DECOR);
  assert.deepEqual(s.anchors.phoneBody, PHONE_BODY);
  assert.deepEqual(s.anchors.phoneScreen, PHONE_SCREEN);
  assert.deepEqual(s.anchors.monitorScreen, MONITOR_SCREEN);
});

test("organic parts are tagged", () => {
  const parts = new Set(Object.values(roomSpec().groups).flat().map((b) => b.part).filter(Boolean));
  const want: Part[] = ["mattress", "pillow", "blanket", "cushion", "curtain", "shade", "leaf", "rug"];
  for (const p of want) assert.ok(parts.has(p), p);
});
