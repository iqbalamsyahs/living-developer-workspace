"use client";

import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Color, type Material, type Mesh, MeshBasicMaterial, type MeshStandardMaterial, type Object3D, type Texture, Vector3 } from "three";
import { PC_SLOTS, type PcPart } from "@/lib/pc";
import { BADGE_TINT, GLOW_PREFIX, LAMP_SHADE, ROOM_GLB, ROOM_ORDER, type RoomId, type Vec3 } from "@/lib/room";

const DRACO = "/draco/";
export const HOVER = 1.6;
const HOVER_GLOW = 1.4;

export interface RoomModel {
  /** Every material of the room (R3F moves the nodes out from under one root). */
  materials: MeshBasicMaterial[];
  decor: Object3D;
  /** The desk lamp, and where its hover label sits. */
  lamp: { node: Object3D; labelAt: Vec3 };
  objects: Record<RoomId, Object3D>;
  /** One ID badge, cloned per job (cloneBadge). */
  badge: Object3D;
  /** The halves of the book that opens About, hinged on its spine. */
  book: { left: Object3D; right: Object3D };
  /** The PC's loose pieces: its glass side, pivoting on the hinge, and the components behind it. */
  pc: { door: Object3D; parts: Record<PcPart, Object3D> };
  /** Top-centre of each object in world space, where its hover label sits. */
  labels: Record<RoomId, Vec3>;
}

interface Swapped {
  glow: boolean;
  base: Color;
  /** Baked surfaces: their lamp-on atlas. */
  atlas?: Texture | null;
}

function isMesh(o: Object3D): o is Mesh {
  return (o as Mesh).isMesh === true;
}

/** Unlit stand-in: baked surfaces show their atlas texel, glow surfaces their emissive colour. */
function unlit(source: Material): MeshBasicMaterial {
  const std = source as MeshStandardMaterial;
  const glow = source.name.startsWith(GLOW_PREFIX);
  const color = glow ? std.emissive.clone() : new Color(1, 1, 1);
  const m = new MeshBasicMaterial({ name: source.name, color, map: glow ? null : std.map, toneMapped: false });
  m.userData = { glow, base: color.clone(), atlas: m.map } satisfies Swapped;
  return m;
}

const SHADE_ON = new Color(LAMP_SHADE);
const SHADE_OFF = new Color("#3d3428");

/** Switches the baked light of the lamp: `off` is the room's atlas baked without it, or null for the lamp on. */
export function setLamp(model: RoomModel, off: Texture | null) {
  for (const m of model.materials) {
    const { atlas } = m.userData as Swapped;
    if (atlas) m.map = off ?? atlas;
  }
  model.lamp.node.traverse((o) => {
    if (!isMesh(o)) return;
    const m = o.material as MeshBasicMaterial;
    const swapped = m.userData as Swapped;
    if (m.name !== GLOW_PREFIX + LAMP_SHADE.slice(1)) return;
    swapped.base.copy(off ? SHADE_OFF : SHADE_ON);
    m.color.copy(swapped.base);
  });
}

/** Scales the colour of every material under `node` (unlit materials have no light to react to). */
export function setBrightness(node: Object3D, baked: number, glowing = baked) {
  node.traverse((o) => {
    if (!isMesh(o)) return;
    const m = o.material as MeshBasicMaterial;
    const { glow, base } = m.userData as Swapped;
    m.color.copy(base).multiplyScalar(glow ? glowing : baked);
  });
}

/** Colours everything under `node` by `light`, as if lit by it. */
export function setTint(node: Object3D, light: Color) {
  node.traverse((o) => {
    if (!isMesh(o)) return;
    const m = o.material as MeshBasicMaterial;
    m.color.copy((m.userData as Swapped).base).multiply(light);
  });
}

