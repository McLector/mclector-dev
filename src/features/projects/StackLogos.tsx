import { SkillIcon } from "@/features/skills/SkillIcon";
import { stackIconSlug } from "./projectMeta";

/**
 * A row's stack as a few small brand logos, drawn by the same <SkillIcon> as the skills card. Labels with no
 * mark are skipped here; the popup lists the full stack in words, which is why this strip is hidden from screen
 * readers.
 */
export function StackLogos({
  stack,
  max = 3,
  className = "",
}: {
  stack: readonly string[];
  max?: number;
  className?: string;
}) {
  const slugs = [...new Set(stack.map(stackIconSlug).filter((s): s is string => s !== undefined))];
  if (slugs.length === 0) return null;

  const shown = slugs.slice(0, max);
  const more = slugs.length - shown.length;

  return (
    <span aria-hidden="true" className={`inline-flex items-center gap-1 ${className}`}>
      {shown.map((slug) => (
        <SkillIcon key={slug} skill={{ label: slug, icon: slug }} className="size-3" />
      ))}
      {more > 0 && <span className="font-mono text-[9px]">+{more}</span>}
    </span>
  );
}
