"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, type Group, Vector3 } from "three";
import { BOOK_ASPECT, bookPath } from "@/lib/book";
import { heldSize } from "@/lib/held";
import { BOOK_HINGE, BOOK_PAGE, FLIGHT_S, OBJECTS, stepFlight, type FlightClock } from "@/lib/room";
import { heldTransform, ScreenHtml } from "./held";
import { HOVER, setDepthShade, setTint, type RoomModel } from "./useRoomModel";

export interface BookRigProps {
  model: RoomModel["book"];
  held: boolean;
  reducedMotion: boolean;
  /** Called once per landing: true = open in front of the camera, false = back on the shelf. */
  onArrive: (held: boolean) => void;
  /** What its pages show; null leaves them blank. */
  screen: ReactNode;
  portal: RefObject<HTMLDivElement | null>;
}

const SHELF = new Vector3(...BOOK_HINGE);
/** How far (m) it is drawn straight out of the shelf before it turns: clear of its neighbours and of the shelf's side. */
const PULL = 0.45;
/** The room's light on the shelf: next to none, and less further in. */
const SHELF_LIGHT = new Color(0.07, 0.05, 0.045);
const SHELF_SHADE = 0.85;
/** Pointed at, it has to show that it opens. */
const SHELF_HOVER = HOVER * 2;
const FULL_LIGHT = new Color(1, 1, 1);

/** The book that opens About: slides off the shelf and opens on its way to the hand. */
export function BookRig({ model, lit, held, reducedMotion, onArrive, screen, portal }: BookRigProps & { lit: boolean }) {
  const { width, height } = useThree((s) => s.size);
  const size = heldSize(width, height, BOOK_ASPECT);
  const heldAt = useMemo(
    () => heldTransform(OBJECTS.about.camera, [2 * BOOK_PAGE.w, BOOK_PAGE.h], 0, "-z", heldSize(width, height, BOOK_ASPECT).fill, width / height),
    [width, height],
  );
  const outer = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  // Everything follows from `p` (0 on the shelf, 1 in the hand), so a flight turned back midway cannot jump.
  const state = useRef<{ p: number; held: boolean; flight: { from: number; clock: FlightClock } | null }>({ p: 0, held: false, flight: null });
  const [light] = useState(() => new Color());
  const shade = useRef({ value: SHELF_SHADE });
  useEffect(() => {
    for (const half of [model.left, model.right]) setDepthShade(half, 0.01, -BOOK_PAGE.w, shade.current);
  }, [model]);
  const onArriveRef = useRef(onArrive);
  useLayoutEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  useFrame(({ invalidate }, delta) => {
    if (!outer.current || !left.current || !right.current) return;
    const s = state.current;
    if (held !== s.held) {
      s.held = held;
      s.flight = { from: s.p, clock: { elapsed: null, duration: reducedMotion ? 0 : FLIGHT_S } };
    }
    let landed = false;
    if (s.flight) {
      const { t, done } = stepFlight(s.flight.clock, delta);
      s.p = s.flight.from + (Number(held) - s.flight.from) * t;
      landed = done;
      if (done) s.flight = null;
      // Also on arrival: the pages' HTML follows one frame behind.
      invalidate();
    }

    const { pull, fly, open } = bookPath(s.p);
    const g = outer.current;
    g.position.copy(SHELF);
    g.position.z += PULL * pull;
    g.position.lerp(heldAt.position, fly);
    g.quaternion.identity().slerp(heldAt.quaternion, fly);
    left.current.rotation.y = (-Math.PI / 2) * open;
    right.current.rotation.y = (Math.PI / 2) * open;
    light.lerpColors(SHELF_LIGHT, FULL_LIGHT, fly).multiplyScalar(lit && !held ? SHELF_HOVER : 1);
    shade.current.value = SHELF_SHADE * (1 - fly);
    setTint(model.left, light);
    setTint(model.right, light);
    if (landed) onArriveRef.current(held);
  });

  return (
    <group ref={outer} position={BOOK_HINGE}>
      <group ref={left}>
        <primitive object={model.left} />
      </group>
      <group ref={right}>
        <primitive object={model.right} />
      </group>
      {screen && (
        <ScreenHtml
          portal={portal}
          position={[0, 0, -0.002]}
          rotation={[0, Math.PI, 0]}
          // Scaled by height, the side heldSize fits; pixel snapping leaves the width a hair off.
          worldWidth={(BOOK_PAGE.h * size.width) / size.height}
          layoutWidth={size.width}
          isFlat={() => state.current.held && state.current.flight === null}
        >
          {screen}
        </ScreenHtml>
      )}
    </group>
  );
}
