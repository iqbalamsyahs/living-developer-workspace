import type { PortfolioData } from "./portfolio";
import type { PcPart } from "./pc.ts";
import { phoneApps } from "./phone.ts";

export type Vec3 = [number, number, number];

export type RoomId = "about" | "showcase" | "stack" | "experience" | "contact";

export const ROOM_ORDER: RoomId[] = ["about", "showcase", "stack", "experience", "contact"];

export const ROOM_LABELS: Record<RoomId, string> = {
  about: "About",
  showcase: "Projects",
  stack: "Stack",
  experience: "Experience",
  contact: "Contact",
};

export type Material = "wood" | "fabric" | "plastic" | "metal" | "glass" | "ceramic";
export type Shape = "box" | "cylinder" | "sphere";
/** Tag for the Blender build: these boxes get an organic builder instead of a beveled box. */
export type Part = "mattress" | "pillow" | "blanket" | "cushion" | "curtain" | "shade" | "leaf" | "rug" | "slab" | "plate" | "fan";

/** A room object in three.js space (y up); `position` is the center, `size` the bounding box. */
export interface Box {
  position: Vec3;
  size: Vec3;
  color: string;
  glow?: boolean;
  mat?: Material;
  shape?: Shape;
  part?: Part;
  /** slab (lying flat) and plate (facing +x) only: corner radius. */
  radius?: number;
}

type BoxOpts = Pick<Box, "glow" | "mat" | "shape" | "part" | "radius">;

/**
 * Converts a design-spec sketch row `[x, y, z, w, d, h]` (x/y on the floor,
 * z up) into a centered three.js box (y up).
 */
export function fromSketch(x: number, y: number, z: number, w: number, d: number, h: number, color: string, opts?: BoxOpts): Box {
  return { position: [x + w / 2, z + h / 2, y + d / 2], size: [w, h, d], color, ...opts };
}

const GLOW: BoxOpts = { glow: true };
const WOOD: BoxOpts = { mat: "wood" };
const FABRIC: BoxOpts = { mat: "fabric" };
const PLASTIC: BoxOpts = { mat: "plastic" };
const METAL: BoxOpts = { mat: "metal" };
const METAL_CYL: BoxOpts = { mat: "metal", shape: "cylinder" };
const LEAF: BoxOpts = { mat: "fabric", shape: "sphere", part: "leaf" };

const FLOOR_TONES = ["#6b4a3a", "#74513f", "#624334"];
const BOOK_COLORS = ["#8c3b3b", "#3d4a66", "#c9915a", "#4f6b5a", "#d8c9b8", "#6a4e7a", "#a8613f", "#2c2540"];
const BOOK_W = [0.06, 0.08, 0.05, 0.07, 0.09, 0.06, 0.05, 0.08];
const BOOK_H = [0.42, 0.38, 0.46, 0.4, 0.35, 0.44, 0.48, 0.39];

/**
 * Books packed from `start` to `end` along sketch x (or sketch y when `alongY`), standing on `z`.
 * `across` is where the row begins on the other floor axis; `seed` varies the pattern per shelf.
 */
export function bookRow(start: number, end: number, across: number, depth: number, z: number, scale: number, seed: number, alongY = false): Box[] {
  const out: Box[] = [];
  for (let p = start, i = seed; p + BOOK_W[i % 8] <= end; p += BOOK_W[i % 8], i++) {
    const w = BOOK_W[i % 8] - 0.006;
    const h = BOOK_H[(i * 3) % 8] * scale;
    const color = BOOK_COLORS[(i * 5) % 8];
    out.push(alongY ? fromSketch(across, p, z, depth, w, h, color, FABRIC) : fromSketch(p, across, z, w, depth, h, color, FABRIC));
  }
  return out;
}

function legs(x0: number, y0: number, x1: number, y1: number, s: number, z: number, h: number, color: string, opts: BoxOpts): Box[] {
  return [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => fromSketch(x, y, z, s, s, h, color, opts));
}

const KEY = 0.062;
const keyAt = (col: number, row: number, cols = 1, color = "#2b2b31") =>
  fromSketch(1.745 + col * KEY, 0.8 + row * KEY, 1.145, cols * KEY - 0.01, 0.052, 0.018, color, PLASTIC);

