"use client";

import type { ContentItem } from "@/lib/portfolio";
import { initials } from "@/lib/desktop";
import { DETAIL_FLIGHT_S } from "@/lib/room";
import { ProjectPage } from "@/components/desktop/ProjectPage";
import { GrowLayer } from "@/components/ui/GrowLayer";
import { SanityImage } from "@/components/ui/SanityImage";

interface ProjectLayerProps {
  project: ContentItem;
  /** False while shrinking back; `onClosed` follows. */
  open: boolean;
  onBack: () => void;
  onClosed: () => void;
}

/** A project's page, growing out of its thumbnail in the list behind it and shrinking back into it. */
export function ProjectLayer({ project, open, onBack, onClosed }: ProjectLayerProps) {
  return (
    <GrowLayer
      open={open}
      seconds={DETAIL_FLIGHT_S}
      origin={(layer) => layer.parentElement?.querySelector(`[data-project="${CSS.escape(project.id)}"] [data-cover]`) ?? null}
      view={(thumbnail) => thumbnail.closest("ul")}
      onClosed={onClosed}
      cover={
        <div className="flex h-full items-center justify-center bg-surface font-display text-[8rem] text-primary">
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
      }
    >
      <ProjectPage project={project} onBack={onBack} />
    </GrowLayer>
  );
}
