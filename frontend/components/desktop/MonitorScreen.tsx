"use client";

import { useEffect, useRef, useState } from "react";
import type { ContentItem } from "@/lib/portfolio";
import { listFontPx, screenSize } from "@/lib/desktop";
import { ProjectPage } from "@/components/desktop/ProjectPage";
import { ProjectsApp } from "@/components/desktop/ProjectsApp";

interface MonitorScreenProps {
  projects: ContentItem[];
  /** The open project, or null for the list. */
  projectId: string | null;
  /** The camera has arrived: the screen can be used. */
  ready: boolean;
  onOpen: (id: string) => void;
  onBack: () => void;
  onExit: () => void;
}

const measure = () => ({
  ...screenSize(window.innerWidth, window.innerHeight),
  fontSize: listFontPx(window.innerWidth, window.innerHeight),
});

/**
 * What the 3D monitor shows: the project list, with one project opening over it. Rendered on the monitor's
 * surface by DesktopScene, laid out at its size in the detail pose so that project text is 1:1.
 */
export function MonitorScreen({ projects, projectId, ready, onOpen, onBack, onExit }: MonitorScreenProps) {
  const [{ width, height, fontSize }, setSize] = useState(measure);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastOpened = useRef<string | null>(null);
  const project = projects.find((p) => p.id === projectId);

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Each arrival puts keyboard focus where the visitor continues.
  useEffect(() => {
    if (projectId) lastOpened.current = projectId;
    if (!ready) return;
    const find = (selector: string) => rootRef.current?.querySelector<HTMLElement>(selector);
    const last = lastOpened.current;
    const target = projectId
      ? find("#project-back")
      : ((last ? find(`[data-project="${CSS.escape(last)}"]`) : null) ?? find("[data-project]") ?? find("[aria-pressed=true]"));
    target?.focus({ preventScroll: true });
  }, [ready, projectId]);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Projects"
      inert={!ready}
      className="relative overflow-hidden bg-background text-text-primary"
      style={{ width, height }}
    >
      <div className="h-full" inert={project != null} style={{ fontSize }}>
        <ProjectsApp projects={projects} onOpen={onOpen} onExit={onExit} />
      </div>
      {project && (
        <div className="absolute inset-0">
          <ProjectPage project={project} onBack={onBack} />
        </div>
      )}
    </div>
  );
}
