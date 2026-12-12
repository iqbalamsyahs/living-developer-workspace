import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PC_SLOTS } from "../lib/pc.ts";
import { DECOR, MONITOR_SCREEN, PHONE_BODY, PHONE_SCREEN, ROOM_ORDER, type Part } from "../lib/room.ts";
import { roomSpec } from "./export-room.ts";

test("roomSpec has every group, anchors match room.ts", () => {
  const s = roomSpec();
  assert.deepEqual(Object.keys(s.groups).sort(), [...ROOM_ORDER, "badge", "book_left", "book_right", "decor", "lamp", "pc_door", ...PC_SLOTS.map((s) => `pc_${s.part}`)].sort());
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

test("committed blender/room.json matches room.ts (run `node scripts/export-room.ts` after editing room.ts)", () => {
  const committed: unknown = JSON.parse(readFileSync(new URL("../../blender/room.json", import.meta.url), "utf8"));
  assert.deepEqual(committed, JSON.parse(JSON.stringify(roomSpec())));
});
