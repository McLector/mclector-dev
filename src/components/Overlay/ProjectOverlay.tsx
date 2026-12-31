import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import type { Project, ProjectLink } from "@/content/types";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useMotion } from "@/lib/useMotion";
import { projectHash, useHashRoute } from "@/lib/useHashRoute";
import { SkillIcon } from "@/features/skills/SkillIcon";
import { ProjectIcon } from "@/features/projects/ProjectIcon";
import { StatusBadge } from "@/features/projects/StatusBadge";
import { categoryLabel, orderProjects, stackIconSlug } from "@/features/projects/projectMeta";
import { projectLayoutId } from "@/features/projects/thumbnail";
import { CopyLinkButton } from "./CopyLinkButton";
import { ProjectGallery } from "./ProjectGallery";

/**
 * The project detail view: a split view with the screenshots on the left and the story on the right (stacked on a
 * phone). Always mounted (App.tsx) and driven entirely by the `#/project/:id` hash, so a deep link, a Back press
 * and a row click all arrive through one path.
 *
 * `useHashRoute` reports the raw slug; VALIDATING it is this component's job (see src/lib/useHashRoute.ts). A
 * slug that matches no project renders nothing at all, so the grid shows through, per docs/contracts.md ("an
 * unknown slug renders the grid, not an error").
 *
 * Previous/next (buttons, or ← and → when focus is not in the gallery) walk the featured projects when the visit
 * started on one, otherwise every project, featured first. They REPLACE the history entry, so Back closes the
 * popup rather than stepping back through each project viewed.
 */

/** External links open in a new tab; `mailto:`/`tel:` hand off to the OS instead. */
function isExternal(href: ProjectLink["href"]): boolean {
  return /^https?:/i.test(href);
}

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-blue)]";
const SOFT_HOVER = "hover:bg-[color-mix(in_oklab,var(--color-text-primary)_8%,transparent)]";
const SECTION_TITLE =
  "mb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-text-muted)]";
const PILL =
  "inline-flex items-center gap-[7px] rounded-full px-4 py-2 text-xs font-semibold ring-1 ring-[var(--glass-border)] transition-[color,background-color,box-shadow,transform] duration-200 active:scale-[0.97]";

