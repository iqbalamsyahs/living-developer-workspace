"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { CanvasTexture, Color, type Group, type MeshBasicMaterial, type Object3D, Quaternion, SRGBColorSpace, type Texture, TextureLoader, Vector3 } from "three";
import { BADGE_ASPECT, BADGE_STRIPS, badgeOffset } from "@/lib/badges";
import { monitorFills, screenSize } from "@/lib/desktop";
import {
  BADGE,
  CAMERA_FOV,
  clampTarget,
  DETAIL_FLIGHT_S,
  FLIGHT_S,
  monitorListPose,
  MONITOR_SCREEN,
  OBJECTS,
  ORBIT_LIMITS,
  OVERVIEW,
  PC_OPENING,
  PC_YAW,
  pcPose,
  PHONE_BODY,
  PHONE_SCREEN,
  ROOM_LAMP_OFF,
  ROOM_ORDER,
  screenFacingPose,
  stepFlight,
  type FlightClock,
  type RoomId,
  type Vec3,
} from "@/lib/room";
import { pcSize, type PcPart } from "@/lib/pc";
import { BookRig, type BookRigProps } from "./BookRig";
import { PcRig, type PcRigProps } from "./PcRig";
import { cloneBadge, HOVER, setLamp, setLit, setTint, useRoomModel, type RoomModel } from "./useRoomModel";
import { heldSize } from "@/lib/held";
import { heldTransform, ScreenHtml, type ScreenHtmlProps, type Transform } from "./held";
import { BUZZ_EVERY_MS, BUZZ_FOR_MS, PHONE_ASPECT, phoneSize, shouldBuzz } from "@/lib/phone";

interface BadgesState {
  count: number;
  /** The badge lifted while the experience is open. */
  open: number;
  /** What each badge shows; null leaves them plain. */
  screens: ReactNode[] | null;
  /** A badge was clicked; the room object's own onSelect follows. */
  onPick: (i: number) => void;
}

interface PcState {
  /** What is laid over the open casing; null while it is closed. */
  screen: ReactNode;
  /** The component whose skills are showing. */
  picked: PcPart | null;
  /** The component pointed at. */
  hot: PcPart | null;
  /** The camera has arrived at the PC. */
  ready: boolean;
}

interface DesktopSceneProps {
  active: RoomId[];
  labels: Record<RoomId, string>;
  focus: RoomId | null;
  /** The monitor has a project open: the camera moves in to read it. */
  detail: boolean;
  /** What the monitor shows; null leaves its idle picture. */
  screen: ReactNode;
  /** What the phone shows; null leaves its idle picture. */
  phoneScreen: ReactNode;
  badges: BadgesState;
  /** What the book shows; null leaves its pages blank. */
  bookScreen: ReactNode;
  pc: PcState;
  onSelect: (id: RoomId) => void;
  onBackgroundClick: (e: MouseEvent) => void;
  /** Called when the WebGL context is lost so the page can fall back to Standard View. */
  onContextLost?: () => void;
  /** Jump to each pose instead of flying (prefers-reduced-motion). */
  reducedMotion?: boolean;
  /** Called when a camera flight ends, with the focus it arrived at. */
  onArrive?: (focus: RoomId | null) => void;
  /** Render only on demand (e.g. while the phone or an open project covers the view). */
  paused?: boolean;
  /** The phone was opened once this visit: it stops buzzing on the desk. */
  contactOpenedOnce?: boolean;
  /** Called once the room model has loaded and is on screen. */
  onReady?: () => void;
  lampOn: boolean;
  /** The lamp was clicked. */
  onToggleLamp: () => void;
}

type ControlsImpl = ElementRef<typeof OrbitControls>;

// Deferred cursor clear (rAF) makes over/out ordering-safe when moving straight
// from one object to another: the new over re-sets the flag before the clear runs.
let interactiveHovered = false;

interface PhoneProps {
  focus: RoomId | null;
  reducedMotion: boolean;
  buzz: boolean;
  /** Called once each time the phone reaches its target: true = held in front of the camera, false = back on the desk. */
  onArrive: (held: boolean) => void;
  /** What the phone shows; null leaves its idle picture. */
  screen: ReactNode;
  portal: RefObject<HTMLDivElement | null>;
}

const DESK = { position: new Vector3(...PHONE_BODY.position), quaternion: new Quaternion() };

