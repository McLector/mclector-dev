import { useId, useState } from "react";
import { motion } from "motion/react";
import type { Project, ProjectCategory } from "@/content/types";
import { BentoCard } from "@/components/ui/BentoCard";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { useHashRoute } from "@/lib/useHashRoute";
import { useMotion } from "@/lib/useMotion";
import { ProjectIcon } from "./ProjectIcon";
import { StackLogos } from "./StackLogos";
import { StatusBadge } from "./StatusBadge";
import { categoryLabel, orderProjects, presentCategories } from "./projectMeta";
import { projectLayoutId } from "./thumbnail";

type Filter = ProjectCategory | "all";

const ROW_HOVER =
  "hover:bg-[color-mix(in_oklab,var(--color-text-primary)_8%,transparent)] focus-visible:bg-[color-mix(in_oklab,var(--color-text-primary)_8%,transparent)]";
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-blue)]";

/**
 * The "work" card: a launcher, not a detail view. A row's only job is to write `#/project/:id`; <ProjectOverlay>
 * (mounted separately in App.tsx) reacts to that, which is what makes every project a shareable, Back-able URL.
 *
 * By default it lists the featured projects as rich rows: icon, title, type, subtitle, stack logos and status.
 * "View all" expands the card in place to every project, featured first, and only then shows the type filter,
 * so the default view stays three calm rows that fit the fixed-height desktop column without scrolling.
 */
export function ProjectsCard({ projects }: { projects: Project[] }) {
  const { openProject } = useHashRoute();
  // Shared-layout ids only while Animations is on: with them, motion slides the icons on every reflow (expanding,
  // filtering), which is motion the visitor did not ask for when the toggle is off.
  const { on: animationsOn } = useMotion();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const listId = useId();

  const featured = projects.filter((project) => project.featured);
  const everything = orderProjects(projects);
  const canExpand = everything.length > featured.length;
  const categories = presentCategories(everything);
  const visible = expanded
    ? everything.filter((project) => filter === "all" || project.category === filter)
    : featured;

  const toggle = () => {
    setExpanded((was) => !was);
    // The filter belongs to the expanded view; collapsing always returns to the plain featured list.
    setFilter("all");
  };

  return (
    <BentoCard area="work" as="section" grow>
      <div className="flex h-full flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Eyebrow as="h2">Latest projects</Eyebrow>
          {featured.length > 0 && <span className="count font-mono">{featured.length} featured</span>}
        </div>

        {expanded && categories.length > 1 && (
          <div role="group" aria-label="Filter projects by type" className="flex flex-wrap gap-[3px]">
            {(["all", ...categories] as const).map((value) => {
              const pressed = filter === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setFilter(value)}
                  className={`rounded-full px-[7px] py-[3px] text-[10px] font-medium ring-1 transition-[color,background-color] duration-200 ${FOCUS_RING} ${
                    pressed
                      ? "bg-[var(--btn-bg)] text-[var(--btn-ink)] ring-transparent"
                      : `text-[var(--color-text-secondary)] ring-[var(--glass-border)] ${ROW_HOVER}`
                  }`}
                >
                  {value === "all" ? "All" : categoryLabel(value)}
                </button>
              );
            })}
          </div>
        )}

        {(projects.length === 0 || (!expanded && featured.length === 0)) && (
          <p
            data-testid="projects-empty"
            className="rounded-[var(--radius-card)] border border-dashed border-[var(--glass-border)] p-4 text-xs text-[var(--color-text-muted)]"
          >
            Projects are being written up — check back soon.
          </p>
        )}

        {projects.length > 0 && (
          <motion.ul
            id={listId}
            data-testid="projects-list"
            hidden={visible.length === 0}
            layoutScroll={animationsOn}
            className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1"
          >
            {visible.map((project) => (
              <li key={project.id}>
                <button
                  type="button"
                  data-testid={`project-row-${project.id}`}
                  data-project-row={project.id}
                  aria-haspopup="dialog"
                  onClick={() => openProject(project.id)}
                  className={`group flex w-full items-start gap-2.5 rounded-xl px-1.5 py-2 text-left transition-[color,background-color,box-shadow,transform] duration-200 active:scale-[0.98] ${ROW_HOVER} ${FOCUS_RING}`}
                >
                  <ProjectIcon
                    project={project}
                    testId={`project-thumb-${project.id}`}
                    layoutId={animationsOn ? projectLayoutId(project.id) : undefined}
                    className="size-10 rounded-[11px] transition-shadow group-hover:ring-[var(--hover-ring)]"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-[12.5px] font-semibold text-[var(--color-text-primary)]">
                        {project.title}
                      </span>
                      <span className="shrink-0 rounded-[4px] px-[5px] py-[3px] font-mono text-[8px] font-bold uppercase leading-none tracking-[0.12em] text-[var(--color-text-muted)] ring-1 ring-[var(--glass-border)]">
                        {categoryLabel(project.category)}
                      </span>
                    </span>
                    <span className="truncate text-[10.5px] text-[var(--color-text-muted)]">{project.subtitle}</span>
                    <span className="mt-1.5 flex items-center justify-between gap-2">
                      <StackLogos stack={project.stack} className="text-[var(--color-text-muted)]" />
                      <StatusBadge
                        status={project.status}
                        className="ml-auto font-mono text-[8.5px] font-bold uppercase tracking-[0.1em] text-[var(--color-text-muted)]"
                      />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}

        {canExpand && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={toggle}
            className={`shrink-0 rounded-[10px] bg-[var(--tile-bg)] px-2 py-[7px] font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-[var(--color-text-secondary)] ring-1 ring-[var(--glass-border)] transition-[color,background-color,transform] duration-200 active:scale-[0.98] ${ROW_HOVER} ${FOCUS_RING}`}
          >
            {expanded
              ? "Show featured only"
              : `View all ${everything.length} ${everything.length === 1 ? "project" : "projects"}`}
          </button>
        )}
      </div>
    </BentoCard>
  );
}
