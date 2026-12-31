import { describe, expect, it } from "vitest";
import type { Project } from "@/content/types";
import { content } from "@/content";
import { getSkillIcon } from "@/features/skills/skillIcons";
import {
  CATEGORY_ORDER,
  browserAddress,
  categoryLabel,
  orderProjects,
  presentCategories,
  stackIconSlug,
} from "./projectMeta";

const base = content.projects[0];
const p = (id: string, featured: boolean, category: Project["category"] = "mobile"): Project => ({
  ...base,
  id,
  featured,
  category,
});

describe("categoryLabel", () => {
  it.each([
    ["mobile", "Mobile"],
    ["web", "Web"],
    ["iot", "IoT"],
    ["game", "Game"],
    ["desktop", "Desktop"],
  ] as const)("%s reads as %s", (category, label) => {
    expect(categoryLabel(category)).toBe(label);
  });
});

describe("orderProjects", () => {
  it("puts featured projects first and keeps each group's own order", () => {
    const list = [p("a", false), p("b", true), p("c", false), p("d", true)];
    expect(orderProjects(list).map((x) => x.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("returns a new array and leaves the input alone", () => {
    const list = [p("a", false), p("b", true)];
    const out = orderProjects(list);
    expect(out).not.toBe(list);
    expect(list.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("handles an empty list", () => {
    expect(orderProjects([])).toEqual([]);
  });
});

describe("presentCategories", () => {
  it("lists only the categories in use, in the fixed filter order", () => {
    const list = [p("a", true, "game"), p("b", true, "mobile"), p("c", false, "game")];
    expect(presentCategories(list)).toEqual(["mobile", "game"]);
    expect(CATEGORY_ORDER).toEqual(["mobile", "web", "iot", "game", "desktop"]);
  });

  it("is empty for no projects", () => {
    expect(presentCategories([])).toEqual([]);
  });
});

describe("stackIconSlug", () => {
  it("maps the stack labels the content uses to registered brand marks", () => {
    expect(stackIconSlug("React Native")).toBe("react");
    expect(stackIconSlug("Expo SDK 57")).toBe("expo");
    expect(stackIconSlug("ESP32")).toBe("espressif");
    expect(stackIconSlug("PostGIS")).toBe("postgresql");
  });

  it("returns undefined for a label with no mark, and is not fooled by prototype keys", () => {
    expect(stackIconSlug("Escrow wallet")).toBeUndefined();
    expect(stackIconSlug("constructor")).toBeUndefined();
    expect(stackIconSlug("toString")).toBeUndefined();
    expect(stackIconSlug("")).toBeUndefined();
  });

  it("every slug it returns resolves in the skills icon registry", () => {
    const labels = new Set(content.projects.flatMap((x) => x.stack));
    const broken = [...labels].filter((l) => {
      const slug = stackIconSlug(l);
      return slug !== undefined && getSkillIcon(slug) === null;
    });
    expect(broken).toEqual([]);
  });

  it("every featured project shows at least one stack logo", () => {
    for (const project of content.projects.filter((x) => x.featured)) {
      expect(project.stack.some((l) => stackIconSlug(l)), project.id).toBe(true);
    }
  });
});

describe("browserAddress", () => {
  it("is the host of the first live link", () => {
    expect(
      browserAddress({ ...base, links: [{ label: "Live demo", href: "https://eiyu-system.vercel.app/x", kind: "live" }] }),
    ).toBe("eiyu-system.vercel.app");
  });

  it("is undefined with no live link, or a live link that is not a URL", () => {
    expect(browserAddress({ ...base, links: [{ label: "Repo", href: "https://github.com/a/b", kind: "repo" }] })).toBeUndefined();
    expect(browserAddress({ ...base, links: [{ label: "Live", href: "not a url", kind: "live" }] })).toBeUndefined();
  });
});
