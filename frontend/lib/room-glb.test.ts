import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readGlbJson, type GltfJson } from "./glb.ts";
import { PC_SLOTS } from "./pc.ts";
import { BADGE, BOOK_HINGE, type Box, GLOW_PREFIX, MONITOR_SCREEN, PC_HINGE, PHONE_BODY, PHONE_SCREEN, ROOM_ORDER, type Vec3 } from "./room.ts";

const buf = readFileSync(new URL("../public/models/room.glb", import.meta.url));
const json: GltfJson = readGlbJson(buf);

const parentOf = new Map<number, number>();
json.nodes.forEach((n, i) => n.children?.forEach((c) => parentOf.set(c, i)));
const indexOf = (name: string) => {
  const i = json.nodes.findIndex((n) => n.name === name);
  assert.ok(i >= 0, `node ${name} missing`);
  return i;
};

/** Mesh bounds in world space; only translations may sit on the node chain. */
function worldBounds(name: string): { min: Vec3; max: Vec3 } {
  let i: number | undefined = indexOf(name);
  const mesh = json.meshes[json.nodes[i].mesh ?? -1];
  assert.ok(mesh, `${name} has no mesh`);
  const acc = json.accessors[mesh.primitives[0].attributes.POSITION];
  const off: Vec3 = [0, 0, 0];
  while (i !== undefined) {
    const n: GltfJson["nodes"][number] = json.nodes[i];
    assert.equal(n.rotation, undefined, `${n.name} is rotated`);
    assert.equal(n.scale, undefined, `${n.name} is scaled`);
    n.translation?.forEach((v, k) => (off[k] += v));
    i = parentOf.get(i);
  }
  return { min: acc.min.map((v, k) => v + off[k]) as Vec3, max: acc.max.map((v, k) => v + off[k]) as Vec3 };
}

function assertClose(a: readonly number[], b: readonly number[], eps: number, what: string) {
  a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) <= eps, `${what}[${k}]: ${v} vs ${b[k]}`));
}

function assertBoxClose(got: { min: Vec3; max: Vec3 }, want: Box, eps: number) {
  assertClose(got.min, want.position.map((p, k) => p - want.size[k] / 2), eps, "min");
  assertClose(got.max, want.position.map((p, k) => p + want.size[k] / 2), eps, "max");
}

test("room.glb is within the 3 MB budget", () => assert.ok(buf.byteLength <= 3 * 1024 * 1024, `${buf.byteLength} bytes`));

test("root nodes are decor, the lamp, the badge template, the book, the PC's loose pieces and every RoomId", () => {
  const roots = json.scenes[0].nodes.map((i) => json.nodes[i].name).sort();
  assert.deepEqual(roots, [...ROOM_ORDER, "badge", "book_left", "book_right", "decor", "lamp", "pc_door", ...PC_SLOTS.map((s) => `pc_${s.part}`)].sort());
});

test("contact pivot sits on PHONE_BODY", () => assertClose(json.nodes[indexOf("contact")].translation ?? [0, 0, 0], PHONE_BODY.position, 1e-4, "contact"));

test("badge pivot sits on its card", () => assertClose(json.nodes[indexOf("badge")].translation ?? [0, 0, 0], BADGE[0].position, 1e-4, "badge"));

test("both halves of the book pivot on its spine", () => {
  for (const n of ["book_left", "book_right"]) assertClose(json.nodes[indexOf(n)].translation ?? [0, 0, 0], BOOK_HINGE, 1e-4, n);
});

test("pc_door pivot sits on its hinge", () => assertClose(json.nodes[indexOf("pc_door")].translation ?? [0, 0, 0], PC_HINGE, 1e-4, "pc_door"));

test("monitor_screen bounds match MONITOR_SCREEN", () => assertBoxClose(worldBounds("monitor_screen"), MONITOR_SCREEN, 0.005));

test("phone_screen bounds match PHONE_SCREEN", () => assertBoxClose(worldBounds("phone_screen"), PHONE_SCREEN, 0.005));

test("glow materials carry the prefix", () => assert.ok(json.materials.some((m) => m.name?.startsWith(GLOW_PREFIX))));

test("room.glb was built from the committed room.json (rebuild with blender/build_room.py)", () => {
  const sha = createHash("sha256").update(readFileSync(new URL("../../blender/room.json", import.meta.url))).digest("hex");
  const decor = json.nodes.find((n) => n.name === "decor");
  assert.equal(decor?.extras?.room_json_sha256, sha);
});
