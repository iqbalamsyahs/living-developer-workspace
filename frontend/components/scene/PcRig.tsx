"use client";

import { Suspense, useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import type { Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import { PC_SLOTS, type PcPart } from "@/lib/pc";
import { FLIGHT_S, PC_CENTER, PC_GROUND, PC_HINGE, PC_YAW, stepFlight, type FlightClock, type Vec3 } from "@/lib/room";
import { setBrightness, setLit, type RoomModel } from "./useRoomModel";

const DOOR_OPEN = (110 * Math.PI) / 180;
/** How far the picked component slides out of the casing. */
const SLIDE = 0.04;
const FROM_CENTER = PC_CENTER.map((v) => -v) as Vec3;

export interface PcRigProps {
  open: boolean;
  /** The component whose skills are showing. */
  picked: PcPart | null;
  /** The component pointed at. */
  hot: PcPart | null;
  reducedMotion: boolean;
  /** The desk lamp is on: which bake of the desk shows. */
  lampOn: boolean;
}

/** The desk with the turned PC's shadow, faded in over the one in the room's bake as the PC turns. */
function PcGround({ mesh, lampOn }: { mesh: RefObject<Mesh | null>; lampOn: boolean }) {
  const [on, off] = useTexture([PC_GROUND.map, PC_GROUND.mapOff]);
  const map = lampOn ? on : off;
  const { x0, x1, y, z0, z1 } = PC_GROUND;
  return (
    <mesh ref={mesh} visible={false} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshBasicMaterial map={map} transparent opacity={0} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  );
}
useTexture.preload([PC_GROUND.map, PC_GROUND.mapOff]);

/** The PC. Opening, it turns to the camera and its glass swings aside; the picked component slides out and lights up. */
export function PcRig({ casing, model, lit, open, picked, hot, reducedMotion, lampOn }: PcRigProps & { casing: Object3D; model: RoomModel["pc"]; lit: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const body = useRef<Group>(null);
  const door = useRef<Group>(null);
  const ground = useRef<Mesh>(null);
  const slides = useRef<Partial<Record<PcPart, Group | null>>>({});
  /** How far it has opened, 0 to 1. */
  const progress = useRef(0);
  const flight = useRef<{ from: number; to: number; clock: FlightClock } | null>(null);
  const lastOpen = useRef(false);

  useFrame((_, delta) => {
    if (open !== lastOpen.current) {
      flight.current = { from: progress.current, to: open ? 1 : 0, clock: { elapsed: null, duration: reducedMotion ? 0 : FLIGHT_S } };
      lastOpen.current = open;
    }
    const f = flight.current;
    if (f && body.current && door.current) {
      const { t, done } = stepFlight(f.clock, delta);
      progress.current = f.from + (f.to - f.from) * t;
      body.current.rotation.y = PC_YAW * progress.current;
      door.current.rotation.y = DOOR_OPEN * progress.current;
      if (ground.current) {
        ground.current.visible = progress.current > 0;
        (ground.current.material as MeshBasicMaterial).opacity = progress.current;
      }
      if (done) flight.current = null;
      invalidate();
    }

    for (const { part } of PC_SLOTS) {
      const g = slides.current[part];
      if (!g) continue;
      const to = open && picked === part ? SLIDE : 0;
      const at = g.position.x;
      if (at === to) continue;
      g.position.x = reducedMotion || Math.abs(to - at) < 0.0005 ? to : at + (to - at) * (1 - Math.exp(-10 * Math.min(delta, 0.1)));
      invalidate();
    }
  });

  useEffect(() => {
    for (const { part } of PC_SLOTS) {
      if (!open) setLit(model.parts[part], lit);
      else setBrightness(model.parts[part], part === picked ? 1.35 : part === hot ? 1.2 : 0.75);
    }
    invalidate();
  }, [model, open, lit, picked, hot, invalidate]);

  return (
    <>
      <Suspense fallback={null}>
        <PcGround mesh={ground} lampOn={lampOn} />
      </Suspense>
      <group ref={body} position={PC_CENTER}>
        <group position={FROM_CENTER}>
          <primitive object={casing} />
          <group ref={door} position={PC_HINGE}>
            <primitive object={model.door} />
          </group>
          {PC_SLOTS.map(({ part }) => (
            <group
              key={part}
              ref={(g) => {
                slides.current[part] = g;
              }}
            >
              <primitive object={model.parts[part]} />
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