/** Non-clickable furniture: room shell, window, desk, keyboard, mouse, chair, rug, wall shelf, poster, bed, plant. */
export const DECOR: Box[] = [
  // Room shell
  fromSketch(0, 0, -0.2, 6, 6, 0.19, "#2a1d17"), // subfloor (shows in plank gaps)
  ...Array.from({ length: 12 }, (_, i) => fromSketch(i * 0.5, 0, -0.01, 0.494, 6, 0.01, FLOOR_TONES[i % 3], WOOD)), // floor planks
  fromSketch(-0.2, 0, 0, 0.2, 6, 4, "#3b3050"), // left wall
  fromSketch(0, -0.2, 0, 6, 0.2, 4, "#453a5c"), // back wall
  fromSketch(0, 0, 0, 0.03, 6, 0.12, "#2a2238"), // baseboard (left)
  fromSketch(0, 0, 0, 6, 0.03, 0.12, "#2a2238"), // baseboard (back)

  // Window
  fromSketch(1.25, 0, 1.95, 1.9, 0.02, 1.3, "#3d5a9e", GLOW), // glass
  fromSketch(1.2, 0, 3.25, 2, 0.06, 0.05, "#2a2238", WOOD), // frame top
  fromSketch(1.2, 0, 1.9, 0.05, 0.06, 1.4, "#2a2238", WOOD), // frame left
  fromSketch(3.15, 0, 1.9, 0.05, 0.06, 1.4, "#2a2238", WOOD), // frame right
  fromSketch(2.175, 0, 1.9, 0.05, 0.05, 1.4, "#2a2238", WOOD), // mullion
  fromSketch(1.2, 0, 2.58, 2, 0.05, 0.04, "#2a2238", WOOD), // transom
  fromSketch(1.12, 0, 1.86, 2.16, 0.12, 0.05, "#3a2f48", WOOD), // sill
  fromSketch(0.85, 0.08, 3.5, 2.7, 0.03, 0.03, "#8d8f96", METAL), // curtain rod
  fromSketch(0.92, 0.05, 1.4, 0.28, 0.1, 2.1, "#5a4a72", { mat: "fabric", part: "curtain" }), // curtain (left)
  fromSketch(3.2, 0.05, 1.4, 0.28, 0.1, 2.1, "#5a4a72", { mat: "fabric", part: "curtain" }), // curtain (right)

  // Wall shelf
  fromSketch(0, 1.6, 2.3, 0.35, 1.4, 0.04, "#a9744f", WOOD),
  ...bookRow(1.65, 2.6, 0.04, 0.26, 2.34, 0.5, 2, true),
  fromSketch(0.08, 2.75, 2.34, 0.16, 0.16, 0.14, "#4f8a5b", LEAF), // small succulent

  // Poster
  fromSketch(0, 4.0, 2.0, 0.04, 1.2, 1.4, "#1c1a22", WOOD), // frame
  fromSketch(0.04, 4.06, 2.06, 0.005, 1.08, 1.28, "#e0a458"), // print sky
  fromSketch(0.045, 4.5, 2.85, 0.005, 0.3, 0.3, "#fff1c9"), // sun
  fromSketch(0.045, 4.06, 2.36, 0.005, 1.08, 0.14, "#b5544d"), // hills
  fromSketch(0.045, 4.06, 2.06, 0.005, 1.08, 0.3, "#3d4a66"), // sea

  // Desk
  fromSketch(0.8, 0.2, 1.04, 2.8, 1.2, 0.08, "#a9744f", WOOD), // top
  ...legs(0.86, 0.26, 3.49, 1.29, 0.05, 0, 1.04, "#2b2b31", METAL),
  fromSketch(0.86, 0.26, 0.94, 2.68, 0.03, 0.1, "#2b2b31", METAL), // back rail

  // Mug
  fromSketch(1.42, 0.7, 1.12, 0.09, 0.09, 0.11, "#d8c9b8", { mat: "ceramic", shape: "cylinder" }),
  fromSketch(1.43, 0.71, 1.225, 0.07, 0.07, 0.006, "#3a2418", { shape: "cylinder" }), // coffee

  // Keyboard
  fromSketch(1.72, 0.78, 1.12, 0.9, 0.28, 0.025, "#1d1d22", PLASTIC), // case
  ...Array.from({ length: 3 * 14 }, (_, i) => keyAt(i % 14, Math.floor(i / 14), 1, i === 14 ? "#e0a458" : undefined)), // letter rows
  ...[0, 1, 2, 3, 10, 11, 12, 13].map((c) => keyAt(c, 3)), // modifiers
  keyAt(4, 3, 6), // spacebar

  // Mouse
  fromSketch(2.7, 0.78, 1.12, 0.28, 0.3, 0.004, "#232030", FABRIC), // pad
  fromSketch(2.8, 0.88, 1.124, 0.08, 0.12, 0.03, "#1d1d22", PLASTIC), // body
  fromSketch(2.835, 0.89, 1.154, 0.01, 0.025, 0.004, "#b48cff", GLOW), // scroll wheel

  // Chair
  fromSketch(1.9, 1.7, 0.45, 0.8, 0.8, 0.1, "#3d4a66", FABRIC), // seat
  fromSketch(1.95, 2.38, 0.65, 0.7, 0.1, 0.75, "#3d4a66", FABRIC), // backrest
  fromSketch(2.27, 2.44, 0.5, 0.06, 0.06, 0.2, "#2b2b31", METAL), // back support
  fromSketch(2.27, 2.07, 0.1, 0.06, 0.06, 0.35, "#8d8f96", METAL_CYL), // gas lift
  fromSketch(1.95, 2.07, 0.06, 0.7, 0.06, 0.04, "#2b2b31", PLASTIC), // base (x)
  fromSketch(2.27, 1.75, 0.06, 0.06, 0.7, 0.04, "#2b2b31", PLASTIC), // base (y)
  ...[[1.93, 2.08], [2.63, 2.08], [2.28, 1.73], [2.28, 2.43]].map(([x, y]) =>
    fromSketch(x, y, 0, 0.05, 0.05, 0.06, "#1d1d22", { mat: "plastic", shape: "cylinder" }),
  ), // casters
  ...[1.86, 2.68].flatMap((x) => [
    fromSketch(x, 1.85, 0.75, 0.06, 0.45, 0.04, "#1d1d22", PLASTIC), // armrest
    fromSketch(x + 0.01, 2.05, 0.55, 0.04, 0.04, 0.2, "#2b2b31", METAL), // armrest post
  ]),

  // Rug
  fromSketch(3.2, 2.6, 0, 2.2, 2.6, 0.02, "#7a5c8a", { mat: "fabric", part: "rug" }),
  fromSketch(3.35, 2.75, 0, 1.9, 2.3, 0.022, "#6a4e7a", { mat: "fabric", part: "rug" }), // inner border

  // Bed
  fromSketch(0.2, 3.2, 0.12, 2, 2.6, 0.25, "#4a3a33", WOOD), // frame
  ...legs(0.24, 3.24, 2.08, 5.68, 0.08, 0, 0.12, "#3a2d27", WOOD),
  fromSketch(0.2, 3.1, 0, 2, 0.1, 1.0, "#4a3a33", WOOD), // headboard
  fromSketch(0.3, 3.2, 0.45, 1.8, 0.03, 0.45, "#5a4a72", { mat: "fabric", part: "cushion" }), // headboard cushion
  fromSketch(0.25, 3.22, 0.37, 1.9, 2.53, 0.2, "#d8c9b8", { mat: "fabric", part: "mattress" }), // mattress
  fromSketch(0.32, 3.3, 0.57, 0.8, 0.45, 0.1, "#ece2d4", { mat: "fabric", part: "pillow" }), // pillow
  fromSketch(1.28, 3.3, 0.57, 0.8, 0.45, 0.1, "#ece2d4", { mat: "fabric", part: "pillow" }), // pillow
  fromSketch(0.22, 4.0, 0.57, 1.96, 1.78, 0.06, "#b5544d", { mat: "fabric", part: "blanket" }), // blanket
  fromSketch(0.22, 3.9, 0.57, 1.96, 0.2, 0.08, "#c9665e", { mat: "fabric", part: "blanket" }), // blanket fold

  // Plant
  fromSketch(5.25, 5.15, 0, 0.5, 0.5, 0.4, "#a8613f", { mat: "ceramic", shape: "cylinder" }), // pot
  fromSketch(5.28, 5.18, 0.4, 0.44, 0.44, 0.01, "#3a2a20", { shape: "cylinder" }), // soil
  fromSketch(5.2, 5.1, 0.45, 0.6, 0.6, 0.55, "#4f8a5b", LEAF),
  fromSketch(5.1, 5.25, 0.7, 0.45, 0.45, 0.5, "#5c9a67", LEAF),
  fromSketch(5.35, 5.05, 0.8, 0.4, 0.4, 0.45, "#447a50", LEAF),
];