const MONITOR_GLASS: Vec3 = [
  MONITOR_SCREEN.position[0],
  MONITOR_SCREEN.position[1],
  MONITOR_SCREEN.position[2] + MONITOR_SCREEN.size[2] / 2,
];

function MonitorHtml({ portal, children }: Pick<ScreenHtmlProps, "portal" | "children">) {
  const { width, height } = useThree((s) => s.size);
  return (
    <ScreenHtml portal={portal} position={MONITOR_GLASS} worldWidth={MONITOR_SCREEN.size[0]} layoutWidth={screenSize(width, height).width}>
      {children}
    </ScreenHtml>
  );
}

function PcHtml({ portal, ready, children }: Pick<ScreenHtmlProps, "portal" | "children"> & { ready: boolean }) {
  const { width, height } = useThree((s) => s.size);
  const size = pcSize(width, height);
  return (
    <ScreenHtml
      portal={portal}
      position={PC_OPENING.center}
      rotation={[0, Math.PI / 2 + PC_YAW, 0]}
      // Scaled by height, the side pcSize fits; pixel snapping leaves the width a hair off.
      worldWidth={(PC_OPENING.h * size.width) / size.height}
      layoutWidth={size.width}
      isFlat={() => ready}
    >
      {children}
    </ScreenHtml>
  );
}

/** Height of the phone's glass above its pivot, the centre of its body. */
const PHONE_GLASS_Y = PHONE_SCREEN.position[1] + PHONE_SCREEN.size[1] / 2 - PHONE_BODY.position[1];
/** How far something lifted swings up out of a straight line on its way to the hand. */
const LIFT_ARC = 0.12;

interface HeldFlight {
  rest: Transform;
  /** Where it goes while `held`; a new object whenever the viewport changes. */
  heldAt: Transform;
  held: boolean;
  reducedMotion: boolean;
  /** Called once per landing: true = held in front of the camera, false = back at rest. */
  onArrive: (held: boolean) => void;
}

/** Flies the group given `outer` between its resting place and the hand, in step with the camera; `flying` while on the way. */
function useHeldFlight({ rest, heldAt, held, reducedMotion, onArrive }: HeldFlight) {
  const outer = useRef<Group>(null);
  const target = held ? heldAt : rest;
  const last = useRef({ target: rest, held: false });
  const flight = useRef<{ from: Transform; to: Transform; clock: FlightClock } | null>(null);
  const flying = useRef(false);
  const onArriveRef = useRef(onArrive);
  useLayoutEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  useFrame(({ invalidate }, delta) => {
    const g = outer.current;
    if (!g) return;
    if (target !== last.current.target) {
      // Only the viewport changed: keep a running flight on course, otherwise follow at once.
      const resized = held === last.current.held;
      if (resized && flight.current) flight.current.to = target;
      else {
        const from = { position: g.position.clone(), quaternion: g.quaternion.clone() };
        flight.current = { from, to: target, clock: { elapsed: null, duration: resized || reducedMotion ? 0 : FLIGHT_S } };
      }
      last.current = { target, held };
    }

    const f = flight.current;
    flying.current = f !== null;
    if (!f) return;
    const { t, done } = stepFlight(f.clock, delta);
    g.position.lerpVectors(f.from.position, f.to.position, t);
    g.quaternion.slerpQuaternions(f.from.quaternion, f.to.quaternion, t);
    if (done) {
      flight.current = null;
      flying.current = false;
      onArriveRef.current(held);
    } else {
      g.position.y += LIFT_ARC * Math.sin(Math.PI * t);
    }
    // Also on arrival: the screen's HTML follows one frame behind.
    invalidate();
  });

  return { outer, flying };
}

