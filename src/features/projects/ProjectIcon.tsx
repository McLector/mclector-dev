import { useState } from "react";
import { motion } from "motion/react";
import type { Project } from "@/content/types";
import { thumbnailStyle } from "./thumbnail";

/**
 * A project's app icon: the real icon file drawn over its placeholder gradient. The gradient is what shows while
 * the file loads, if it fails to load, or if the project has no icon at all, so a row never shows a broken-image
 * glyph. Decorative: the project's title sits right next to it.
 *
 * `layoutId` is set only while the Animations toggle is on; it links the row's icon to the popup's so `motion`
 * morphs one into the other.
 */
export function ProjectIcon({
  project,
  className = "",
  layoutId,
  testId,
}: {
  project: Project;
  className?: string;
  layoutId?: string;
  testId?: string;
}) {
  // Remember which file failed, not just that one did, so switching projects tries the new icon.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = project.thumbnail.src;
  const showImage = src !== undefined && src !== failedSrc;

  const Box = layoutId ? motion.span : "span";

  return (
    <Box
      {...(layoutId ? { layoutId, "data-layout-id": layoutId } : {})}
      data-testid={testId}
      aria-hidden="true"
      style={thumbnailStyle(project.thumbnail)}
      className={`relative block shrink-0 overflow-hidden ring-1 ring-[var(--glass-border)] ${className}`}
    >
      {showImage && (
        <img
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </Box>
  );
}