export interface CameraPose {
  position: Vec3;
  target: Vec3;
}

function cameraFor(target: Vec3, offset: Vec3): CameraPose {
  return { position: [target[0] + offset[0], target[1] + offset[1], target[2] + offset[2]], target };
}

export const CAMERA_FOV = 35;

/** The desk lamp: its own node, clicked to switch it. Its light is baked; room-lamp-off.webp is the room baked without it. */
export const LAMP_SHADE = "#ffcf7a";
export const LAMP: Box[] = [
  fromSketch(0.97, 0.47, 1.12, 0.2, 0.2, 0.03, "#2c2540", METAL_CYL), // base
  fromSketch(1.0575, 0.5575, 1.15, 0.025, 0.025, 0.42, "#2c2540", METAL_CYL), // stem
  fromSketch(0.93, 0.43, 1.55, 0.28, 0.28, 0.16, LAMP_SHADE, { glow: true, shape: "cylinder", part: "shade" }), // shade
];
export const ROOM_LAMP_OFF = "/models/room-lamp-off.webp";

/** The Blender-built room (see blender/build_room.py). Glow materials are named `glow_<hex>`. */
export const ROOM_GLB = "/models/room.glb";
export const GLOW_PREFIX = "glow_";

export const MONITOR_SCREEN = fromSketch(1.62, 0.44, 1.5, 1.16, 0.025, 0.62, "#16302b", GLOW);
// [indent, width] of each fake code line, top to bottom.
const CODE_LINES: [number, number][] = [[0, 0.42], [0.06, 0.6], [0.12, 0.34], [0.12, 0.52], [0.06, 0.2], [0, 0.12], [0, 0.48], [0.06, 0.38]];
const bookshelfCenter: Vec3 = [5.2, 1.3, 0.45];