/** The phone, lifted off the desk while it is open; buzzes there to draw a click. */
function PhoneRig({ node, lit, focus, reducedMotion, buzz, onArrive, screen, portal }: PhoneProps & { node: Object3D; lit: boolean }) {
  const { width, height } = useThree((s) => s.size);
  const size = phoneSize(width, height);
  const held = focus === "contact";
  const heldAt = useMemo(() => {
    const h = PHONE_SCREEN.size[2];
    return heldTransform(OBJECTS.contact.camera, [PHONE_ASPECT * h, h], PHONE_GLASS_Y, "y", phoneSize(width, height).fill, width / height);
  }, [width, height]);
  const { outer, flying } = useHeldFlight({ rest: DESK, heldAt, held, reducedMotion, onArrive });
  const [buzzing, setBuzzing] = useState(false);

  useFrame(({ clock }) => {
    const g = outer.current;
    if (!g) return;
    if (flying.current) {
      // Picked up mid-buzz: drop the buzz glow.
      if (buzzing) setBuzzing(false);
      return;
    }

    // Buzz only while resting on the desk.
    const phase = (clock.elapsedTime * 1000) % BUZZ_EVERY_MS;
    const now = buzz && !held && phase > BUZZ_EVERY_MS - BUZZ_FOR_MS;
    if (now) {
      const t = clock.elapsedTime;
      g.rotation.set(Math.sin(t * 90) * 0.035, 0, Math.sin(t * 110) * 0.045);
    } else if (buzzing) {
      g.quaternion.copy(DESK.quaternion);
    }
    if (now !== buzzing) setBuzzing(now);
  });

  const glowing = lit || buzzing;
  useEffect(() => setLit(node, glowing), [node, glowing]);

  return (
    <group ref={outer} position={PHONE_BODY.position}>
      <primitive object={node} />
      {screen && (
        <ScreenHtml
          portal={portal}
          position={[0, PHONE_GLASS_Y, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          // Scaled by height, the side heldPhone fits; pixel snapping leaves the width a hair off.
          worldWidth={(PHONE_SCREEN.size[2] * size.width) / size.height}
          layoutWidth={size.width}
          isFlat={() => held && !flying.current}
        >
          {screen}
        </ScreenHtml>
      )}
    </group>
  );
}

interface BadgesProps extends BadgesState {
  template: Object3D;
  focus: RoomId | null;
  reducedMotion: boolean;
  onArrive: (held: boolean) => void;
  portal: RefObject<HTMLDivElement | null>;
}

const BADGE_CARD = BADGE[0];
/** Height of the badge's printed face over its pivot, the centre of its card; clears the strip and photo. */
const BADGE_FACE_X = 0.009;

/** The room's light where the badges hang: dim, warm from the lamp. */
const WALL_LIGHT = new Color(0.4, 0.28, 0.22);
const FULL_LIGHT = new Color(1, 1, 1);
const SHADOW_OPACITY = 0.6;
/** The shadow's plane, in m: the card and its lanyard with room for the blur, drawn around the card's centre. */
const SHADOW = { w: 0.4, h: 0.98, below: 0.26 };

let shadowTexture: CanvasTexture | null = null;
/** A badge's soft shadow, drawn once. */
function badgeShadow(): CanvasTexture {
  if (shadowTexture) return shadowTexture;
  const px = 256;
  const canvas = document.createElement("canvas");
  canvas.width = SHADOW.w * px;
  canvas.height = SHADOW.h * px;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.shadowColor = "#000";
    // Drawn out of sight, so only the blurred shadow lands on the canvas.
    ctx.shadowOffsetX = canvas.width * 2;
    const box = (z: number, y: number, w: number, h: number) =>
      ctx.fillRect((SHADOW.w / 2 + z - w / 2) * px - canvas.width * 2, (SHADOW.h - SHADOW.below - y - h / 2) * px, w * px, h * px);
    const [, h, w] = BADGE_CARD.size;
    ctx.shadowBlur = 16;
    box(0, 0, w, h);
    ctx.shadowBlur = 5;
    for (const z of [-0.015, 0.015]) box(z, 0.38, 0.014, 0.4);
  }
  return (shadowTexture = new CanvasTexture(canvas));
}

/** One ID badge: hangs from the rail, lifted while it is the open one. */
function BadgeRig({ index, lit, template, count, open, screens, focus, reducedMotion, onPick, onArrive, portal }: BadgesProps & { index: number; lit: boolean }) {
  const node = useMemo(() => cloneBadge(template, BADGE_STRIPS[index % BADGE_STRIPS.length]), [template, index]);
  const { width, height } = useThree((s) => s.size);
  const size = heldSize(width, height, BADGE_ASPECT);
  const held = focus === "experience" && open === index;
  const rest = useMemo(() => {
    const [x, y, z] = BADGE_CARD.position;
    // Seen from inside the room the rail runs right towards −z. Each hangs a little in front of the last, for when they overlap.
    return { position: new Vector3(x + 0.016 * index, y, z - badgeOffset(index, count)), quaternion: new Quaternion() };
  }, [index, count]);
  const heldAt = useMemo(() => {
    const [, h, w] = BADGE_CARD.size;
    return heldTransform(OBJECTS.experience.camera, [w, h], BADGE_FACE_X, "x", heldSize(width, height, BADGE_ASPECT).fill, width / height);
  }, [width, height]);
  const { outer, flying } = useHeldFlight({ rest, heldAt, held, reducedMotion, onArrive });
  const invalidate = useThree((s) => s.invalidate);
  const shadow = useRef<MeshBasicMaterial>(null);
  const [light] = useState(() => new Color());
  const hover = lit && !held;
  useEffect(() => invalidate(), [invalidate, hover, node]);

  // In the room's dim light on the wall, in full light in the hand.
  useFrame(() => {
    const g = outer.current;
    if (!g) return;
    const lifted = Math.min(1, g.position.distanceTo(rest.position) / heldAt.position.distanceTo(rest.position));
    setTint(node, light.lerpColors(WALL_LIGHT, FULL_LIGHT, lifted).multiplyScalar(hover ? HOVER : 1));
    if (shadow.current) shadow.current.opacity = SHADOW_OPACITY * (1 - lifted);
  });

  return (
    <>
      {/* On the wall, a little up and away from the lamp. */}
      <mesh
        position={[0.004, rest.position.y + SHADOW.h / 2 - SHADOW.below + 0.015, rest.position.z + 0.035]}
        rotation={[0, Math.PI / 2, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[SHADOW.w, SHADOW.h]} />
        <meshBasicMaterial ref={shadow} map={badgeShadow()} transparent opacity={SHADOW_OPACITY} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={outer} position={rest.position} onClick={() => onPick(index)}>
        <primitive object={node} />
        {screens && (
          <ScreenHtml
            portal={portal}
            position={[BADGE_FACE_X, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
            worldWidth={(BADGE_CARD.size[1] * size.width) / size.height}
            layoutWidth={size.width}
            isFlat={() => held && !flying.current}
          >
            {screens[index]}
          </ScreenHtml>
        )}
      </group>
    </>
  );
}

function RoomObject({
  id,
  node,
  labelAt,
  label,
  clickable,
  showLabel,
  onSelect,
  phone,
  badges,
  book,
  pc,
}: {
  id: RoomId;
  node: Object3D;
  labelAt: Vec3;
  label: string;
  clickable: boolean;
  /** Only for "contact": lets the phone lift off the desk. */
  phone?: PhoneProps;
  /** Only for "experience": the badges on the rail. */
  badges?: BadgesProps;
  /** Only for "about": the book on the shelf. */
  book?: BookRigProps;
  /** Only for "stack": the PC opens and turns. */
  pc?: PcRigProps & { model: RoomModel["pc"] };
  /** False while a panel is open: the camera is framed on an object and the label would sit over it. */
  showLabel: boolean;
  onSelect: (id: RoomId) => void;
}) {
  const [hovered, setHovered] = useState(false);

  // Drop hover state without waiting for a pointer move (after a click, or when the object stops being clickable).
  const clearHover = () => {
    interactiveHovered = false;
    document.body.style.cursor = "";
    setHovered(false);
  };
  // Lost clickability while hovered: no pointerout will come, so release the cursor here. `lit` already
  // drops the glow/label; the stale flag is reset when the object becomes clickable again.
  useEffect(() => {
    if (clickable || !hovered) return;
    interactiveHovered = false;
    document.body.style.cursor = "";
  }, [clickable, hovered]);
  const [wasClickable, setWasClickable] = useState(clickable);
  if (clickable !== wasClickable) {
    setWasClickable(clickable);
    if (clickable) setHovered(false);
  }

  const handlers = clickable
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          clearHover();
          onSelect(id);
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          interactiveHovered = true;
          document.body.style.cursor = "pointer";
          setHovered(true);
        },
        onPointerOut: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          interactiveHovered = false;
          setHovered(false);
          requestAnimationFrame(() => {
            if (!interactiveHovered) document.body.style.cursor = "";
          });
        },
      }
    : {};

  const lit = clickable && hovered && !pc?.open;
  useEffect(() => {
    if (!phone) setLit(node, lit);
  }, [node, lit, phone]);
  return (
    <group {...handlers}>
      {phone ? (
        <PhoneRig node={node} lit={lit} {...phone} />
      ) : pc ? (
        <PcRig casing={node} lit={lit} {...pc} />
      ) : (
        <primitive object={node} />
      )}
      {badges && Array.from({ length: badges.count }, (_, i) => <BadgeRig key={i} index={i} lit={lit} {...badges} />)}
      {book && <BookRig lit={lit} {...book} />}
      {lit && showLabel && (
        <Html position={labelAt} center pointerEvents="none" zIndexRange={[5, 0]}>
          <span className="pointer-events-none whitespace-nowrap rounded-sm border border-line bg-surface/90 px-2 py-1 font-mono text-xs text-text-primary">
            {label}
          </span>
        </Html>
      )}
    </group>
  );
}

/**
 * Flies the camera between the overview and each object pose, easing in and
 * out; a flight redirected midway sets off from wherever it is. The pose change is detected inside useFrame so OrbitControls is
 * disabled on the same frame the flight starts (no fight with update()).
 * Controls come back only once the camera has arrived at the overview.
 */
function CameraRig({
  focus,
  detail,
  reducedMotion,
  onArrive,
}: {
  focus: RoomId | null;
  detail: boolean;
  reducedMotion: boolean;
  onArrive?: (focus: RoomId | null) => void;
}) {
  const { width, height } = useThree((s) => s.size);
  // The monitor's and the PC's poses follow the viewport, so its HTML lands at a readable size.
  const pose = useMemo(() => {
    if (focus === "stack") return pcPose(width / height, pcSize(width, height).fill);
    if (focus !== "showcase") return focus ? OBJECTS[focus].camera : OVERVIEW;
    const fills = monitorFills(width, height);
    const aspect = width / height;
    return detail ? screenFacingPose(MONITOR_SCREEN, CAMERA_FOV, aspect, fills.detail) : monitorListPose(aspect, fills.list, height);
  }, [focus, detail, width, height]);
  const onArriveRef = useRef(onArrive);
  useEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  const last = useRef({ pose: OVERVIEW, focus: null as RoomId | null, detail: false });
  const flight = useRef<{
    from: Vector3;
    fromTarget: Vector3;
    to: Vector3;
    toTarget: Vector3;
    clock: FlightClock;
  } | null>(null);
  const reducedRef = useRef(reducedMotion);
  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useFrame(({ camera, controls: c, invalidate }, delta) => {
    const controls = c as ControlsImpl | null;
    if (!controls) return;

    const prev = last.current;
    if (pose !== prev.pose) {
      const to = new Vector3(...pose.position);
      const toTarget = new Vector3(...pose.target);
      // Only the viewport changed: keep a running flight on course, otherwise follow at once.
      const resized = focus === prev.focus && detail === prev.detail;
      if (resized && flight.current) {
        Object.assign(flight.current, { to, toTarget });
      } else {
        const hop = focus === "showcase" && prev.focus === "showcase";
        const duration = resized || reducedRef.current ? 0 : hop ? DETAIL_FLIGHT_S : FLIGHT_S;
        flight.current = { from: camera.position.clone(), fromTarget: controls.target.clone(), to, toTarget, clock: { elapsed: null, duration } };
      }
      last.current = { pose, focus, detail };
      controls.enabled = false;
    }

    const f = flight.current;
    if (!f) return;
    const { t, done } = stepFlight(f.clock, delta);
    camera.position.lerpVectors(f.from, f.to, t);
    controls.target.lerpVectors(f.fromTarget, f.toTarget, t);
    camera.lookAt(controls.target);

    if (done) {
      flight.current = null;
      controls.enabled = focus === null;
      onArriveRef.current?.(focus);
    } else {
      // Keeps a flight going when the canvas renders on demand.
      invalidate();
    }
  });

  return null;
}

/** Pulls a panned target back into the room, moving the camera by the same amount so the view keeps its angle. */
function keepInRoom(e?: { target: ControlsImpl }) {
  const oc = e?.target;
  if (!oc) return;
  const t = oc.target;
  const [x, y, z] = clampTarget([t.x, t.y, t.z]);
  if (x === t.x && y === t.y && z === t.z) return;
  oc.object.position.add(new Vector3(x - t.x, y - t.y, z - t.z));
  t.set(x, y, z);
}

/** Drop the pointer cursor after an over/out pair settles (see interactiveHovered). */
function releaseCursor() {
  requestAnimationFrame(() => {
    if (!interactiveHovered) document.body.style.cursor = "";
  });
}

interface LampProps {
  model: RoomModel;
  /** The room baked with the lamp off, or null while it is on. */
  off: Texture | null;
  clickable: boolean;
  onToggle: () => void;
}

/** The desk lamp: clicked, it switches. No camera flight. */
function Lamp({ model, off, clickable, onToggle }: LampProps) {
  const { node, labelAt } = model.lamp;
  const [hovered, setHovered] = useState(false);
  const invalidate = useThree((s) => s.invalidate);
  const lit = clickable && hovered;
  useEffect(() => {
    setLamp(model, off);
    setLit(node, lit);
    invalidate();
  }, [model, node, off, lit, invalidate]);
  // As in RoomObject: no pointerout comes once it stops being clickable.
  useEffect(() => {
    if (clickable || !hovered) return;
    interactiveHovered = false;
    document.body.style.cursor = "";
  }, [clickable, hovered]);
  const [wasClickable, setWasClickable] = useState(clickable);
  if (clickable !== wasClickable) {
    setWasClickable(clickable);
    if (clickable) setHovered(false);
  }
  const handlers = clickable
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onToggle();
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          interactiveHovered = true;
          document.body.style.cursor = "pointer";
          setHovered(true);
        },
        onPointerOut: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          interactiveHovered = false;
          setHovered(false);
          releaseCursor();
        },
      }
    : {};
  return (
    <group {...handlers}>
      <primitive object={node} />
      {lit && (
        <Html position={labelAt} center pointerEvents="none" zIndexRange={[5, 0]}>
          <span className="pointer-events-none whitespace-nowrap rounded-sm border border-line bg-surface/90 px-2 py-1 font-mono text-xs text-text-primary">
            Lamp
          </span>
        </Html>
      )}
    </group>
  );
}

