import type { Project, ProjectCategory } from "@/content/types";

/** The type filter's chip order, and the order categories are listed in anywhere else. */
export const CATEGORY_ORDER: readonly ProjectCategory[] = ["mobile", "web", "iot", "game", "desktop"];

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  mobile: "Mobile",
  web: "Web",
  iot: "IoT",
  game: "Game",
  desktop: "Desktop",
};

export function categoryLabel(category: ProjectCategory): string {
  return CATEGORY_LABELS[category];
}

/** Featured first, then the rest, each group in content order: the list order and the prev/next order. */
export function orderProjects(projects: readonly Project[]): Project[] {
  return [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];
}

/** The categories the given projects use, in filter order, so no chip ever filters down to nothing. */
export function presentCategories(projects: readonly Project[]): ProjectCategory[] {
  const used = new Set(projects.map((p) => p.category));
  return CATEGORY_ORDER.filter((c) => used.has(c));
}

// Stack labels are free text in the content; this maps the ones that have a brand mark to a slug in the skills
// icon registry. A Map, not an object, so "constructor" and friends never resolve.
const STACK_ICON_SLUGS = new Map<string, string>([
  ["React Native", "react"],
  ["React", "react"],
  ["Expo", "expo"],
  ["Expo SDK 57", "expo"],
  ["Supabase", "supabase"],
  ["TypeScript", "typescript"],
  ["JavaScript", "javascript"],
  ["Next.js", "nextdotjs"],
  ["PostGIS", "postgresql"],
  ["PostgreSQL", "postgresql"],
  ["ESP32", "espressif"],
  ["C++", "cplusplus"],
  ["Arduino", "arduino"],
  ["Python", "python"],
  ["Windows SAPI", "windows"],
  ["Luau", "luau"],
  ["Roblox Studio", "robloxstudio"],
]);

export function stackIconSlug(label: string): string | undefined {
  return STACK_ICON_SLUGS.get(label);
}

/** What the browser frame's address bar shows: the host of the project's live demo, if it has one. */
export function browserAddress(project: Project): string | undefined {
  const live = project.links.find((l) => l.kind === "live");
  if (!live) return undefined;
  try {
    return new URL(live.href).host;
  } catch {
    return undefined;
  }
}