/** Darkens `node` from its own depth `near` (z) back to `far`, by `shade.value`: 0 not at all, 1 to black. */
export function setDepthShade(node: Object3D, near: number, far: number, shade: { value: number }) {
  node.traverse((o) => {
    if (!isMesh(o)) return;
    const m = o.material as MeshBasicMaterial;
    // Blender's export leaves the vertices in the room's space, moved back by the nodes between.
    let z = 0;
    for (let p: Object3D | null = o; p && p !== node; p = p.parent) z += p.position.z;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.depthShade = shade;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vDepth;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvDepth = 1.0 - smoothstep(${far.toFixed(3)}, ${near.toFixed(3)}, position.z + float(${z.toFixed(3)}));`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vDepth;\nuniform float depthShade;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - depthShade * vDepth;");
    };
    m.customProgramCacheKey = () => `depth-shade ${near} ${far} ${z}`;
    m.needsUpdate = true;
  });
}

/** Brightens `node` while it is hovered. */
export function setLit(node: Object3D, lit: boolean) {
  setBrightness(node, lit ? HOVER : 1, lit ? HOVER_GLOW : 1);
}

/** A badge of its own, so each can light up alone, with its strip and lanyard in `strip`. */
export function cloneBadge(template: Object3D, strip: string): Object3D {
  const badge = template.clone(true);
  badge.traverse((o) => {
    if (!isMesh(o)) return;
    const m = (o.material as MeshBasicMaterial).clone();
    const base = (o.material as MeshBasicMaterial).userData as Swapped;
    const color = m.name === GLOW_PREFIX + BADGE_TINT.slice(1) ? new Color(strip) : base.base.clone();
    m.color.copy(color);
    m.userData = { glow: base.glow, base: color } satisfies Swapped;
    o.material = m;
  });
  return badge;
}

export function useRoomModel(): RoomModel {
  const { scene } = useGLTF(ROOM_GLB, DRACO);
  const model = useMemo(() => {
    const root = scene.clone(true);
    const swapped: MeshBasicMaterial[] = [];
    root.traverse((o) => {
      if (!isMesh(o)) return;
      const m = unlit(o.material as Material);
      swapped.push(m);
      o.material = m;
    });
    root.updateMatrixWorld(true);
    const find = (name: string) => {
      const node = root.getObjectByName(name);
      if (!node) throw new Error(`room.glb has no node "${name}"`);
      return node;
    };
    const objects = Object.fromEntries(ROOM_ORDER.map((id) => [id, find(id)])) as Record<RoomId, Object3D>;
    const labelAt = (node: Object3D): Vec3 => {
      const box = new Box3().setFromObject(node);
      const c = box.getCenter(new Vector3());
      return [c.x, box.max.y + 0.35, c.z];
    };
    const labels = Object.fromEntries(ROOM_ORDER.map((id) => [id, labelAt(objects[id])])) as Record<RoomId, Vec3>;
    const lampNode = find("lamp");
    // PhoneRig places the phone; its pivot is already PHONE_BODY.
    objects.contact.position.set(0, 0, 0);
    const badge = find("badge");
    badge.position.set(0, 0, 0);
    const book = { left: find("book_left"), right: find("book_right") };
    book.left.position.set(0, 0, 0);
    book.right.position.set(0, 0, 0);
    // PcRig places the door. Clicks go through the glass: swung open, it must not count as the PC.
    const door = find("pc_door");
    door.position.set(0, 0, 0);
    door.traverse((o) => {
      if (!isMesh(o)) return;
      Object.assign(o.material, { transparent: true, opacity: 0.08, depthWrite: false });
      o.raycast = () => {};
    });
    const parts = Object.fromEntries(PC_SLOTS.map(({ part }) => [part, find(`pc_${part}`)])) as Record<PcPart, Object3D>;
    const lamp = { node: lampNode, labelAt: labelAt(lampNode) };
    return { materials: swapped, decor: find("decor"), lamp, objects, badge, book, pc: { door, parts }, labels };
  }, [scene]);

  // The source materials and the shared atlas stay in useGLTF's cache; only the clones are ours.
  useEffect(() => () => model.materials.forEach((m) => m.dispose()), [model]);

  return model;
}

useGLTF.preload(ROOM_GLB, DRACO);
