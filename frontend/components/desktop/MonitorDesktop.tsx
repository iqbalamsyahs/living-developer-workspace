"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { ArrowLeftIcon } from "@radix-ui/react-icons";
import type { ContentItem } from "@/lib/portfolio";
import { initialWindows, screenRect, topWindow, windowsReducer, type Rect, type WindowAction } from "@/lib/desktop";
import { ProjectsApp } from "@/components/desktop/ProjectsApp";
import { ProjectWindow } from "@/components/desktop/ProjectWindow";

interface MonitorDesktopProps {
  projects: ContentItem[];
  brand: string;
  onExit: () => void;
}

/** Top bar height (px); the windows' area is the overlay minus this bar. */
const BAR = 40;

const viewportRect = (): Rect => screenRect(window.innerWidth, window.innerHeight);

/**
 * The monitor's screen as a DOM overlay, placed on the rect the head-on camera pose leaves the 3D
 * screen in. Owns Esc while open: closes the top window, then exits the monitor.
 */
export function MonitorDesktop({ projects, brand, onExit }: MonitorDesktopProps) {
  const [rect, setRect] = useState<Rect>(viewportRect);
  const [state, dispatch] = useReducer(windowsReducer, rect, (r) => initialWindows({ width: r.width, height: r.height - BAR }));
  const rootRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);

  // Keyboard users land inside the desktop: first thumbnail, else the region itself.
  useEffect(() => {
    const root = rootRef.current;
    (root?.querySelector<HTMLElement>("[data-project]") ?? root)?.focus({ preventScroll: true });
  }, []);

  // Dim the screen, then hand back to the room; reduced motion has no animation to wait for.
  const exit = () => {
    if (leaving) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onExit();
    else setLeaving(true);
  };
  const exitRef = useRef(exit);

  useEffect(() => {
    const onResize = () => {
      const r = viewportRect();
      setRect(r);
      dispatch({ type: "resize", width: r.width, height: r.height - BAR });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Closing unmounts the focused close button; hand focus to the next window, else the window's thumbnail.
  const close = (action: Extract<WindowAction, { type: "close" | "closeTop" }>) => {
    const closed = action.type === "close" ? action.id : topWindow(state)?.id;
    if (!closed) return;
    const next = topWindow(windowsReducer(state, action));
    dispatch(action);
    requestAnimationFrame(() => {
      const target = next
        ? document.getElementById(`win-${next.id}-close`)
        : document.querySelector<HTMLElement>(`[data-project="${CSS.escape(closed)}"]`);
      target?.focus();
    });
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
    exitRef.current = exit;
  });

  const hasWindow = state.windows.length > 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (hasWindow) closeRef.current({ type: "closeTop" });
      else exitRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasWindow]);

  const byId = new Map(projects.map((p) => [p.id, p]));
  const top = topWindow(state);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Proyek"
      tabIndex={-1}
      onAnimationEnd={(e) => {
        if (e.animationName === "desktop-leave") onExit();
      }}
      className={`${leaving ? "desktop-leave pointer-events-none" : "desktop-boot"} fixed outline-none z-20 flex flex-col overflow-hidden rounded-sm border border-line bg-background text-text-primary`}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface/80 px-4" style={{ height: BAR }}>
        <span className="font-display text-sm text-primary">{brand}</span>
        <span className="font-mono text-xs text-text-secondary">{top ? byId.get(top.id)?.title : "Proyek"}</span>
        <button
          type="button"
          onClick={exit}
          className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-sm text-text-secondary hover:bg-line hover:text-text-primary"
        >
          <ArrowLeftIcon aria-hidden="true" />
          Kembali ke kamar
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <ProjectsApp projects={projects} onOpen={(id) => dispatch({ type: "open", id })} />
        {state.windows.map((w) => {
          const project = byId.get(w.id);
          if (!project) return null;
          return (
            <ProjectWindow
              key={w.id}
              win={w}
              area={state.area}
              project={project}
              onFocus={() => {
                if (top?.id !== w.id) dispatch({ type: "focus", id: w.id });
              }}
              onClose={() => close({ type: "close", id: w.id })}
              onToggleMax={() => dispatch({ type: "toggleMax", id: w.id })}
              onMove={(x, y) => dispatch({ type: "move", id: w.id, x, y })}
            />
          );
        })}
      </div>
    </div>
  );
}