// The PC stands square to the room. Opening, it turns about PC_CENTER, so that the camera in front of its glass clears the bookshelf.
export const PC_CENTER: Vec3 = [3.26, 1.53, 0.775];
export const PC_YAW = -Math.PI / 12;
/** A point given from the PC's centre, once it has turned. */
const inPc = (dx: number, dy: number, dz: number): Vec3 => [
  PC_CENTER[0] + dx * Math.cos(PC_YAW) + dz * Math.sin(PC_YAW),
  PC_CENTER[1] + dy,
  PC_CENTER[2] - dx * Math.sin(PC_YAW) + dz * Math.cos(PC_YAW),
];
/** The desk around the PC as baked with the PC turned (bake_pc_ground in blender/build_room.py, which repeats these numbers). */
export const PC_GROUND = { map: "/models/pc-ground.webp", mapOff: "/models/pc-ground-lamp-off.webp", x0: 2.6, z0: 0.22, x1: 3.58, z1: 1.38, y: 1.1205 };
/** The casing's open side, once it has turned. */
export const PC_OPENING = { center: inPc(0.19, 0, 0), w: 0.81, h: 0.78 };
/** The glass swings open on its rear edge; here as the PC stands square. */
export const PC_HINGE: Vec3 = [PC_CENTER[0] + 0.194, PC_CENTER[1], PC_CENTER[2] - 0.425];
export const PC_DOOR: Box[] = [fromSketch(3.452, 0.35, 1.12, 0.004, 0.85, 0.82, "#8fa3d9", GLOW)];

/** Something inside the casing, centred at (u, v) from the opening's bottom left as seen through the glass; `x` is its back, `t` its thickness. */
const inCase = (u: number, v: number, w: number, h: number, x: number, t: number, color: string, opts?: BoxOpts) =>
  fromSketch(x, 1.18 - u - w / 2, 1.14 + v - h / 2, t, w, h, color, opts);
const disc = (u: number, v: number, d: number, x: number, t: number, color: string, opts?: BoxOpts) =>
  inCase(u, v, d, d, x, t, color, { ...opts, part: "plate", radius: d / 2 });

/** Surface of the motherboard. */
const BOARD = 3.106;
const RAM_U = [0.288, 0.316, 0.344, 0.372];
const GPU_FANS_U = [0.285, 0.44, 0.595];
const CASE_FANS_V = [0.305, 0.49, 0.675];

/** What fills the casing around the clickable components. */
const PC_INSIDES: Box[] = [
  inCase(0.42, 0.485, 0.64, 0.53, 3.094, 0.012, "#1f4a40", PLASTIC), // motherboard
  inCase(0.7, 0.61, 0.07, 0.25, BOARD, 0.1, "#3a3f4c", METAL), // rear ports' cover
  inCase(0.53, 0.722, 0.22, 0.035, BOARD, 0.06, "#6a7080", METAL), // heatsinks
  inCase(0.638, 0.61, 0.03, 0.16, BOARD, 0.06, "#6a7080", METAL),
  ...RAM_U.map((u) => inCase(u, 0.615, 0.022, 0.21, BOARD, 0.008, "#15171d", PLASTIC)), // memory slots
  inCase(0.53, 0.47, 0.21, 0.042, BOARD, 0.004, "#15171d", PLASTIC), // SSD slot
  inCase(0.115, 0.47, 0.022, 0.11, BOARD, 0.03, "#15171d", PLASTIC), // power connector
  inCase(0.44, 0.3, 0.34, 0.03, BOARD, 0.16, "#15171d", PLASTIC), // graphics card bracket
  inCase(0.405, 0.1, 0.81, 0.2, 3.094, 0.33, "#2a2e38", METAL), // power supply cover
  ...Array.from({ length: 14 }, (_, i) => inCase(0.08 + i * 0.05, 0.168, 0.03, 0.008, 3.424, 0.002, "#0a0a0d", PLASTIC)), // its vents
  inCase(0.785, 0.6, 0.04, 0.17, 3.16, 0.2, "#22252e", PLASTIC), // rear fan
  inCase(0.785, 0.6, 0.012, 0.16, 3.36, 0.004, "#b48cff", GLOW),
  inCase(0.405, 0.77, 0.7, 0.008, 3.4, 0.012, "#b48cff", GLOW), // light strip
];

