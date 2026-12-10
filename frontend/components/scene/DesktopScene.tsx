"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { type Group, MathUtils, Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { monitorFills, screenSize } from "@/lib/desktop";
import {
  advanceFlight,
  CAMERA_FOV,
  clampTarget,
  DETAIL_FLIGHT_S,
  easeInOut,
  fitDistance,
  FLIGHT_S,
  monitorListPose,
  MONITOR_SCREEN,
  OBJECTS,
  ORBIT_LIMITS,
  OVERVIEW,
  PHONE_BODY,
  PHONE_SCREEN,
  ROOM_ORDER,
  screenFacingPose,
  type RoomId,
  type Vec3,
} from "@/lib/room";
import { setLit, useRoomModel } from "./useRoomModel";
import { BUZZ_EVERY_MS, BUZZ_FOR_MS, heldPhonePosition, PHONE_ASPECT, PHONE_FILL, shouldBuzz } from "@/lib/phone";

const DAMP_LAMBDA = 6;
const ARRIVE_EPS = 0.005;

interface DesktopSceneProps {
  active: RoomId[];
  labels: Record<RoomId, string>;
  focus: RoomId | null;
  /** The monitor has a project open: the camera moves in to read it. */
  detail: boolean;
  /** What the monitor shows; null leaves its idle picture. */
  screen: ReactNode;
  onSelect: (id: RoomId) => void;
  onBackgroundClick: () => void;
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
}

const DESK = { position: new Vector3(...PHONE_BODY.position), quaternion: new Quaternion() };

/** Held transform: screen centered in the contact pose's view, facing the camera, long side up, sized by PHONE_FILL. */
function heldPhone(aspect: number) {
  const h = PHONE_SCREEN.size[2];
  const d = fitDistance(PHONE_ASPECT * h, h, CAMERA_FOV, aspect, PHONE_FILL);
  const pose = OBJECTS.contact.camera;
  const position = new Vector3(...heldPhonePosition(pose, d + PHONE_SCREEN.position[1] - PHONE_BODY.position[1]));
  // Phone local +y (screen normal) → toward the camera; local −z (top edge) → camera up.
  const toCam = new Vector3(...pose.position).sub(position).normalize();
  const up = new Vector3(0, 1, 0).addScaledVector(toCam, -toCam.y).normalize();
  const z = up.clone().negate();
  const x = new Vector3().crossVectors(toCam, z);
  const quaternion = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, toCam, z));
  return { position, quaternion };
}

