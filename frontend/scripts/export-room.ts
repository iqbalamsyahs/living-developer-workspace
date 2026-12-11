import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BADGE, type Box, DECOR, MONITOR_SCREEN, OBJECTS, PHONE_BODY, PHONE_SCREEN, type RoomId } from "../lib/room.ts";

export interface RoomSpec {
  groups: Record<RoomId | "badge" | "decor", Box[]>;
  anchors: { monitorScreen: Box; phoneBody: Box; phoneScreen: Box; badge: Box };
}

/** Everything the Blender build needs, in three.js space (y up). */
export function roomSpec(): RoomSpec {
  const objects = Object.fromEntries(Object.entries(OBJECTS).map(([id, o]) => [id, o.boxes])) as Record<RoomId, Box[]>;
  return {
    groups: { decor: DECOR, ...objects, badge: BADGE },
    anchors: { monitorScreen: MONITOR_SCREEN, phoneBody: PHONE_BODY, phoneScreen: PHONE_SCREEN, badge: BADGE[0] },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL("../../blender/room.json", import.meta.url));
  writeFileSync(out, JSON.stringify(roomSpec(), null, 1));
  console.log(`wrote ${out}`);
}