/** The components that open a group of skills. Each is a node of its own, so it can light up and slide out alone. */
export const PC_PARTS: Record<PcPart, Box[]> = {
  cpu: [
    inCase(0.53, 0.61, 0.15, 0.15, BOARD, 0.02, "#4a4f5c", METAL), // mount
    disc(0.53, 0.61, 0.138, 3.126, 0.07, "#22252e", PLASTIC), // water block
    disc(0.53, 0.61, 0.126, 3.196, 0.003, "#6fd6c8", GLOW), // ring
    disc(0.53, 0.61, 0.11, 3.199, 0.003, "#15171d", GLOW),
    inCase(0.53, 0.61, 0.034, 0.034, 3.202, 0.003, "#d3f5ef", GLOW), // logo
  ],
  gpu: [
    inCase(0.44, 0.32, 0.5, 0.165, 3.27, 0.06, "#5a6070", METAL), // shroud
    inCase(0.44, 0.32, 0.49, 0.155, 3.33, 0.006, "#2a2e38", PLASTIC),
    ...GPU_FANS_U.flatMap((u) => [
      disc(u, 0.32, 0.14, 3.336, 0.004, "#0e0f13", PLASTIC),
      inCase(u, 0.32, 0.13, 0.13, 3.34, 0.004, "#6a7080", { mat: "plastic", part: "fan" }), // blades
      disc(u, 0.32, 0.048, 3.345, 0.006, "#4a4f5c", METAL), // hub
      disc(u, 0.32, 0.022, 3.351, 0.002, "#9be7c4", GLOW),
    ]),
    inCase(0.44, 0.408, 0.5, 0.01, 3.27, 0.068, "#9be7c4", GLOW), // light bar
  ],
  npu: [
    inCase(0.18, 0.61, 0.134, 0.134, BOARD, 0.012, "#4a3d73", PLASTIC),
    ...[-0.045, -0.015, 0.015, 0.045].flatMap((o) => [
      inCase(0.18 + o, 0.61, 0.006, 0.118, BOARD + 0.012, 0.002, "#8f6fd6", GLOW), // traces
      inCase(0.18, 0.61 + o, 0.118, 0.006, BOARD + 0.012, 0.002, "#8f6fd6", GLOW),
    ]),
    inCase(0.18, 0.61, 0.094, 0.094, BOARD + 0.012, 0.024, "#7a5fb0", METAL),
    inCase(0.18, 0.61, 0.046, 0.046, BOARD + 0.036, 0.004, "#e2d2ff", GLOW), // core
  ],
  ram: RAM_U.flatMap((u) => [
    inCase(u, 0.615, 0.018, 0.19, BOARD, 0.07, "#4a5f8f", METAL),
    inCase(u, 0.615, 0.018, 0.186, BOARD + 0.07, 0.01, "#9fb8ff", GLOW), // light
  ]),
  ssd: [
    inCase(0.53, 0.47, 0.2, 0.034, BOARD, 0.016, "#9a9da4", METAL),
    ...Array.from({ length: 7 }, (_, i) => inCase(0.45 + i * 0.02, 0.47, 0.006, 0.028, BOARD + 0.016, 0.006, "#b9bcc4", METAL)), // fins
    inCase(0.615, 0.47, 0.014, 0.014, BOARD + 0.016, 0.003, "#7cf0a8", GLOW),
  ],
  fan: CASE_FANS_V.flatMap((v) => [
    inCase(0.045, v, 0.05, 0.165, 3.14, 0.25, "#2a2e38", PLASTIC),
    inCase(0.045, v, 0.016, 0.15, 3.39, 0.004, "#6f8fd6", GLOW),
  ]),
};

/** Where each component shows through the opening: centre and size as `inCase`, and how far its face is behind the opening. */
export const PC_ZONES: Record<PcPart, { u: number; v: number; w: number; h: number; depth: number }> = {
  cpu: { u: 0.53, v: 0.61, w: 0.15, h: 0.15, depth: 0.25 },
  gpu: { u: 0.44, v: 0.325, w: 0.5, h: 0.175, depth: 0.11 },
  npu: { u: 0.18, v: 0.61, w: 0.134, h: 0.134, depth: 0.31 },
  ram: { u: 0.33, v: 0.615, w: 0.11, h: 0.19, depth: 0.265 },
  ssd: { u: 0.53, v: 0.47, w: 0.2, h: 0.04, depth: 0.32 },
  fan: { u: 0.045, v: 0.49, w: 0.05, h: 0.54, depth: 0.06 },
};

/**
 * Where a component shows on the open casing drawn `height` px tall in a window `vh` px tall: its centre and size in px,
 * from the opening's centre (down is positive). What sits deeper looks smaller and nearer the middle.
 */
export function pcZone(part: PcPart, height: number, vh: number) {
  const { u, v, w, h, depth } = PC_ZONES[part];
  const px = height / PC_OPENING.h;
  const d = vh / 2 / px / Math.tan((CAMERA_FOV * Math.PI) / 360);
  const s = (px * d) / (d + depth);
  return { x: (u - PC_OPENING.w / 2) * s, y: (PC_OPENING.h / 2 - v) * s, width: w * s, height: h * s };
}

const badgeRail = fromSketch(0, 3.12, 2.74, 0.03, 0.76, 0.07, "#a9744f", WOOD);