/** The phone, moved as one piece between the desk and the held pose; buzzes on the desk to draw a click. */
function PhoneRig({ node, lit, focus, reducedMotion, buzz, onArrive }: PhoneProps & { node: Object3D; lit: boolean }) {
  const outer = useRef<Group>(null);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const held = focus === "contact";
  const target = useMemo(() => (held ? heldPhone(aspect) : DESK), [held, aspect]);
  const arrived = useRef<typeof target | null>(DESK);
  const [buzzing, setBuzzing] = useState(false);
  const onArriveRef = useRef(onArrive);
  useEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  useFrame(({ clock, invalidate }, delta) => {
    const g = outer.current;
    if (!g) return;
    if (arrived.current !== target) {
      if (reducedMotion) {
        g.position.copy(target.position);
        g.quaternion.copy(target.quaternion);
      } else {
        g.position.set(
          MathUtils.damp(g.position.x, target.position.x, DAMP_LAMBDA, delta),
          MathUtils.damp(g.position.y, target.position.y, DAMP_LAMBDA, delta),
          MathUtils.damp(g.position.z, target.position.z, DAMP_LAMBDA, delta),
        );
        g.quaternion.slerp(target.quaternion, 1 - Math.exp(-DAMP_LAMBDA * delta));
      }
      // Picked up mid-buzz: drop the buzz glow, the buzz branch below will not run until it is back on the desk.
      if (buzzing) setBuzzing(false);
      if (g.position.distanceTo(target.position) < ARRIVE_EPS && g.quaternion.angleTo(target.quaternion) < 0.01) {
        g.position.copy(target.position);
        g.quaternion.copy(target.quaternion);
        arrived.current = target;
        onArriveRef.current(target !== DESK);
      } else {
        invalidate();
      }
      return;
    }

    // Buzz only while resting on the desk.
    const phase = (clock.elapsedTime * 1000) % BUZZ_EVERY_MS;
    const now = buzz && target === DESK && phase > BUZZ_EVERY_MS - BUZZ_FOR_MS;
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
    </group>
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
}: {
  id: RoomId;
  node: Object3D;
  labelAt: Vec3;
  label: string;
  clickable: boolean;
  /** Only for "contact": lets the phone lift off the desk. */
  phone?: PhoneProps;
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

  const lit = clickable && hovered;
  useEffect(() => {
    if (!phone) setLit(node, lit);
  }, [node, lit, phone]);
  return (
    <group {...handlers}>
      {phone ? <PhoneRig node={node} lit={lit} {...phone} /> : <primitive object={node} />}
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
  // The monitor's poses follow the viewport, so its HTML lands at a readable size.
  const pose = useMemo(() => {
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
    elapsed: number | null;
    duration: number;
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
        flight.current = { from: camera.position.clone(), fromTarget: controls.target.clone(), to, toTarget, elapsed: null, duration };
      }
      last.current = { pose, focus, detail };
      controls.enabled = false;
    }

    const f = flight.current;
    if (!f) return;
    const elapsed = advanceFlight(f.elapsed, delta);
    f.elapsed = elapsed;
    const done = elapsed >= f.duration;
    const t = done ? 1 : easeInOut(elapsed / f.duration);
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

const [SCREEN_W, , SCREEN_D] = MONITOR_SCREEN.size;
const [SCREEN_X, SCREEN_Y, SCREEN_Z] = MONITOR_SCREEN.position;

/** Live HTML stretched over the monitor's glass. */
function MonitorHtml({ portal, children }: { portal: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const { width, height } = useThree((s) => s.size);
  return (
    <Html
      transform
      portal={portal as RefObject<HTMLDivElement>}
      position={[SCREEN_X, SCREEN_Y, SCREEN_Z + SCREEN_D / 2]}
      // drei draws 400 / distanceFactor CSS px per world unit.
      distanceFactor={(400 * SCREEN_W) / screenSize(width, height).width}
      // drei's overflow:hidden box could still be scrolled by focusing something inside it.
      wrapperClass="overflow-clip!"
      zIndexRange={[5, 0]}
    >
      {children}
    </Html>
  );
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

/** The baked room from room.glb. Suspends while it loads; a load error propagates out of the Canvas to SceneBoundary. */
function Room({
  active,
  labels,
  focus,
  onSelect,
  phone,
  onReady,
}: Pick<DesktopSceneProps, "active" | "labels" | "focus" | "onSelect" | "onReady"> & { phone: PhoneProps }) {
  const model = useRoomModel();
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useEffect(() => onReadyRef.current?.(), []);

  return (
    <>
      <primitive object={model.decor} />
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
  onSelect,
  onBackgroundClick,
  onContextLost,
  reducedMotion = false,
  onArrive,
  paused = false,
  contactOpenedOnce = false,
  onReady,
}: DesktopSceneProps) {
  // The phone screen may only turn on once both the camera and the lifted phone have arrived.
  const cameraAt = useRef<RoomId | null | undefined>(undefined);
  const phoneHeld = useRef(false);
  // Layout effect: under reduced motion both arrive on the very next frame, which a passive effect could run after.
  useLayoutEffect(() => {
    cameraAt.current = undefined;
    phoneHeld.current = false;
  }, [focus]);
  const onCameraArrive = useCallback(
    (f: RoomId | null) => {
      cameraAt.current = f;
      if (f !== "contact" || phoneHeld.current) onArrive?.(f);
    },
    [onArrive],
  );
  const onPhoneArrive = useCallback(
    (held: boolean) => {
      phoneHeld.current = held;
      if (held && cameraAt.current === "contact") onArrive?.("contact");
    },
    [onArrive],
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
                onArrive: onPhoneArrive,
              }}
              onReady={onReady}
            />
          </Suspense>

          {screen && <MonitorHtml portal={portal}>{screen}</MonitorHtml>}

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
      {/* The monitor's HTML: over the canvas, under the HUD, and outside the aria-hidden canvas wrapper. */}
      <div ref={portal} className="pointer-events-none fixed inset-0 z-[5]" />
    </>
  );
}
