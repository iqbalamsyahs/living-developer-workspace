import { snap, type Size } from "./desktop.ts";
import type { CameraPose, Vec3 } from "./room";

/** Share of the limiting viewport axis that something held in front of the camera fills. */
export const HELD_FILL = 0.8;

/**
 * Size (px) of a screen held in front of the camera, snapped to whole pixels so its text stays sharp, and the share of
 * the limiting viewport axis (`fill`) that makes the camera show it at exactly that size.
 */
export function heldSize(vw: number, vh: number, aspect: number): Size & { fill: number } {
  const base = Math.min(vh, vw / aspect);
  const height = snap(HELD_FILL * base, vh);
  return { width: snap(height * aspect, vw), height, fill: height / base };
}

/** Point `d` in front of the camera along its view direction. */
export function heldPosition(pose: CameraPose, d: number): Vec3 {
  const [px, py, pz] = pose.position;
  const dir = [pose.target[0] - px, pose.target[1] - py, pose.target[2] - pz];
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  return [px + (dir[0] / len) * d, py + (dir[1] / len) * d, pz + (dir[2] / len) * d];
}
