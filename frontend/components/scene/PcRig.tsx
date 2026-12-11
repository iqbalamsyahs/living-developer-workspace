"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { PC_LIGHT_MS, PC_LIGHT_STEP_MS, PC_SLOTS, type PcPart } from "@/lib/pc";
import { FLIGHT_S, PC_HINGE, stepFlight, type FlightClock } from "@/lib/room";
import { setBrightness, type RoomModel } from "./useRoomModel";

const DOOR_OPEN = (110 * Math.PI) / 180;
const DIM = 0.35;

export interface PcRigProps {
  open: boolean;
  /** Components with skills to show; the others stay dark. */
  filled: PcPart[];
  /** The component pointed at in the list. */
  hot: PcPart | null;
  reducedMotion: boolean;
}

/** The PC's loose pieces: the glass swings open and the components light up, top to bottom, while it is open. */
export function PcRig({ model, lit, open, filled, hot, reducedMotion }: PcRigProps & { model: RoomModel["pc"]; lit: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const door = useRef<Group>(null);
  const flight = useRef<{ from: number; to: number; clock: FlightClock } | null>(null);
  const target = open ? DOOR_OPEN : 0;
  const lastTarget = useRef(0);

  useFrame((_, delta) => {
    const g = door.current;
    if (!g) return;
    if (target !== lastTarget.current) {
      flight.current = { from: g.rotation.y, to: target, clock: { elapsed: null, duration: reducedMotion ? 0 : FLIGHT_S } };
      lastTarget.current = target;
    }
    const f = flight.current;
    if (!f) return;
    const { t, done } = stepFlight(f.clock, delta);
    g.rotation.y = f.from + (f.to - f.from) * t;
    if (done) flight.current = null;
    invalidate();
  });

  /** How many slots, from the top, have had their turn to light up. */
  const [reached, setReached] = useState(0);
  if (!open && reached !== 0) setReached(0);
  useEffect(() => {
    if (!open) return;
    const timers = PC_SLOTS.map((_, i) => setTimeout(() => setReached(i + 1), reducedMotion ? 0 : PC_LIGHT_MS + i * PC_LIGHT_STEP_MS));
    return () => timers.forEach(clearTimeout);
  }, [open, reducedMotion]);

  useEffect(() => {
    PC_SLOTS.forEach(({ part }, i) => {
      const on = open ? i < reached && filled.includes(part) : lit;
      setBrightness(model.parts[part], !on ? DIM : !open || !hot ? 1 : hot === part ? 1.4 : 0.5);
    });
    invalidate();
  }, [model, open, lit, reached, filled, hot, invalidate]);

  return (
    <>
      <group ref={door} position={PC_HINGE}>
        <primitive object={model.door} />
      </group>
      {PC_SLOTS.map(({ part }) => (
        <primitive key={part} object={model.parts[part]} />
      ))}
    </>
  );
}
