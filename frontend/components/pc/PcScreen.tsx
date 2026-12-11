"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { PC_SLOTS, pcSize, type PcPart, type StackRow } from "@/lib/pc";
import { pcZone } from "@/lib/room";

interface PcScreenProps {
  rows: StackRow[];
  /** One sentence under the AI skills. */
  aiNote?: string;
  /** The camera has arrived: the PC can be used. */
  ready: boolean;
  /** Shown while the PC is open or opening; fades out as it closes. */
  visible: boolean;
  /** The component whose skills are showing. */
  picked: PcPart | null;
  onPick: (part: PcPart) => void;
  onHot: (part: PcPart | null) => void;
}

const measure = () => ({ ...pcSize(window.innerWidth, window.innerHeight), vh: window.innerHeight });

/** Share of the casing's width the card takes. */
const CARD = 0.7;

/**
 * Laid over the open casing by DesktopScene: a button on each 3D component, and the picked one's skills on a card over
 * the power supply's cover, tied to it by a line.
 */
export function PcScreen({ rows, aiNote, ready, visible, picked, onPick, onHot }: PcScreenProps) {
  const [{ width, height, vh }, setSize] = useState(measure);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Arriving lands keyboard focus on the component that is showing.
  useEffect(() => {
    if (ready) rootRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true });
  }, [ready]);

  const zones = PC_SLOTS.flatMap(({ part }) => {
    const row = rows.find((r) => r.part === part);
    if (!row) return [];
    const z = pcZone(part, height, vh);
    return [{ row, ...z, x: z.x + width / 2, y: z.y + height / 2 }];
  });
  const open = zones.find((z) => z.row.part === picked);
  // The card is centred under its component, inside the casing.
  const inset = 0.03 * width;
  const cardLeft = open ? Math.min(Math.max(open.x - (CARD * width) / 2, inset), width - CARD * width - inset) : 0;

  return (
    <section
      ref={rootRef}
      aria-label="Stack"
      inert={!ready}
      className={`relative text-text-primary transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450 starting:opacity-0" : "opacity-0 duration-350"
      }`}
      // Grows with the casing; the smallest text is 1em.
      style={{ width, height, fontSize: Math.max(14, height * 0.023) }}
    >
      {open && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-px bg-primary/70 transition-all duration-300 motion-reduce:transition-none"
          style={{ left: open.x, top: open.y + open.height / 2, bottom: 2 * inset }}
        />
      )}

      {zones.map(({ row, x, y, width: w, height: h }) => (
        <button
          key={row.part}
          type="button"
          aria-pressed={row.part === picked}
          onClick={() => onPick(row.part)}
          onPointerEnter={() => onHot(row.part)}
          onPointerLeave={() => onHot(null)}
          className="group absolute cursor-pointer rounded-sm"
          style={{ left: x - w / 2, top: y - h / 2, width: w, height: h }}
        >
          <span
            className={`absolute bottom-full mb-1 flex items-baseline gap-[0.4em] whitespace-nowrap rounded-sm border bg-background/85 px-[0.5em] leading-normal transition-colors group-hover:border-primary group-aria-pressed:border-primary group-aria-pressed:text-primary ${
              row.part === "fan" || row.part === "gpu" ? "left-0" : "left-1/2 -translate-x-1/2"
            } border-line`}
          >
            <span className="font-mono text-[0.87em] uppercase text-text-secondary">{row.part}</span>
            {row.label}
          </span>
        </button>
      ))}

      <div
        aria-live="polite"
        className="absolute flex max-h-[45%] flex-col overflow-hidden rounded-md border border-primary/60 bg-surface transition-[left] duration-300 empty:hidden motion-reduce:transition-none"
        style={{ left: cardLeft, width: CARD * width, bottom: inset }}
      >
        {open && (
          <div className="overflow-y-auto px-[1.1em] py-[0.7em] [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
            <h2 className="font-display text-[1.15em] leading-snug text-primary">{open.row.label}</h2>
            <p className="leading-snug [overflow-wrap:anywhere]">
              {open.row.items.map((item, k) => (
                // Wraps between skills, not inside one.
                <Fragment key={k}>
                  <span className="inline-block">
                    {item}
                    {k < open.row.items.length - 1 && " ·"}
                  </span>{" "}
                </Fragment>
              ))}
            </p>
            {open.row.part === "npu" && aiNote && <p className="mt-1 leading-snug text-pretty text-text-secondary">{aiNote}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
