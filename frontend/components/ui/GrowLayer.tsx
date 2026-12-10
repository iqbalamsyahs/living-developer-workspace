"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, type ReactNode } from "react";
import { growStart } from "@/lib/desktop";

interface GrowLayerProps {
  /** False while shrinking back; `onClosed` follows. */
  open: boolean;
  seconds: number;
  /** What the layer grows from and shrinks into; null falls back to a fade. */
  origin: (layer: HTMLElement) => Element | null;
  /** The box the origin must be showing in, or it counts as missing. */
  view: (origin: Element) => Element | null;
  /** Drawn over the layer at its smallest, fading away as it grows: looks like the origin. */
  cover?: ReactNode;
  onClosed: () => void;
  className?: string;
  children: ReactNode;
}

/** A layer filling its parent that grows out of an element behind it and shrinks back into it. Key it by content. */
export function GrowLayer({ open, seconds, origin, view, cover, onClosed, className = "", children }: GrowLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);

  /** The growth, measured against what is behind the layer as it stands now. */
  const keyframes = useEffectEvent((layer: HTMLElement): Keyframe[] => {
    const screen = layer.parentElement;
    const from = origin(layer);
    const box = from && view(from);
    const start =
      screen && from && box
        ? growStart(from.getBoundingClientRect(), box.getBoundingClientRect(), screen.getBoundingClientRect())
        : { opacity: 0 };
    return [start, { transform: "none", opacity: 1 }];
  });
  const closed = useEffectEvent(onClosed);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    const coverEl = coverRef.current;
    if (!layer || !coverEl) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timing: KeyframeAnimationOptions = {
      duration: reduced ? 0 : seconds * 1000,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
      fill: "both",
    };
    const grow = layer.animate(keyframes(layer), timing);
    grow.onfinish = () => {
      if (grow.playbackRate < 0) closed();
    };
    animations.current = [grow, coverEl.animate([{ opacity: 1 }, { opacity: 0 }], timing)];
    return () => animations.current.forEach((a) => a.cancel());
  }, [seconds]);

  // Reversing the running animations turns an interrupted one around from where it is.
  useEffect(() => {
    const [grow] = animations.current;
    // Closing a layer that had settled: what is behind it may have changed since (a resize, another screen).
    if (!open && layerRef.current && grow?.playState === "finished" && grow.effect instanceof KeyframeEffect)
      grow.effect.setKeyframes(keyframes(layerRef.current));
    for (const a of animations.current) if (a.playbackRate > 0 !== open) a.reverse();
  }, [open]);

  return (
    <div ref={layerRef} inert={!open} className={`absolute inset-0 origin-top-left overflow-hidden ${className}`}>
      {children}
      <div ref={coverRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
        {cover}
      </div>
    </div>
  );
}
