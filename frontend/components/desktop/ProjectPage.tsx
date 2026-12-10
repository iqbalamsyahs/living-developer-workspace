import { ArrowLeftIcon } from "@radix-ui/react-icons";
import type { ContentItem } from "@/lib/portfolio";
import { CONTEXT_LABELS } from "@/lib/desktop";
import { ProjectDetail } from "@/components/showcase/ProjectDetail";

interface ProjectPageProps {
  project: ContentItem;
  onBack: () => void;
}

/** One project filling the monitor. */
export function ProjectPage({ project, onBack }: ProjectPageProps) {
  const summary = project.body.length > 0 ? project.summary : undefined;
  return (
    <article aria-labelledby="project-title" className="flex h-full flex-col bg-surface">
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-background/60 px-3 py-2">
        <button
          id="project-back"
          type="button"
          onClick={onBack}
          className="flex shrink-0 items-center gap-1.5 rounded-sm px-2 py-1 text-sm text-text-secondary hover:bg-line hover:text-text-primary"
        >
          <ArrowLeftIcon aria-hidden="true" />
          Back to projects
        </button>
        <h2 id="project-title" className="min-w-0 flex-1 truncate font-display text-sm text-text-primary">
          {project.title}
        </h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(project.date || project.context || summary) && (
          <header className="border-b border-line px-8 pt-6 pb-5">
            <p className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wide text-text-secondary">
              {project.date && <span>{project.date}</span>}
              {project.context && <span className="rounded-sm border border-line px-1.5 py-0.5">{CONTEXT_LABELS[project.context]}</span>}
            </p>
            {summary && <p className="mt-3 max-w-[65ch] text-pretty text-sm leading-relaxed text-text-primary/90">{summary}</p>}
          </header>
        )}
        <ProjectDetail content={project} />
      </div>
    </article>
  );
}
