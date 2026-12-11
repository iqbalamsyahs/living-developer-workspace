"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { PC_LIGHT_MS, PC_LIGHT_STEP_MS, PC_PARTS_WIDTH, PC_SLOTS, pcSize, type PcPart, type StackRow } from "@/lib/pc";

interface PcScreenProps {
  rows: StackRow[];
  /** One sentence under the AI skills. */
  aiNote?: string;
  /** The camera has arrived: the list can be used. */
  ready: boolean;
  /** Shown while the PC is open or opening; fades out as it closes. */
  visible: boolean;
  hot: PcPart | null;
  onHot: (part: PcPart | null) => void;
}

const measure = () => pcSize(window.innerWidth, window.innerHeight);

/** The skills, laid over the open casing by DesktopScene: each row lines up with its 3D component, which shows through on the left. */
export function PcScreen({ rows, aiNote, ready, visible, hot, onHot }: PcScreenProps) {
  const [{ width, height }, setSize] = useState(measure);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (ready) rootRef.current?.focus({ preventScroll: true });
  }, [ready]);

  return (
    <section
      ref={rootRef}
      aria-label="Stack"
      tabIndex={-1}
      inert={!ready}
      className={`relative outline-none! transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450" : "opacity-0 duration-350"
      }`}
      // Grows with the casing; the smallest text is 1em.
      style={{ width, height, fontSize: Math.max(14, height * 0.023) }}
    >
      {PC_SLOTS.map(({ part, share }, i) => {
        const row = rows.find((r) => r.part === part);
        if (!row) return null;
        const above = PC_SLOTS.slice(0, i).reduce((sum, s) => sum + s.share, 0);
        return (
          <div
            key={part}
            onPointerEnter={() => onHot(part)}
            onPointerLeave={() => onHot(null)}
            className="absolute inset-x-0 transition-opacity duration-300 starting:opacity-0 motion-reduce:transition-none"
            style={{ top: `${above * 100}%`, height: `${share * 100}%`, paddingLeft: `${PC_PARTS_WIDTH * 100}%`, transitionDelay: `${PC_LIGHT_MS + i * PC_LIGHT_STEP_MS}ms` }}
          >
            <div
              className={`flex h-full flex-col overflow-y-auto pl-5 pr-5 transition-opacity duration-150 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin] motion-reduce:transition-none ${
                hot && hot !== part ? "opacity-50" : ""
              }`}
            >
              <div className="my-auto py-1">
                <h2 className="flex items-baseline gap-2 font-display text-[1.15em] leading-snug text-primary">
                  <span className="font-mono text-[0.87em] text-text-secondary uppercase">{part}</span>
                  {row.label}
                </h2>
                <p className="leading-snug text-text-primary [overflow-wrap:anywhere]">
                  {row.items.map((item, k) => (
                    // Wraps between skills, not inside one.
                    <Fragment key={k}>
                      <span className="inline-block">
                        {item}
                        {k < row.items.length - 1 && " ·"}
                      </span>{" "}
                    </Fragment>
                  ))}
                </p>
                {part === "npu" && aiNote && <p className="mt-1 leading-snug text-pretty text-text-secondary">{aiNote}</p>}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
