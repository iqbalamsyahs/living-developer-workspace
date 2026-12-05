"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  type Group,
  IcosahedronGeometry,
  MathUtils,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { MONITOR_FILL } from "@/lib/desktop";
import {
  CAMERA_FOV,
  clampTarget,
  DECOR,
  fitDistance,
  MONITOR_SCREEN,
  OBJECTS,
  ORBIT_LIMITS,
  OVERVIEW,
  PHONE_BODY,
  PHONE_SCREEN,
  screenFacingPose,
  type Box,
  type Material,
  type RoomId,
  type Shape,
  type Vec3,
} from "@/lib/room";
import { BUZZ_EVERY_MS, BUZZ_FOR_MS, heldPhonePosition, PHONE_ASPECT, PHONE_FILL, shouldBuzz } from "@/lib/phone";

const DAMP_LAMBDA = 6;
const ARRIVE_EPS = 0.005;

interface DesktopSceneProps {
  active: RoomId[];
  labels: Record<RoomId, string>;
  focus: RoomId | null;
  onSelect: (id: RoomId) => void;
  onBackgroundClick: () => void;
  /** Called when the WebGL context is lost so the page can fall back to Standard View. */
  onContextLost?: () => void;
  /** Jump to each pose instead of flying (prefers-reduced-motion). */
  reducedMotion?: boolean;
  /** Called when a camera flight ends, with the focus it arrived at. */
  onArrive?: (focus: RoomId | null) => void;
  /** Render only on demand (e.g. while the monitor desktop covers the view). */
  paused?: boolean;
  /** The phone was opened once this visit: it stops buzzing on the desk. */
  contactOpenedOnce?: boolean;
}

type ControlsImpl = ElementRef<typeof OrbitControls>;

// Deferred cursor clear (rAF) makes over/out ordering-safe when moving straight
// from one object to another: the new over re-sets the flag before the clear runs.
let interactiveHovered = false;

interface Kit {
  geometry: Record<Shape, BufferGeometry>;
  texture: Record<"wood" | "fabric", CanvasTexture>;
}

const MATERIAL: Record<Material | "paint", { roughness: number; metalness: number; texture?: keyof Kit["texture"] }> = {
  paint: { roughness: 0.92, metalness: 0 },
  wood: { roughness: 0.72, metalness: 0, texture: "wood" },
  fabric: { roughness: 1, metalness: 0, texture: "fabric" },
  plastic: { roughness: 0.42, metalness: 0 },
  metal: { roughness: 0.32, metalness: 0.85 },
  glass: { roughness: 0.05, metalness: 0.3 },
  ceramic: { roughness: 0.22, metalness: 0 },
};

/** Grayscale noise drawn once into a canvas; multiplied by each box color, so one texture serves every wood/fabric tone. */
function noiseTexture(draw: (ctx: CanvasRenderingContext2D, rand: () => number) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (ctx) draw(ctx, rand);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function createKit(): Kit {
  return {
    geometry: {
      box: new BoxGeometry(1, 1, 1),
      cylinder: new CylinderGeometry(0.5, 0.5, 1, 28),
      sphere: new IcosahedronGeometry(0.5, 1),
    },
    texture: {
      // Vertical grain streaks of varying width and tone.
      wood: noiseTexture((ctx, rand) => {
        ctx.fillStyle = "#e6e6e6";
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 90; i++) {
          const v = 170 + Math.floor(rand() * 85);
          ctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
          ctx.fillRect(rand() * 256, 0, 0.6 + rand() * 3, 256);
        }
      }),
      // Fine speckle that reads as woven fibre under the lamp.
      fabric: noiseTexture((ctx, rand) => {
        ctx.fillStyle = "#ececec";
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 6000; i++) {
          const v = 190 + Math.floor(rand() * 65);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(rand() * 256, rand() * 256, 1, 1);
        }
      }),
    },
  };
}