/** The badge's strip and lanyard are modelled in this colour; the scene gives each badge its own. */
export const BADGE_TINT = "#ffb86b";
const plate = (radius: number): BoxOpts => ({ glow: true, part: "plate", radius });
/** One ID badge hanging from the middle of the rail, its card first: the scene clones it per job. Unlit like the phone, so the scene dims it on the wall. */
export const BADGE: Box[] = [
  fromSketch(0.05, 3.39, 2.08, 0.012, 0.22, 0.34, "#4a4260", plate(0.018)), // card
  fromSketch(0.062, 3.394, 2.084, 0.001, 0.212, 0.332, "#1a1626", plate(0.014)), // face
  fromSketch(0.063, 3.394, 2.341, 0.001, 0.212, 0.07, BADGE_TINT, GLOW), // strip
  fromSketch(0.063, 3.465, 2.225, 0.001, 0.07, 0.09, "#a99fb5", GLOW), // photo
  fromSketch(0.063, 3.44, 2.18, 0.001, 0.12, 0.012, "#8a7fa0", GLOW), // name line
  fromSketch(0.063, 3.455, 2.15, 0.001, 0.09, 0.01, "#5a4f75", GLOW), // role line
  fromSketch(0.05, 3.485, 2.415, 0.014, 0.03, 0.03, "#8d8f96", GLOW), // clip
  fromSketch(0.033, 3.478, 2.44, 0.008, 0.014, 0.38, BADGE_TINT, GLOW), // lanyard, front
  fromSketch(0.033, 3.508, 2.44, 0.008, 0.014, 0.38, BADGE_TINT, GLOW), // lanyard, front
  fromSketch(0.002, 3.478, 2.812, 0.039, 0.044, 0.006, BADGE_TINT, GLOW), // lanyard, over the rail
];
/** The spine of the book that opens About, where both its halves hinge. */
export const BOOK_HINGE: Vec3 = [5.54, 1.526, 0.66];
export const BOOK_PAGE = { w: 0.34, h: 0.46 };
/** Half of the book standing closed on the shelf, spine to the room: sketch rows from the gap between the pages (0) out to the cover. */
const bookHalf = (side: 1 | -1): Box[] => {
  const at = (from: number, y: number, z: number, w: number, d: number, h: number, color: string) =>
    fromSketch(side === 1 ? BOOK_HINGE[0] + from : BOOK_HINGE[0] - from - w, y, z, w, d, h, color, GLOW);
  return [
    at(0, 0.32, 1.296, 0.001, BOOK_PAGE.w, BOOK_PAGE.h, "#1a1626"), // page
    at(0.001, 0.32, 1.296, 0.029, BOOK_PAGE.w, BOOK_PAGE.h, "#d8c9b8"), // page block
    at(0.03, 0.298, 1.28, 0.01, 0.362, 0.492, "#c9803a"), // cover; its rim frames the open pages
    // No taller than the pages, which hide it once open; the halves overlap so that no seam shows.
    at(-0.002, 0.66, 1.296, 0.036, 0.01, BOOK_PAGE.h, "#ffb86b"), // spine
    ...[1.36, 1.64].map((z) => at(-0.002, 0.668, z, 0.036, 0.005, 0.03, "#8a5526")), // bands
  ];
};
/** Unlit like the phone and the badges; the front cover opens to the reader's left. */
export const BOOK = { book_left: bookHalf(1), book_right: bookHalf(-1) };
// The whole phone is unlit (glow): it is held up to the camera, where baked lamp light would tint it.
const slab = (radius: number): BoxOpts => ({ glow: true, part: "slab", radius });
export const PHONE_BODY = fromSketch(1.26, 1.0, 1.12, 0.16, 0.325, 0.013, "#2b2b31", slab(0.022));
export const PHONE_SCREEN = fromSketch(1.266, 1.006, 1.134, 0.148, 0.313, 0.002, "#1f2c4a", slab(0.016));

