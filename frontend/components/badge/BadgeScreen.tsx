"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { BADGE_ASPECT, BADGE_STRIPS, jobYears } from "@/lib/badges";
import { initials } from "@/lib/desktop";
import { heldSize } from "@/lib/held";
import type { Experience, RawImage } from "@/lib/portfolio";
import { RichText } from "@/components/ui/RichText";
import { SanityImage } from "@/components/ui/SanityImage";

const ARROW = "rounded-full p-2 text-primary hover:bg-line disabled:opacity-30 disabled:hover:bg-transparent";

interface BadgeScreenProps {
  job: Experience;
  index: number;
  count: number;
  /** Whose badge it is. */
  name: string;
  photo?: RawImage;
  /** The badge has been lifted into place: it can be used. */
  ready: boolean;
  /** Printed while the badge is held or on its way up; fades out as it goes back. */
  visible: boolean;
  onGo: (index: number) => void;
}

const measure = () => heldSize(window.innerWidth, window.innerHeight, BADGE_ASPECT);

/** One job, printed on its 3D ID badge by DesktopScene and laid out at its held size so text is 1:1. */
export function BadgeScreen({ job, index, count, name, photo, ready, visible, onGo }: BadgeScreenProps) {
  const [{ width, height }, setSize] = useState(measure);
  const scrollRef = useRef<HTMLDivElement>(null);
  const years = jobYears(job);
  const title = job.company || job.position || "Experience";

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (ready) scrollRef.current?.focus({ preventScroll: true });
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const to = e.key === "ArrowLeft" ? index - 1 : e.key === "ArrowRight" ? index + 1 : -1;
      if (to >= 0 && to < count) onGo(to);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, index, count, onGo]);

  return (
    <section
      aria-label={`Experience: ${title}`}
      inert={!ready}
      className={`flex flex-col overflow-hidden bg-surface text-text-primary transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450 starting:opacity-0" : "opacity-0 duration-350"
      }`}
      // Rounded like the modelled card (0.018 on 0.22, BADGE in lib/room.ts).
      style={{ width, height, borderRadius: (width * 0.018) / 0.22 }}
    >
      <header
        className="relative flex h-[22%] shrink-0 items-center justify-center px-6 pt-6 text-primary-ink"
        style={{ background: BADGE_STRIPS[index % BADGE_STRIPS.length] }}
      >
        <span aria-hidden="true" className="absolute top-4 h-2.5 w-16 rounded-full bg-background" />
        <p className="line-clamp-2 text-center font-display text-3xl leading-tight text-balance">{title}</p>
      </header>

      <div className="flex shrink-0 items-center gap-4 border-b border-line px-6 py-5">
        {photo?.asset?._ref ? (
          <SanityImage image={photo} width={160} alt="" className="h-20 w-20 shrink-0 rounded-md object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-line font-display text-2xl text-primary">
            {initials(name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm text-text-secondary">{name}</p>
          {job.position && job.company && <h2 className="line-clamp-2 font-display text-xl leading-snug text-text-primary">{job.position}</h2>}
          {years && <p className="mt-1 font-mono text-xs uppercase tracking-wide text-primary">{years}</p>}
        </div>
      </div>

      <div ref={scrollRef} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-6 py-5 -outline-offset-2! [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
        <RichText value={job.description ?? []} className="text-base leading-relaxed" />
      </div>

      {count > 1 && (
        <nav aria-label="Jobs" className="flex shrink-0 items-center justify-center gap-4 border-t border-line py-2">
          <button type="button" aria-label="Previous job" disabled={index === 0} onClick={() => onGo(index - 1)} className={ARROW}>
            <ChevronLeftIcon aria-hidden="true" className="h-5 w-5" />
          </button>
          <span className="font-mono text-xs text-text-secondary tabular-nums">
            {index + 1} / {count}
          </span>
          <button type="button" aria-label="Next job" disabled={index === count - 1} onClick={() => onGo(index + 1)} className={ARROW}>
            <ChevronRightIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        </nav>
      )}
    </section>
  );
}