// ponytail: one mesh + material per box (~300 draw calls); merge static DECOR or instance by material if FPS drops on low-end GPUs.
function Boxes({ boxes, kit, hovered = false, castShadow = true }: { boxes: Box[]; kit: Kit; hovered?: boolean; castShadow?: boolean }) {
  return boxes.map((b, i) => {
    const m = MATERIAL[b.mat ?? "paint"];
    const map = m.texture ? kit.texture[m.texture] : null;
    return (
      <mesh key={i} geometry={kit.geometry[b.shape ?? "box"]} position={b.position} scale={b.size} castShadow={castShadow && !b.glow} receiveShadow>
        <meshStandardMaterial
          color={b.color}
          map={map}
          bumpMap={map}
          bumpScale={map ? 0.6 : 0}
          roughness={m.roughness}
          metalness={m.metalness}
          transparent={b.mat === "glass"}
          opacity={b.mat === "glass" ? 0.35 : 1}
          emissive={b.color}
          emissiveIntensity={b.glow ? (hovered ? 1.4 : 1) : hovered ? 0.3 : 0}
          toneMapped={!b.glow}
        />
      </mesh>
    );
  });
}

interface PhoneProps {
  focus: RoomId | null;
  reducedMotion: boolean;
  buzz: boolean;
  /** Called once each time the phone reaches its target: true = held in front of the camera, false = back on the desk. */
  onArrive: (held: boolean) => void;
}

const DESK = { position: new Vector3(...PHONE_BODY.position), quaternion: new Quaternion() };
const NEG_BODY: Vec3 = [-PHONE_BODY.position[0], -PHONE_BODY.position[1], -PHONE_BODY.position[2]];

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
function PhoneRig({ boxes, kit, lit, focus, reducedMotion, buzz, onArrive }: PhoneProps & { boxes: Box[]; kit: Kit; lit: boolean }) {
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

  return (
    <group ref={outer} position={PHONE_BODY.position}>
      <group position={NEG_BODY}>
        <Boxes boxes={boxes} kit={kit} hovered={lit || buzzing} castShadow={false} />
      </group>
    </group>
  );
}