/** The monitor and the PC have no fixed pose: theirs follow the viewport (monitorListPose, screenFacingPose, pcPose). */
export const OBJECTS: Record<"showcase" | "stack", { boxes: Box[] }> & Record<Exclude<RoomId, "showcase" | "stack">, { boxes: Box[]; camera: CameraPose }> = {
  about: {
    boxes: [
      fromSketch(4.6, 0.2, 0, 0.05, 0.5, 2.6, "#8a5e41", WOOD), // side
      fromSketch(5.75, 0.2, 0, 0.05, 0.5, 2.6, "#8a5e41", WOOD), // side
      fromSketch(4.65, 0.2, 0, 1.1, 0.03, 2.6, "#6b4a3a", WOOD), // back
      fromSketch(4.65, 0.2, 2.55, 1.1, 0.5, 0.05, "#8a5e41", WOOD), // top
      ...[0, 0.62, 1.24, 1.86].map((z) => fromSketch(4.65, 0.23, z, 1.1, 0.47, z === 0 ? 0.08 : 0.04, "#8a5e41", WOOD)), // shelves
      ...[0.08, 0.66, 1.28, 1.9].flatMap((z, s) => bookRow(4.67, 5.72 - s * 0.12, 0.26, 0.36, z, 1, s * 3)), // books
    ],
    camera: cameraFor(bookshelfCenter, [3.2, 1.3, 4.1]),
  },
  showcase: {
    boxes: [
      fromSketch(1.95, 0.2, 1.12, 0.5, 0.3, 0.025, "#9a9da4", METAL), // stand base
      fromSketch(2.16, 0.24, 1.14, 0.08, 0.05, 0.62, "#9a9da4", METAL), // stand neck
      fromSketch(1.85, 0.29, 1.62, 0.7, 0.09, 0.42, "#1c1c22", PLASTIC), // rear housing
      fromSketch(1.58, 0.38, 1.44, 1.24, 0.065, 0.73, "#141418", PLASTIC), // bezel
      MONITOR_SCREEN,
      fromSketch(1.66, 0.4651, 2.05, 0.04, 0.004, 0.03, "#ff7a6b", GLOW), // editor tab dot
      fromSketch(1.72, 0.4651, 2.05, 0.22, 0.004, 0.03, "#2f5a50", GLOW), // editor tab
      ...CODE_LINES.map(([indent, w], i) =>
        fromSketch(1.7 + indent, 0.4651, 1.98 - i * 0.055, w, 0.004, 0.018, i % 3 === 1 ? "#e0a458" : "#9be7c4", GLOW),
      ), // code lines
      fromSketch(2.58, 0.4451, 1.462, 0.025, 0.004, 0.012, "#7cf0a8", GLOW), // power LED
    ],
  },
  stack: {
    boxes: [
      fromSketch(3.07, 0.35, 1.12, 0.02, 0.85, 0.82, "#3a3d47", PLASTIC), // far side
      fromSketch(3.07, 0.35, 1.92, 0.38, 0.85, 0.02, "#3a3d47", PLASTIC), // roof
      fromSketch(3.07, 0.35, 1.12, 0.38, 0.85, 0.02, "#3a3d47", PLASTIC), // floor
      fromSketch(3.07, 0.35, 1.12, 0.38, 0.02, 0.82, "#3a3d47", PLASTIC), // rear
      fromSketch(3.07, 1.18, 1.12, 0.38, 0.02, 0.82, "#3a3d47", PLASTIC), // front
      fromSketch(3.09, 0.37, 1.14, 0.004, 0.81, 0.78, "#15161c", PLASTIC), // dark lining
      fromSketch(3.09, 0.37, 1.14, 0.35, 0.004, 0.78, "#15161c", PLASTIC),
      fromSketch(3.09, 1.176, 1.14, 0.35, 0.004, 0.78, "#15161c", PLASTIC),
      fromSketch(3.09, 0.37, 1.14, 0.35, 0.81, 0.004, "#15161c", PLASTIC),
      fromSketch(3.09, 0.37, 1.916, 0.35, 0.81, 0.004, "#15161c", PLASTIC),
      ...PC_INSIDES,
      fromSketch(3.09, 1.2, 1.14, 0.34, 0.01, 0.78, "#2a2c34", PLASTIC), // front panel
      ...Array.from({ length: 6 }, (_, i) => fromSketch(3.14, 1.21, 1.3 + i * 0.07, 0.24, 0.003, 0.02, "#0a0a0d", PLASTIC)), // vents
      fromSketch(3.24, 1.21, 1.86, 0.04, 0.006, 0.03, "#7cf0a8", GLOW), // power button
      fromSketch(3.15, 1.21, 1.8, 0.04, 0.004, 0.015, "#050506"), // USB
      fromSketch(3.33, 1.21, 1.8, 0.04, 0.004, 0.015, "#050506"), // USB
    ],
  },
  experience: {
    boxes: [badgeRail],
    camera: cameraFor([0, 2.3, 2.45], [3.7, 0.2, 0.7]),
  },
  contact: {
    boxes: [
      PHONE_BODY,
      fromSketch(1.262, 1.002, 1.133, 0.156, 0.321, 0.001, "#08080b", slab(0.02)), // black face
      PHONE_SCREEN,
      fromSketch(1.4195, 1.09, 1.123, 0.003, 0.045, 0.006, "#3a3d47", GLOW), // power button
      fromSketch(1.2575, 1.07, 1.123, 0.003, 0.03, 0.006, "#3a3d47", GLOW), // volume up
      fromSketch(1.2575, 1.107, 1.123, 0.003, 0.03, 0.006, "#3a3d47", GLOW), // volume down
      fromSketch(1.268, 1.01, 1.117, 0.056, 0.03, 0.003, "#3a3d47", slab(0.012)), // camera bump, sunk in the desk at rest
      fromSketch(1.274, 1.016, 1.116, 0.018, 0.018, 0.001, "#141418", { glow: true, shape: "cylinder" }), // lens
      fromSketch(1.3, 1.016, 1.116, 0.018, 0.018, 0.001, "#141418", { glow: true, shape: "cylinder" }), // lens
    ],
    camera: cameraFor(PHONE_BODY.position, [2.0, 1.5, 2.5]),
  },
};

