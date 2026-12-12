import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { PcPart } from "../lib/pc.ts";
import { BADGE, BOOK, BOOK_HINGE, type Box, DECOR, LAMP, MONITOR_SCREEN, OBJECTS, PC_DOOR, PC_HINGE, PC_PARTS, PHONE_BODY, PHONE_SCREEN, type RoomId, type Vec3 } from "../lib/room.ts";

export interface RoomSpec {
  groups: Record<RoomId | keyof typeof BOOK | "badge" | "decor" | "lamp" | "pc_door" | `pc_${PcPart}`, Box[]>;
  anchors: { monitorScreen: Box; phoneBody: Box; phoneScreen: Box; badge: Box; bookHinge: Vec3; pcHinge: Vec3 };
}

/** Everything the Blender build needs, in three.js space (y up). */
export function roomSpec(): RoomSpec {
  const objects = Object.fromEntries(Object.entries(OBJECTS).map(([id, o]) => [id, o.boxes])) as Record<RoomId, Box[]>;
  const parts = Object.fromEntries(Object.entries(PC_PARTS).map(([part, boxes]) => [`pc_${part}`, boxes])) as Record<`pc_${PcPart}`, Box[]>;
  const pc = { ...parts, pc_door: PC_DOOR };
  return {
    groups: { decor: DECOR, lamp: LAMP, ...objects, badge: BADGE, ...BOOK, ...pc },
    anchors: { monitorScreen: MONITOR_SCREEN, phoneBody: PHONE_BODY, phoneScreen: PHONE_SCREEN, badge: BADGE[0], bookHinge: BOOK_HINGE, pcHinge: PC_HINGE },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL("../../blender/room.json", import.meta.url));
  writeFileSync(out, JSON.stringify(roomSpec(), null, 1));
  console.log(`wrote ${out}`);
}