export function ProjectOverlay({ projects }: { projects: Project[] }) {
  const { openProjectId, switchProject, close } = useHashRoute();
  // The Animations toggle (never the OS setting): off swaps the large open/close motion and the shared-element
  // icon morph for a plain quick fade.
  const { on: animationsOn } = useMotion();
  const animationsOff = !animationsOn;

  // Any project opens, featured or not; only the previous/next cycle is narrowed (below).
  const order = orderProjects(projects);
  const project = openProjectId === null ? undefined : order.find((candidate) => candidate.id === openProjectId);
  const open = project !== undefined;

  // Which project this visit opened with, and whether the visitor has since switched. Once they have, the icon
  // stops morphing: the row it would morph from sits behind the scrim, so it would fly in from nowhere visible.
  const [visit, setVisit] = useState<{ first: string; switched: boolean } | null>(null);
  if (open && visit === null) setVisit({ first: project.id, switched: false });
  if (open && visit !== null && !visit.switched && project.id !== visit.first) {
    setVisit({ first: visit.first, switched: true });
  }
  if (!open && visit !== null) setVisit(null);
  const switched = open && visit !== null && (visit.switched || project.id !== visit.first);
  const morph = animationsOn && !switched;

  // Previous/next keep a visit that started on a featured project among the featured ones, so browsing never
  // lands on a project the card deliberately keeps behind "View all". A visit that started on one of those walks
  // every project, as does any moment the open project is not featured itself.
  const featuredOrder = order.filter((candidate) => candidate.featured);
  const firstId = visit?.first ?? project?.id;
  const startedFeatured = order.some((candidate) => candidate.id === firstId && candidate.featured);
  const cycle = project?.featured && startedFeatured && featuredOrder.length > 1 ? featuredOrder : order;
  const at = project ? cycle.indexOf(project) : -1;
  const prev = at !== -1 && cycle.length > 1 ? cycle[(at - 1 + cycle.length) % cycle.length] : undefined;
  const next = at !== -1 && cycle.length > 1 ? cycle[(at + 1) % cycle.length] : undefined;

  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  /** The element that had focus when we opened, so we can hand it back. */
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useFocusTrap(dialogRef, open);

  // Page-level side effects of being open: the grid behind is inert (out of the tab order AND the a11y tree), the
  // body does not scroll behind the dialog, and focus comes back where it started. All undone by the cleanup,
  // including on unmount.
  useEffect(() => {
    if (!open) return;

    restoreFocusRef.current = document.activeElement as HTMLElement | null;

    // App.tsx's <main> is a stable landmark; querying it keeps the overlay self-contained.
    const background = document.querySelector("main");
    background?.setAttribute("inert", "");

    const previousOverflow = document.body.style.overflow;
    const previousGutter = document.body.style.scrollbarGutter;
    document.body.style.overflow = "hidden";
    document.body.style.scrollbarGutter = "stable";

    return () => {
      background?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      document.body.style.scrollbarGutter = previousGutter;

      const toRestore = restoreFocusRef.current;
      restoreFocusRef.current = null;
      if (toRestore && document.contains(toRestore)) toRestore.focus();
    };
  }, [open]);

  // On open, and on every switch, start the new project at the top and announce it by focusing its title. The
  // exception is a switch made with the previous/next buttons: focus stays on the button so it can be pressed
  // again, and the polite announcer reads out the new title instead.
  useEffect(() => {
    if (!open) return;
    if (detailsRef.current) detailsRef.current.scrollTop = 0;
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
    if (navRef.current?.contains(document.activeElement)) return;
    headingRef.current?.focus();
  }, [open, project?.id]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      // Taken already (the gallery steps its screenshots), modified (Alt+← is Back), or aimed at something that
      // uses the arrows itself (a video's seek, a text field's caret).
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, video, audio, [contenteditable='true']")) return;
      const to = event.key === "ArrowLeft" ? prev : next;
      if (!to) return;
      event.preventDefault();
      switchProject(to.id);
    },
    [close, next, prev, switchProject],
  );

  useEffect(() => {
    if (!open) return;
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onKeyDown]);

  if (typeof document === "undefined") return null;

  const titleId = project ? `project-overlay-title-${project.id}` : undefined;
  const highlightsId = project ? `project-overlay-highlights-${project.id}` : undefined;
  const shareUrl =
    project && typeof window !== "undefined" ? new URL(projectHash(project.id), window.location.href).href : "";

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          key="project-overlay"
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: animationsOff ? 0.12 : 0.18 }}
        >
          <div
            data-testid="project-overlay-backdrop"
            data-sky-ignore
            aria-hidden="true"
            onClick={close}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-sm"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-testid="project-overlay"
            initial={animationsOff ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            animate={animationsOff ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={animationsOff ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.99 }}
            transition={{ duration: animationsOff ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[92dvh] w-full max-w-[1040px] flex-col overflow-y-auto overscroll-contain rounded-t-[22px] bg-[color-mix(in_oklab,var(--color-surface-raised)_97%,transparent)] ring-1 ring-[var(--glass-border)] shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] light:shadow-[0_40px_120px_-30px_oklch(0.3_0.06_250/0.3)] backdrop-blur-xl sm:rounded-[24px] md:grid md:h-[min(700px,calc(100dvh-3rem))] md:max-h-none md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden"
          >
            {/* Header first in the DOM (title, then Close), so it leads the reading and tab order. On a phone it
                sticks to the top of the sheet; on desktop it heads the right column and never scrolls away. */}
            <div className="sticky top-0 z-10 flex items-center gap-3.5 border-b border-[var(--glass-border)] bg-[var(--color-surface-raised)] px-4 py-3.5 sm:px-[22px] md:static md:col-start-2 md:row-start-1 md:border-b-0 md:bg-transparent md:pb-3 md:pt-5">
              <ProjectIcon
                key={project.id}
                project={project}
                testId="project-overlay-thumb"
                layoutId={morph ? projectLayoutId(project.id) : undefined}
                className="size-12 rounded-[14px] sm:size-14 sm:rounded-2xl"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2
                  id={titleId}
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-lg font-bold leading-tight tracking-[-0.01em] text-[var(--color-text-primary)] outline-none sm:text-[22px]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {project.title}
                </h2>
                <p className="text-[13px] text-[var(--color-text-secondary)]">{project.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={close}
                className={`shrink-0 self-start rounded-full px-3 py-1 text-xs text-[var(--color-text-muted)] ring-1 ring-[var(--glass-border)] transition-[color,background-color,box-shadow,transform] duration-200 hover:text-[var(--color-text-primary)] active:scale-[0.97] ${SOFT_HOVER} ${FOCUS_RING}`}
              >
                Close
              </button>
            </div>

            <div className="border-b border-[var(--glass-border)] bg-[color-mix(in_oklab,var(--color-text-primary)_3%,transparent)] p-3.5 sm:p-[18px] md:col-start-1 md:row-span-2 md:row-start-1 md:flex md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:[&>*]:my-auto">
              <ProjectGallery key={project.id} project={project} />
            </div>

            <div
              ref={detailsRef}
              className="flex min-w-0 flex-col px-4 pb-[calc(1.25rem_+_env(safe-area-inset-bottom,0px))] pt-4 sm:px-[22px] md:col-start-2 md:row-start-2 md:overflow-y-auto md:overscroll-contain md:pb-0 md:pt-1"
            >
              {/* With highlights, the lead is the one-line summary and the highlights carry the detail (as in the
                  chosen mock-up); without them, the full description. */}
              <div
                data-testid="project-overlay-description"
                className="flex flex-col gap-3 text-sm leading-relaxed text-[var(--color-text-secondary)] [&>p:first-child]:text-[14.5px] [&>p:first-child]:text-[var(--color-text-primary)]"
              >
                {(project.highlights && project.highlights.length > 0 ? [project.summary] : project.description).map(
                  (paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ),
                )}
              </div>

              {/* Right after the lead, so the live demo is in view the moment the popup opens. */}
              <div className="mt-4 flex flex-wrap gap-2">
                {project.links.length > 0 && (
                  <div data-testid="project-overlay-links" className="contents">
                    {project.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        {...(isExternal(link.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className={`${PILL} ${FOCUS_RING} ${
                          link.kind === "live"
                            ? "bg-[var(--btn-bg)] text-[var(--btn-ink)] ring-transparent"
                            : `bg-[var(--tile-bg)] text-[var(--color-text-primary)] ${SOFT_HOVER}`
                        }`}
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                )}
                <CopyLinkButton
                  key={project.id}
                  url={shareUrl}
                  className={`${PILL} ${FOCUS_RING} ${SOFT_HOVER} text-[var(--color-text-secondary)]`}
                />
              </div>

              {project.highlights && project.highlights.length > 0 && (
                <section className="mt-5">
                  <h3 id={highlightsId} className={SECTION_TITLE}>
                    Highlights
                  </h3>
                  <ul aria-labelledby={highlightsId} className="flex flex-col gap-2.5">
                    {project.highlights.map((line) => (
                      <li
                        key={line}
                        className="grid grid-cols-[22px_1fr] gap-2.5 text-[13px] leading-relaxed text-[var(--color-text-secondary)]"
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-[22px] place-items-center rounded-[7px] bg-[color-mix(in_oklab,var(--arc)_10%,transparent)] text-[var(--arc)] ring-1 ring-[var(--glass-border)]"
                        >
                          <svg viewBox="0 0 24 24" className="size-3 fill-none stroke-current stroke-[3]">
                            <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        {line}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <dl data-testid="project-overlay-facts" className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3.5">
                {(
                  [
                    ["Role", project.role],
                    ["Status", <StatusBadge key="status" status={project.status} />],
                    ["Year", project.year],
                    ["Type", categoryLabel(project.category)],
                  ] as const
                ).map(([term, value]) => (
                  <div key={term} className="flex min-w-0 flex-col gap-[3px]">
                    <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
                      {term}
                    </dt>
                    <dd className="text-[13px] text-[var(--color-text-primary)]">{value}</dd>
                  </div>
                ))}
              </dl>

              {project.stack.length > 0 && (
                <section className="mt-5">
                  <h3 className={SECTION_TITLE}>Stack</h3>
                  <ul data-testid="project-overlay-stack" aria-label="Stack" className="flex flex-wrap gap-1.5">
                    {project.stack.map((tech) => {
                      const slug = stackIconSlug(tech);
                      return (
                        <li
                          key={tech}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tile-bg)] px-2.5 py-[5px] text-[11.5px] font-medium text-[var(--color-text-secondary)] ring-1 ring-[var(--glass-border)]"
                        >
                          {slug && <SkillIcon skill={{ label: tech, icon: slug }} className="size-3" />}
                          {tech}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* At least 1.5rem above the bar. On desktop the bar sits at the foot of the column and stays there
                  while the details scroll, so the next project is always one press away; on a very short window
                  (a phone held sideways) it scrolls with the details rather than covering them. */}
              <div aria-hidden="true" className="min-h-6 grow" />

              {prev && next && (
                <nav
                  ref={navRef}
                  aria-label="More projects"
                  className="flex justify-between gap-2 border-t border-[var(--glass-border)] pt-4 md:bottom-0 md:-mx-[22px] md:bg-[var(--color-surface-raised)] md:px-[22px] md:pb-4 md:[@media(min-height:560px)]:sticky"
                >
                  <button
                    type="button"
                    aria-label={`Previous project: ${prev.title}`}
                    aria-keyshortcuts="ArrowLeft"
                    onClick={() => switchProject(prev.id)}
                    className={`flex min-w-0 flex-col items-start rounded-lg px-1.5 py-1 text-left ${SOFT_HOVER} ${FOCUS_RING}`}
                  >
                    <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
                      ← Previous
                    </span>
                    <span className="max-w-full truncate text-xs font-semibold text-[var(--color-text-primary)]">
                      {prev.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Next project: ${next.title}`}
                    aria-keyshortcuts="ArrowRight"
                    onClick={() => switchProject(next.id)}
                    className={`flex min-w-0 flex-col items-end rounded-lg px-1.5 py-1 text-right ${SOFT_HOVER} ${FOCUS_RING}`}
                  >
                    <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
                      Next →
                    </span>
                    <span className="max-w-full truncate text-xs font-semibold text-[var(--color-text-primary)]">
                      {next.title}
                    </span>
                  </button>
                </nav>
              )}

              <p data-testid="project-overlay-announcer" aria-live="polite" className="sr-only">
                {switched ? project.title : ""}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
