"use client";

import { useEffect, useRef, useState } from "react";
import type { ContentItem } from "@/lib/portfolio";
import { listFontPx, screenSize } from "@/lib/desktop";
import { ProjectLayer } from "@/components/desktop/ProjectLayer";
import { ProjectsApp } from "@/components/desktop/ProjectsApp";

interface MonitorScreenProps {
  projects: ContentItem[];
  /** The open project, or null for the list. */
  projectId: string | null;
  /** The camera has arrived: the screen can be used. */
  ready: boolean;
  /** Lit while the camera is on or heading to the monitor; fades out as it leaves. */
  visible: boolean;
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
export function MonitorScreen({ projects, projectId, ready, visible, onOpen, onBack, onExit }: MonitorScreenProps) {
  const [{ width, height, fontSize }, setSize] = useState(measure);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastOpened = useRef<string | null>(null);
  // The project on screen: outlives `projectId` while it shrinks back into the list.
  const [shownId, setShownId] = useState(projectId);
  if (projectId && shownId !== projectId) setShownId(projectId);
  const shown = projects.find((p) => p.id === shownId);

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

  // HTML always draws over the canvas, and the PC stands in front of the screen when seen from across the room:
  // light up only for the last stretch of the flight in, and go dark early on the way out.
  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Projects"
      inert={!ready}
      className={`relative overflow-hidden bg-background text-text-primary transition-opacity ease-in-out motion-reduce:transition-none ${
        visible ? "opacity-100 delay-600 duration-450 starting:opacity-0" : "opacity-0 duration-350"
      }`}
      style={{ width, height }}
    >
      <div className="h-full" inert={projectId != null} style={{ fontSize }}>
        <ProjectsApp projects={projects} onOpen={onOpen} onExit={onExit} />
      </div>
      {shown && (
        <ProjectLayer
          key={shown.id}
          project={shown}
          open={projectId != null}
          onBack={onBack}
          onClosed={() => setShownId(null)}
        />
      )}
    </div>
  );
}
