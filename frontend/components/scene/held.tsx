import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Matrix4, Quaternion, Vector3 } from "three";
import { heldPosition } from "@/lib/held";
import { CAMERA_FOV, fitDistance, type CameraPose, type Vec3 } from "@/lib/room";

export interface ScreenHtmlProps {
  portal: RefObject<HTMLDivElement | null>;
  position: Vec3;
  rotation?: Vec3;
  /** Width of the glass in the scene, and of the HTML laid out on it (px). */
  worldWidth: number;
  layoutWidth: number;
  /** True once the glass rests centred and head-on at its layout size. */
  isFlat?: () => boolean;
  children: ReactNode;
}

/** drei mounts a screen on its own time: a canvas that had already gone still would never put it in place. */
function DrawOnMount({ invalidate }: { invalidate: (frames?: number) => void }) {
  useEffect(() => invalidate(2), [invalidate]);
  return null;
}

/** Live HTML stretched over a screen in the room. */
export function ScreenHtml({ portal, position, rotation, worldWidth, layoutWidth, isFlat, children }: ScreenHtmlProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const invalidate = useThree((s) => s.invalidate);
  // At rest the 3D matrices cancel out but for rounding, which is enough for Chrome to draw the screen at 1x and
  // blur it on high-density displays. Put it in the same place without them. Runs after drei's own frame.
  useFrame(({ size }) => {
    const content = contentRef.current;
    const inner = content?.parentElement;
    const outer = inner?.parentElement;
    if (!content || !inner || !outer || !isFlat?.()) return;
    outer.style.transform = "none";
    inner.style.transform = `translate(${(size.width - content.offsetWidth) / 2}px, ${(size.height - content.offsetHeight) / 2}px)`;
  });
  return (
    <Html
      ref={contentRef}
      transform
      portal={portal as RefObject<HTMLDivElement>}
      position={position}
      rotation={rotation}
      // drei draws 400 / distanceFactor CSS px per world unit.
      distanceFactor={(400 * worldWidth) / layoutWidth}
      // drei's overflow:hidden box could still be scrolled by focusing something inside it.
      wrapperClass="overflow-clip!"
      // Only the screen itself takes clicks: while it is inert, drei's box around it must not cover what hangs there.
      pointerEvents="none"
      className="*:pointer-events-auto"
      zIndexRange={[5, 0]}
    >
      <DrawOnMount invalidate={invalidate} />
      {children}
    </Html>
  );
}

export interface Transform {
  position: Vector3;
  quaternion: Quaternion;
}

/**
 * Where an object rests while held: the face on its local `normal` side, `lift` above its pivot, centred in the pose's
 * view and head-on, at the size `fill` gives a face of `w` × `h`.
 */
export function heldTransform(pose: CameraPose, [w, h]: [number, number], lift: number, normal: "x" | "y" | "-z", fill: number, aspect: number): Transform {
  const d = fitDistance(w, h, CAMERA_FOV, aspect, fill);
  const position = new Vector3(...heldPosition(pose, d + lift));
  const toCam = new Vector3(...pose.position).sub(position).normalize();
  const up = new Vector3(0, 1, 0).addScaledVector(toCam, -toCam.y).normalize();
  const basis = new Matrix4();
  if (normal === "y") {
    // Lying flat, its top edge at −z.
    const z = up.clone().negate();
    basis.makeBasis(new Vector3().crossVectors(toCam, z), toCam, z);
  } else {
    const side = new Vector3().crossVectors(toCam, up);
    if (normal === "x") basis.makeBasis(toCam, up, side);
    else basis.makeBasis(side, up, toCam.clone().negate());
  }
  return { position, quaternion: new Quaternion().setFromRotationMatrix(basis) };
}