function RoomObject({
  id,
  label,
  clickable,
  showLabel,
  kit,
  onSelect,
  phone,
}: {
  id: RoomId;
  label: string;
  clickable: boolean;
  /** Only for "contact": lets the phone lift off the desk. */
  phone?: PhoneProps;
  /** False while a panel is open: the camera is framed on an object and the label would sit over it. */
  showLabel: boolean;
  kit: Kit;
  onSelect: (id: RoomId) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const boxes = OBJECTS[id].boxes;
  const labelAt = useMemo<Vec3>(() => {
    const lo = (a: number) => Math.min(...boxes.map((b) => b.position[a] - b.size[a] / 2));
    const hi = (a: number) => Math.max(...boxes.map((b) => b.position[a] + b.size[a] / 2));
    return [(lo(0) + hi(0)) / 2, hi(1) + 0.35, (lo(2) + hi(2)) / 2];
  }, [boxes]);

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
  return (
    <group {...handlers}>
      {phone ? <PhoneRig boxes={boxes} kit={kit} lit={lit} {...phone} /> : <Boxes boxes={boxes} kit={kit} hovered={lit} />}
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
 * Flies the camera between the overview and each object pose with damped
 * easing. The pose change is detected inside useFrame so OrbitControls is
 * disabled on the same frame the flight starts (no fight with update()).
 * Controls come back only once the camera has arrived at the overview.
 */
function CameraRig({
  focus,
  reducedMotion,
  onArrive,
}: {
  focus: RoomId | null;
  reducedMotion: boolean;
  onArrive?: (focus: RoomId | null) => void;
}) {
  const aspect = useThree((s) => s.size.width / s.size.height);
  // The monitor is framed head-on for the desktop overlay, so its pose follows the viewport aspect.
  const pose = useMemo(
    () =>
      focus === "showcase"
        ? screenFacingPose(MONITOR_SCREEN, CAMERA_FOV, aspect, MONITOR_FILL)
        : focus
          ? OBJECTS[focus].camera
          : OVERVIEW,
    [focus, aspect],
  );
  const onArriveRef = useRef(onArrive);
  useEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  const prevPose = useRef(OVERVIEW);
  const anim = useRef<{ to: Vector3; toTarget: Vector3 } | null>(null);
  const reducedRef = useRef(reducedMotion);
  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useFrame(({ camera, controls: c, invalidate }, delta) => {
    const controls = c as ControlsImpl | null;
    if (!controls) return;

    if (pose !== prevPose.current) {
      prevPose.current = pose;
      anim.current = { to: new Vector3(...pose.position), toTarget: new Vector3(...pose.target) };
      controls.enabled = false;
    }

    const a = anim.current;
    if (!a) return;
    const pos = camera.position;
    const target = controls.target;
    if (reducedRef.current) {
      pos.copy(a.to);
      target.copy(a.toTarget);
    }
    pos.set(
      MathUtils.damp(pos.x, a.to.x, DAMP_LAMBDA, delta),
      MathUtils.damp(pos.y, a.to.y, DAMP_LAMBDA, delta),
      MathUtils.damp(pos.z, a.to.z, DAMP_LAMBDA, delta),
    );
    target.set(
      MathUtils.damp(target.x, a.toTarget.x, DAMP_LAMBDA, delta),
      MathUtils.damp(target.y, a.toTarget.y, DAMP_LAMBDA, delta),
      MathUtils.damp(target.z, a.toTarget.z, DAMP_LAMBDA, delta),
    );
    camera.lookAt(target);

    if (pos.distanceTo(a.to) < ARRIVE_EPS && target.distanceTo(a.toTarget) < ARRIVE_EPS) {
      pos.copy(a.to);
      target.copy(a.toTarget);
      anim.current = null;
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

/**
 * Night bedroom built from code primitives with procedural wood/fabric textures. Renders at z-0 behind the HUD
 * overlay; the wrapper is aria-hidden since interactive content lives in HUD/Modal.
 */
export function DesktopScene({
  active,
  labels,
  focus,
  onSelect,
  onBackgroundClick,
  onContextLost,
  reducedMotion = false,
  onArrive,
  paused = false,
  contactOpenedOnce = false,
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

  const kit = useMemo(() => createKit(), []);
  useEffect(
    () => () => {
      Object.values(kit.geometry).forEach((g) => g.dispose());
      Object.values(kit.texture).forEach((t) => t.dispose());
    },
    [kit],
  );

  return (
    <div aria-hidden className="fixed inset-0 z-0">
      <Canvas
        dpr={[1, 2]}
        frameloop={paused ? "demand" : "always"}
        shadows="percentage"
        camera={{ position: OVERVIEW.position, fov: CAMERA_FOV }}
        onPointerMissed={onBackgroundClick}
        onCreated={({ gl }) => {
          // Static room: render the lamp shadow once instead of 6 cube faces every frame.
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
          gl.domElement.addEventListener("webglcontextlost", () => {
            if (mountedRef.current) onContextLost?.();
          });
        }}
      >
        <color attach="background" args={["#0f0d17"]} />
        <ambientLight intensity={0.6} color="#b9a8d6" />
        {/* Inside the lamp shade (above the stem, so the stem does not shadow everything): the main warm source. */}
        <pointLight
          position={[1.07, 1.62, 0.57]}
          intensity={9}
          distance={9}
          decay={1.6}
          color="#ffb86b"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.002}
          shadow-camera-near={0.05}
        />
        <pointLight position={[2.2, 1.8, 0.8]} intensity={1.5} distance={3} color="#9be7c4" />
        <pointLight position={[2.2, 2.6, 0.6]} intensity={2} distance={5} color="#6f8fd6" />
        {/* Cool moonlight from the window side keeps the dark faces readable. */}
        <directionalLight position={[4, 7, 1]} intensity={0.7} color="#8fa3d9" />

        {/* Local soft reflections so metal/plastic read as such; no HDR download. */}
        <Environment resolution={64} environmentIntensity={0.35}>
          <Lightformer position={[1.07, 1.5, 0.57]} scale={1.5} intensity={3} color="#ffb86b" />
          <Lightformer position={[2.2, 2.6, -1]} scale={[2, 1.4, 1]} intensity={1.5} color="#6f8fd6" />
          <Lightformer position={[8, 6, 8]} scale={6} intensity={0.4} color="#b9a8d6" />
        </Environment>

        <Boxes boxes={DECOR} kit={kit} />
        {(Object.keys(OBJECTS) as RoomId[]).map((id) => (
          <RoomObject
            key={id}
            id={id}
            label={labels[id]}
            clickable={active.includes(id)}
            showLabel={focus === null}
            kit={kit}
            onSelect={onSelect}
            phone={
              id === "contact"
                ? {
                    focus,
                    reducedMotion,
                    buzz: shouldBuzz({ focus, contactActive: active.includes("contact"), reducedMotion, openedOnce: contactOpenedOnce }),
                    onArrive: onPhoneArrive,
                  }
                : undefined
            }
          />
        ))}

        <ContactShadows position={[3, 0.002, 3]} opacity={0.6} scale={6} blur={2.2} far={2.5} resolution={512} frames={1} color="#0f0d17" />

        <CameraRig focus={focus} reducedMotion={reducedMotion} onArrive={onCameraArrive} />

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
  );
}
