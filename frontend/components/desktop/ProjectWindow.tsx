"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { Cross2Icon, EnterFullScreenIcon, ExitFullScreenIcon } from "@radix-ui/react-icons";
import type { ContentItem } from "@/lib/portfolio";
import { CONTEXT_LABELS, windowSize, type DesktopWindow, type Size } from "@/lib/desktop";
import { ProjectDetail } from "@/components/showcase/ProjectDetail";

interface ProjectWindowProps {
  win: DesktopWindow;
  area: Size;
  project: ContentItem;
  onFocus: () => void;
  onClose: () => void;
  onToggleMax: () => void;
  onMove: (x: number, y: number) => void;
}

/** One draggable project window inside the desktop area. */
export function ProjectWindow({ win, area, project, onFocus, onClose, onToggleMax, onMove }: ProjectWindowProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const size = win.maximized ? area : windowSize(area);
  const titleId = `win-${project.id}-title`;

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (win.maximized || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - win.x, dy: e.clientY - win.y };
  };
  const moveDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) onMove(e.clientX - drag.current.dx, e.clientY - drag.current.dy);
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      onPointerDownCapture={onFocus}
      onFocusCapture={onFocus}
      className="absolute flex flex-col overflow-hidden rounded-md border border-line bg-surface shadow-2xl shadow-black/50"
      style={{
        left: win.maximized ? 0 : win.x,
        top: win.maximized ? 0 : win.y,
        width: size.width,
        height: size.height,
        zIndex: win.z,
      }}
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest("button")) onToggleMax();
        }}
        className={`flex shrink-0 select-none items-center gap-2 border-b border-line bg-background/60 px-3 py-2 ${win.maximized ? "" : "cursor-grab active:cursor-grabbing"}`}
      >
        <h2 id={titleId} className="min-w-0 flex-1 truncate font-display text-sm text-text-primary">
          {project.title}
        </h2>
        <button
          type="button"
          onClick={onToggleMax}
          aria-label={win.maximized ? "Restore" : "Maximize"}
          className="rounded-sm p-1.5 text-text-secondary hover:bg-line hover:text-text-primary"
        >
          {win.maximized ? <ExitFullScreenIcon aria-hidden="true" /> : <EnterFullScreenIcon aria-hidden="true" />}
        </button>
        <button
          ref={closeRef}
          id={`win-${project.id}-close`}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-sm p-1.5 text-text-secondary hover:bg-line hover:text-text-primary"
        >
          <Cross2Icon aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(project.date || project.context || (project.summary && project.body.length > 0)) && (
          <header className="border-b border-line px-8 pt-6 pb-5">
            <p className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wide text-text-secondary">
              {project.date && <span>{project.date}</span>}
              {project.context && <span className="rounded-sm border border-line px-1.5 py-0.5">{CONTEXT_LABELS[project.context]}</span>}
            </p>
            {project.summary && project.body.length > 0 && (
              <p className="mt-3 max-w-[65ch] text-pretty text-sm leading-relaxed text-text-primary/90">{project.summary}</p>
            )}
          </header>
        )}
        <ProjectDetail content={project} />
      </div>
    </section>
  );
}