/** The room baked with the lamp off, loaded the first time it is switched off. Null until then, or if it fails. */
function useLampOffAtlas(wanted: boolean): Texture | null {
  const [atlas, setAtlas] = useState<Texture | null>(null);
  useEffect(() => {
    if (!wanted || atlas) return;
    let live = true;
    new TextureLoader()
      .loadAsync(ROOM_LAMP_OFF)
      .then((t) => {
        // As GLTFLoader sets up the lamp-on atlas.
        t.flipY = false;
        t.colorSpace = SRGBColorSpace;
        if (live) setAtlas(t);
        else t.dispose();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wanted, atlas]);
  useEffect(() => () => atlas?.dispose(), [atlas]);
  return atlas;
}

/** The baked room from room.glb. Suspends while it loads; a load error propagates out of the Canvas to SceneBoundary. */
function Room({
  active,
  labels,
  focus,
  onSelect,
  phone,
  badges,
  book,
  pc,
  onReady,
  lampOn,
  onToggleLamp,
}: Pick<DesktopSceneProps, "active" | "labels" | "focus" | "onSelect" | "onReady" | "lampOn" | "onToggleLamp"> & {
  phone: PhoneProps;
  badges: Omit<BadgesProps, "template">;
  book: Omit<BookRigProps, "model">;
  pc: Omit<PcRigProps, "lampOn">;
}) {
  const model = useRoomModel();
  const offAtlas = useLampOffAtlas(!lampOn);
  // Stays lit until the dark bake has arrived.
  const lit = lampOn || !offAtlas;
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useEffect(() => onReadyRef.current?.(), []);

  return (
    <>
      <primitive object={model.decor} />
      <Lamp model={model} off={lit ? null : offAtlas} clickable={focus === null} onToggle={onToggleLamp} />
      {ROOM_ORDER.map((id) => (
        <RoomObject
          key={id}
          id={id}
          node={model.objects[id]}
          labelAt={model.labels[id]}
          label={labels[id]}
          clickable={active.includes(id)}
          showLabel={focus === null}
          onSelect={onSelect}
          phone={id === "contact" ? phone : undefined}
          badges={id === "experience" ? { ...badges, template: model.badge } : undefined}
          book={id === "about" ? { ...book, model: model.book } : undefined}
          pc={id === "stack" ? { ...pc, lampOn: lit, model: model.pc } : undefined}
        />
      ))}
    </>
  );
}

/**
 * Night bedroom modelled and baked in Blender (blender/build_room.py), drawn unlit. Renders at z-0 behind the HUD
 * overlay; the wrapper is aria-hidden since interactive content lives in HUD/Modal.
 */
export function DesktopScene({
  active,
  labels,
  focus,
  detail,
  screen,
  phoneScreen,
  badges,
  bookScreen,
  pc,
  onSelect,
  onBackgroundClick,
  onContextLost,
  reducedMotion = false,
  onArrive,
  paused = false,
  contactOpenedOnce = false,
  onReady,
  lampOn,
  onToggleLamp,
}: DesktopSceneProps) {
  // A lifted object's screen may only turn on once both it and the camera have arrived.
  const cameraAt = useRef<RoomId | null | undefined>(undefined);
  const landed = useRef(false);
  // Layout effect: under reduced motion both arrive on the very next frame, which a passive effect could run after.
  useLayoutEffect(() => {
    cameraAt.current = undefined;
  }, [focus]);
  useLayoutEffect(() => {
    landed.current = false;
  }, [focus, badges.open]);
  const onCameraArrive = useCallback(
    (f: RoomId | null) => {
      cameraAt.current = f;
      if ((f !== "contact" && f !== "experience" && f !== "about") || landed.current) onArrive?.(f);
    },
    [onArrive],
  );
  const onLanded = useCallback(
    (held: boolean) => {
      if (!held) return;
      landed.current = true;
      if (focus && cameraAt.current === focus) onArrive?.(focus);
    },
    [focus, onArrive],
  );

  const portal = useRef<HTMLDivElement>(null);

  // R3F force-loses the context ~500ms after unmount; that is not a failure.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      interactiveHovered = false;
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <>
      <div aria-hidden className="fixed inset-0 z-0">
        <Canvas
          dpr={[1, 2]}
          frameloop={paused ? "demand" : "always"}
          flat
          camera={{ position: OVERVIEW.position, fov: CAMERA_FOV }}
          onPointerMissed={onBackgroundClick}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", () => {
              if (mountedRef.current) onContextLost?.();
            });
          }}
        >
          <color attach="background" args={["#0f0d17"]} />
          <Suspense fallback={null}>
            <Room
              active={active}
              labels={labels}
              focus={focus}
              onSelect={onSelect}
              phone={{
                focus,
                reducedMotion,
                buzz: shouldBuzz({ focus, contactActive: active.includes("contact"), reducedMotion, openedOnce: contactOpenedOnce }),
                onArrive: onLanded,
                screen: phoneScreen,
                portal,
              }}
              badges={{ ...badges, focus, reducedMotion, onArrive: onLanded, portal }}
              book={{ held: focus === "about", reducedMotion, onArrive: onLanded, screen: bookScreen, portal }}
              pc={{ open: focus === "stack", picked: pc.picked, hot: pc.hot, reducedMotion }}
              onReady={onReady}
              lampOn={lampOn}
              onToggleLamp={onToggleLamp}
            />
          </Suspense>

          {screen && <MonitorHtml portal={portal}>{screen}</MonitorHtml>}

          {pc.screen && (
            <PcHtml portal={portal} ready={pc.ready}>
              {pc.screen}
            </PcHtml>
          )}

          <CameraRig focus={focus} detail={detail} reducedMotion={reducedMotion} onArrive={onCameraArrive} />

          <OrbitControls
            makeDefault
            enableDamping={false}
            enableZoom
            enablePan
            target={OVERVIEW.target}
            minAzimuthAngle={ORBIT_LIMITS.minAzimuth}
            maxAzimuthAngle={ORBIT_LIMITS.maxAzimuth}
            minPolarAngle={ORBIT_LIMITS.minPolar}
            maxPolarAngle={ORBIT_LIMITS.maxPolar}
            minDistance={ORBIT_LIMITS.minDistance}
            maxDistance={ORBIT_LIMITS.maxDistance}
            onChange={keepInRoom}
          />
        </Canvas>
      </div>
      {/* The screens' HTML: over the canvas, under the HUD, and outside the aria-hidden canvas wrapper. */}
      <div ref={portal} className="pointer-events-none fixed inset-0 z-[5]" />
    </>
  );
}