/** Distance at which a w×h rect, facing the camera, fills `fill` of the limiting viewport axis. */
export function fitDistance(w: number, h: number, fovDeg: number, aspect: number, fill: number): number {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  return Math.max(h / 2 / (t * fill), w / 2 / (t * aspect * fill));
}

/**
 * Camera on the screen's front normal (+z), close enough that the screen fills `fill` of the
 * limiting viewport axis. `aspect` is viewport width / height.
 */
export function screenFacingPose(screen: Box, fovDeg: number, aspect: number, fill: number): CameraPose {
  const [w, h, depth] = screen.size;
  const d = fitDistance(w, h, fovDeg, aspect, fill);
  const [x, y, z] = screen.position;
  return { position: [x, y, z + depth / 2 + d], target: screen.position };
}

/** Camera straight in front of the PC's opening, close enough that it fills `fill` of the limiting viewport axis. */
export function pcPose(aspect: number, fill: number): CameraPose {
  const { center, w, h } = PC_OPENING;
  const d = fitDistance(w, h, CAMERA_FOV, aspect, fill);
  return { position: [center[0] + Math.cos(PC_YAW) * d, center[1], center[2] - Math.sin(PC_YAW) * d], target: center };
}

/** Height (px) at the top of the viewport that the HUD bar takes. */
const HUD_CLEARANCE = 72;

/**
 * Monitor pose for browsing the project list: head-on, with the camera lowered so the desk and keyboard
 * show under the screen. Lowered less the more the screen fills the view, and never so far that the screen slides
 * up under the HUD bar (`vh` is the viewport height in px).
 */
export function monitorListPose(aspect: number, fill: number, vh: number): CameraPose {
  const [w, h, depth] = MONITOR_SCREEN.size;
  const [x, y, z] = MONITOR_SCREEN.position;
  const d = fitDistance(w, h, CAMERA_FOV, Math.min(aspect, 16 / 9), fill);
  const viewH = 2 * d * Math.tan((CAMERA_FOV * Math.PI) / 360);
  const spareAbove = (viewH - h) / 2 - (HUD_CLEARANCE / vh) * viewH;
  const eye = y - Math.max(0, Math.min((0.23 * (0.86 - fill)) / 0.38, spareAbove));
  return { position: [x, eye, z + depth / 2 + d], target: [x, eye, z] };
}

/** Seconds a camera flight takes, and the short hop between the monitor's list and detail poses. */
export const FLIGHT_S = 1.1;
export const DETAIL_FLIGHT_S = 0.5;

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Seconds into a flight after a frame of `delta`. The first frame (`elapsed` null) also carries the time the canvas
 * idled before it, so it only starts the clock; the cap covers a tab hidden mid-flight.
 */
export function advanceFlight(elapsed: number | null, delta: number): number {
  return elapsed === null ? 0 : elapsed + Math.min(delta, 0.25);
}

export interface FlightClock {
  /** Seconds flown; null until the first frame. */
  elapsed: number | null;
  duration: number;
}

/** Advances a flight by one frame: `t` is the eased progress, 1 on arrival. */
export function stepFlight(clock: FlightClock, delta: number): { t: number; done: boolean } {
  clock.elapsed = advanceFlight(clock.elapsed, delta);
  const done = clock.elapsed >= clock.duration;
  return { t: done ? 1 : easeInOut(clock.elapsed / clock.duration), done };
}

export const OVERVIEW: CameraPose = { position: [13, 9.5, 13], target: [3, 1.2, 3] };

export const ORBIT_LIMITS = {
  minAzimuth: 0.2,
  maxAzimuth: Math.PI / 2 - 0.2,
  minPolar: 0.55,
  maxPolar: 1.25,
  minDistance: 7,
  maxDistance: 20,
};

/** Keeps an orbit target inside the room, away from walls and floor/ceiling. */
export function clampTarget([x, y, z]: Vec3): Vec3 {
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  return [clamp(x, 1, 5), clamp(y, 0.5, 2.5), clamp(z, 1, 5)];
}

/** Which room objects are clickable, given CMS content, in nav order. */
export function activeRoomIds(p: PortfolioData): RoomId[] {
  const about = p.items.about;
  const stack = p.items.stack;
  const contact = p.items.contact.contact;
  const active: Record<RoomId, boolean> = {
    about: about.body.length > 0 || !!about.philosophy || !!about.photo?.asset?._ref || p.journalEntries.length > 0,
    showcase: p.projects.length > 0,
    stack: !!stack.stack?.length,
    experience: !!about.experiences?.length,
    contact: phoneApps(contact, stack.services).length > 0,
  };
  return ROOM_ORDER.filter((id) => active[id]);
}
