import type { ProjectStatus } from "@/content/types";
import { statusLabel } from "./thumbnail";

const DOT_COLOURS: Record<ProjectStatus, string> = {
  live: "var(--arc)",
  "in-progress": "var(--color-accent-orange)",
  complete: "var(--green)",
  planning: "var(--color-text-muted)",
};

/** Status as a coloured dot plus the word. The word carries the meaning; the dot is only a quick visual cue. */
export function StatusBadge({ status, className = "" }: { status: ProjectStatus; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span
        aria-hidden="true"
        data-status-dot={status}
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: DOT_COLOURS[status] }}
      />
      {statusLabel(status)}
    </span>
  );
}
