"use client";

import { useState } from "react";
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
}

const FILTERS: CategoryFilter[] = ["all", ...PROJECT_CATEGORIES];

/** The "Projects" app filling the desktop: category sidebar + thumbnail grid. */
export function ProjectsApp({ projects, onOpen }: ProjectsAppProps) {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const counts = countByCategory(projects);
  const shown = filterProjects(projects, filter);

  return (
    <div className="flex h-full min-h-0">
      <nav aria-label="Project categories" className="flex w-48 shrink-0 flex-col gap-1 border-r border-line p-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`flex items-center justify-between rounded-sm px-3 py-2 text-left text-sm transition-colors ${
              filter === f ? "bg-primary/15 text-primary" : "text-text-secondary hover:bg-line/60 hover:text-text-primary"
            }`}
          >
            <span>{f === "all" ? ALL_LABEL : CATEGORY_LABELS[f]}</span>
            <span className="font-mono text-xs">{counts[f]}</span>
          </button>
        ))}
      </nav>

      <ul className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4 overflow-y-auto p-4">
        {shown.length === 0 && <li className="col-span-full text-sm text-text-secondary">No projects in this category yet.</li>}
        {shown.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              data-project={p.id}
              onClick={() => onOpen(p.id)}
              className="group flex w-full flex-col gap-2 rounded-md p-2 text-left transition-colors hover:bg-line/60"
            >
              {/* Initials sit under the cover: shown while it loads, without one, or when it fails to load. */}
              <span className="relative block overflow-hidden rounded-sm border border-line group-hover:border-primary/50">
                <span aria-hidden="true" className="flex aspect-video items-center justify-center bg-surface font-display text-2xl text-primary">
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
              <span className="line-clamp-2 text-sm text-text-primary">{p.title}</span>
              {p.context && (
                <span className="w-fit rounded-sm border border-line px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide text-text-secondary">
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
