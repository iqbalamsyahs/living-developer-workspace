"use client";

import { useState } from "react";
import { ArrowLeftIcon } from "@radix-ui/react-icons";
import type { ContentItem } from "@/lib/portfolio";
import { PROJECT_CATEGORIES } from "@/lib/portfolio";
import {
  ALL_LABEL,
  CATEGORY_LABELS,
  CONTEXT_LABELS,
  countByCategory,
  filterProjects,
  initials,
  type CategoryFilter,
} from "@/lib/desktop";
import { SanityImage } from "@/components/ui/SanityImage";

interface ProjectsAppProps {
  projects: ContentItem[];
  onOpen: (id: string) => void;
  onExit: () => void;
}

const FILTERS: CategoryFilter[] = ["all", ...PROJECT_CATEGORIES];

/** The project list: category filters over a thumbnail grid. Sized in em, since the monitor scales it down. */
export function ProjectsApp({ projects, onOpen, onExit }: ProjectsAppProps) {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const counts = countByCategory(projects);
  const shown = filterProjects(projects, filter);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-[0.5em] border-b border-line bg-surface/80 px-[0.75em] py-[0.4em]">
        <button
          type="button"
          onClick={onExit}
          className="flex shrink-0 items-center gap-[0.4em] rounded-sm px-[0.5em] py-[0.3em] text-text-secondary hover:bg-line hover:text-text-primary"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-[1em]" />
          Back to room
        </button>
        <nav aria-label="Project categories" className="flex min-w-0 flex-wrap justify-end gap-[0.25em]">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-[0.4em] rounded-sm px-[0.5em] py-[0.3em] transition-colors ${
                filter === f ? "bg-primary/15 text-primary" : "text-text-secondary hover:bg-line/60 hover:text-text-primary"
              }`}
            >
              <span>{f === "all" ? ALL_LABEL : CATEGORY_LABELS[f]}</span>
              <span className="font-mono text-[0.95em]">{counts[f]}</span>
            </button>
          ))}
        </nav>
      </div>

      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-[0.75em] overflow-y-auto p-[0.75em]">
        {shown.length === 0 && <li className="col-span-full text-text-secondary">No projects in this category yet.</li>}
        {shown.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              data-project={p.id}
              onClick={() => onOpen(p.id)}
              className="group flex w-full flex-col gap-[0.4em] rounded-md p-[0.4em] text-left transition-colors hover:bg-line/60"
            >
              {/* Initials sit under the cover: shown while it loads, without one, or when it fails to load. */}
              <span data-cover className="relative block w-full overflow-hidden rounded-sm border border-line group-hover:border-primary/50">
                <span aria-hidden="true" className="flex aspect-video items-center justify-center bg-surface font-display text-[1.8em] text-primary">
                  {initials(p.title)}
                </span>
                {p.coverImage?.asset?._ref && (
                  <SanityImage
                    image={p.coverImage}
                    width={400}
                    alt=""
                    className="absolute inset-0 h-full w-full"
                    aspect="16/9"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </span>
              <span className="line-clamp-2 leading-snug text-text-primary">{p.title}</span>
              {p.context && (
                <span className="w-fit rounded-sm border border-line px-[0.35em] font-mono text-[0.95em] text-text-secondary">
                  {CONTEXT_LABELS[p.context]}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
