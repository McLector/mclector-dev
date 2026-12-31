import type { CSSProperties } from "react";
import type { Project } from "@/content/types";

/**
 * A project icon's backdrop, painted from its `placeholder` gradient descriptor. <ProjectIcon> draws the real icon
 * file (`ImageRef.src`) on top, so this is what shows while the file loads, if it fails, or if there is none: a
 * deliberate mark rather than a broken-image glyph. The gallery's no-screenshots cover uses it too.
 */
export function thumbnailStyle(thumbnail: Project["thumbnail"]): CSSProperties {
  const { from, to } = thumbnail.placeholder;

  return {
    backgroundColor: to,
    backgroundImage: [
      `radial-gradient(120% 120% at 22% 18%, ${from} 0%, transparent 70%)`,
      `linear-gradient(145deg, ${from} 0%, ${to} 100%)`,
    ].join(", "),
  };
}

/**
 * The shared-layout id linking a row's icon in <ProjectsCard> to the same
 * project's icon in <ProjectOverlay>, so `motion` morphs one into the other
 * (only while the Animations toggle is on). Both ends must agree, hence one
 * function.
 */
export function projectLayoutId(id: string): string {
  return `project-${id}`;
}

const STATUS_LABELS: Record<Project["status"], string> = {
  live: "Live",
  "in-progress": "In progress",
  complete: "Complete",
  planning: "Planning",
};

/** Status as words — never colour alone (WCAG 1.4.1). */
export function statusLabel(status: Project["status"]): string {
  return STATUS_LABELS[status];
}
