"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ContentItem } from "@/lib/portfolio";
import { growStart, initials } from "@/lib/desktop";
import { DETAIL_FLIGHT_S } from "@/lib/room";
import { ProjectPage } from "@/components/desktop/ProjectPage";
import { SanityImage } from "@/components/ui/SanityImage";

interface ProjectLayerProps {
  project: ContentItem;
  /** False while shrinking back; `onClosed` follows. */
  open: boolean;
  onBack: () => void;
  onClosed: () => void;
}

/** The layer's growth, measured against the list behind it as it stands now. */
function growKeyframes(layer: HTMLElement, id: string): Keyframe[] {
  const screen = layer.parentElement;
  const thumbnail = screen?.querySelector(`[data-project="${CSS.escape(id)}"] [data-cover]`);
  const list = thumbnail?.closest("ul");
  const start =
    screen && thumbnail && list
      ? growStart(thumbnail.getBoundingClientRect(), list.getBoundingClientRect(), screen.getBoundingClientRect())
      : { opacity: 0 };
  return [start, { transform: "none", opacity: 1 }];
}

/** A project's page, growing out of its thumbnail in the list behind it and shrinking back into it. */
export function ProjectLayer({ project, open, onBack, onClosed }: ProjectLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  }, [onClosed]);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    const cover = coverRef.current;
    if (!layer || !cover) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timing: KeyframeAnimationOptions = {
      duration: reduced ? 0 : DETAIL_FLIGHT_S * 1000,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
      fill: "both",
    };
    const grow = layer.animate(growKeyframes(layer, project.id), timing);
    grow.onfinish = () => {
      if (grow.playbackRate < 0) onClosedRef.current();
    };
    animations.current = [grow, cover.animate([{ opacity: 1 }, { opacity: 0 }], timing)];
    return () => animations.current.forEach((a) => a.cancel());
  }, [project.id]);

  // Reversing the running animations turns an interrupted one around from where it is.
  useEffect(() => {
    const [grow] = animations.current;
    // Closing a page that had settled: the list may have reflowed under it since (a resize).
    if (!open && layerRef.current && grow?.playState === "finished" && grow.effect instanceof KeyframeEffect)
      grow.effect.setKeyframes(growKeyframes(layerRef.current, project.id));
    for (const a of animations.current) if (a.playbackRate > 0 !== open) a.reverse();
  }, [open, project.id]);

  return (
    <div ref={layerRef} inert={!open} className="absolute inset-0 origin-top-left overflow-hidden">
      <ProjectPage project={project} onBack={onBack} />
      <div
        ref={coverRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface font-display text-[8rem] text-primary"
      >
        {initials(project.title)}
        {project.coverImage?.asset?._ref && (
          <SanityImage
            image={project.coverImage}
            width={400}
            alt=""
            className="absolute inset-0 h-full w-full"
            aspect="16/9"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}
      </div>
    </div>
  );
}
