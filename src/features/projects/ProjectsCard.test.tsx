import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Project } from "@/content/types";
import { setMotion } from "@/lib/motion";
import { ProjectsCard } from "./ProjectsCard";

/**
 * The "work" card: a launcher, not a detail view. A row's only job is to write `#/project/:id`; <ProjectOverlay>
 * reacts to that. By default it lists the featured projects as rich rows (icon, type, stack logos, status);
 * "View all" expands it in place to every project, with a type filter.
 */

function makeProject(overrides: Partial<Project> & Pick<Project, "id">): Project {
  return {
    title: `Title ${overrides.id}`,
    subtitle: `Subtitle ${overrides.id}`,
    summary: `Summary ${overrides.id}`,
    description: [`Paragraph for ${overrides.id}`],
    role: "Solo developer",
    status: "in-progress",
    category: "mobile",
    year: "2026",
    stack: ["React Native", "Supabase"],
    thumbnail: {
      src: `/projects/${overrides.id}/icon.svg`,
      alt: `${overrides.id} icon`,
      placeholder: { kind: "gradient", seed: overrides.id, from: "#ff5f7e", to: "#b34fff" },
    },
    links: [],
    featured: true,
    ...overrides,
  };
}

const fixtures: Project[] = [
  makeProject({ id: "alpha", title: "Alpha", subtitle: "First one", category: "mobile" }),
  makeProject({ id: "bravo", title: "Bravo", subtitle: "Second one", category: "game", status: "complete" }),
  makeProject({ id: "charlie", title: "Charlie", subtitle: "Hidden one", featured: false, category: "web" }),
  makeProject({ id: "delta", title: "Delta", subtitle: "Also hidden", featured: false, category: "mobile" }),
];

const rowIds = () =>
  screen.queryAllByRole("button", { name: /./ }).flatMap((b) => {
    const id = b.getAttribute("data-project-row");
    return id ? [id] : [];
  });

function resetHash() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}

beforeEach(resetHash);
afterEach(() => {
  resetHash();
  document.documentElement.removeAttribute("data-motion");
  localStorage.clear();
});

describe("ProjectsCard: the default view", () => {
  it("renders inside the work bento area with a heading", () => {
    const { container } = render(<ProjectsCard projects={fixtures} />);
    expect(container.querySelector('[data-bento-area="work"]')).not.toBeNull();
    expect(screen.getByRole("heading", { name: /latest projects/i })).toBeInTheDocument();
  });

  it("lists ONLY the featured projects, in content order", () => {
    render(<ProjectsCard projects={fixtures} />);
    expect(rowIds()).toEqual(["alpha", "bravo"]);
    expect(screen.queryByText("Charlie")).not.toBeInTheDocument();
  });

  it("says how many are featured", () => {
    render(<ProjectsCard projects={fixtures} />);
    expect(screen.getByText(/2 featured/i)).toBeInTheDocument();
  });

  it("shows each row's title, subtitle, type and status word", () => {
    render(<ProjectsCard projects={fixtures} />);
    const row = screen.getByTestId("project-row-bravo");
    expect(within(row).getByText("Bravo")).toBeInTheDocument();
    expect(within(row).getByText("Second one")).toBeInTheDocument();
    expect(within(row).getByText("Game")).toBeInTheDocument();
    expect(within(row).getByText("Complete")).toBeInTheDocument();
  });

  it("draws the real app icon, decoratively, over the gradient", () => {
    render(<ProjectsCard projects={fixtures} />);
    const thumb = screen.getByTestId("project-thumb-alpha");
    expect(thumb.querySelector("img")).toHaveAttribute("src", "/projects/alpha/icon.svg");
    expect(thumb.querySelector("img")).toHaveAttribute("alt", "");
    expect(thumb.getAttribute("style") ?? "").toContain("linear-gradient");
  });

  it("draws the stack as small logos", () => {
    render(<ProjectsCard projects={fixtures} />);
    expect(screen.getByTestId("project-row-alpha").querySelectorAll("svg").length).toBeGreaterThanOrEqual(2);
  });

  it("exposes each row as a button that announces it opens a dialog, named by its title", () => {
    render(<ProjectsCard projects={fixtures} />);
    const row = screen.getByTestId("project-row-bravo");
    expect(row.tagName).toBe("BUTTON");
    expect(row).toHaveAttribute("aria-haspopup", "dialog");
    expect(row).toHaveAccessibleName(/Bravo/);
  });

  it("writes the #/project/:id hash when a row is clicked", async () => {
    const user = userEvent.setup();
    render(<ProjectsCard projects={fixtures} />);
    await user.click(screen.getByTestId("project-row-bravo"));
    expect(window.location.hash).toBe("#/project/bravo");
  });

  it("is operable from the keyboard (Enter on a focused row)", async () => {
    const user = userEvent.setup();
    render(<ProjectsCard projects={fixtures} />);
    screen.getByTestId("project-row-alpha").focus();
    await user.keyboard("{Enter}");
    expect(window.location.hash).toBe("#/project/alpha");
  });

  it("shows no type filter until the list is expanded", () => {
    render(<ProjectsCard projects={fixtures} />);
    expect(screen.queryByRole("group", { name: /filter/i })).not.toBeInTheDocument();
  });
});

describe("ProjectsCard: View all", () => {
  it("offers to show every project, naming the total", () => {
    render(<ProjectsCard projects={fixtures} />);
    const toggle = screen.getByRole("button", { name: /view all 4 projects/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", screen.getByTestId("projects-list").id);
  });

  it("expands in place to every project, featured first, and can collapse again", async () => {
    const user = userEvent.setup();
    render(<ProjectsCard projects={fixtures} />);

    await user.click(screen.getByRole("button", { name: /view all/i }));
    expect(rowIds()).toEqual(["alpha", "bravo", "charlie", "delta"]);
    const toggle = screen.getByRole("button", { name: /featured only/i });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(toggle);
    expect(rowIds()).toEqual(["alpha", "bravo"]);
  });

  it("is not offered when every project is already featured", () => {
    render(<ProjectsCard projects={fixtures.filter((p) => p.featured)} />);
    expect(screen.queryByRole("button", { name: /view all/i })).not.toBeInTheDocument();
  });
});

describe("ProjectsCard: the type filter (expanded view)", () => {
  async function expand() {
    const user = userEvent.setup();
    render(<ProjectsCard projects={fixtures} />);
    await user.click(screen.getByRole("button", { name: /view all/i }));
    return user;
  }

  it("offers All plus only the types in use, in a fixed order, with All pressed", async () => {
    await expand();
    const group = screen.getByRole("group", { name: /filter projects by type/i });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["All", "Mobile", "Web", "Game"]);
    expect(within(group).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Web" })).toHaveAttribute("aria-pressed", "false");
  });

  it("narrows the list to one type, and All brings everything back", async () => {
    const user = await expand();
    const group = screen.getByRole("group", { name: /filter/i });

    await user.click(within(group).getByRole("button", { name: "Mobile" }));
    expect(rowIds()).toEqual(["alpha", "delta"]);
    expect(within(group).getByRole("button", { name: "Mobile" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

    await user.click(within(group).getByRole("button", { name: "All" }));
    expect(rowIds()).toEqual(["alpha", "bravo", "charlie", "delta"]);
  });

  it("forgets the filter on collapse, so the featured list is never filtered", async () => {
    const user = await expand();
    await user.click(within(screen.getByRole("group", { name: /filter/i })).getByRole("button", { name: "Web" }));
    expect(rowIds()).toEqual(["charlie"]);

    await user.click(screen.getByRole("button", { name: /featured only/i }));
    expect(rowIds()).toEqual(["alpha", "bravo"]);

    await user.click(screen.getByRole("button", { name: /view all/i }));
    expect(rowIds()).toEqual(["alpha", "bravo", "charlie", "delta"]);
  });
});

describe("ProjectsCard: empty states", () => {
  it("renders a subdued empty state when there are no projects at all", () => {
    expect(() => render(<ProjectsCard projects={[]} />)).not.toThrow();
    expect(screen.getByTestId("projects-empty")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /view all/i })).not.toBeInTheDocument();
  });

  it("with nothing featured, says so but still offers View all", async () => {
    const user = userEvent.setup();
    render(<ProjectsCard projects={[makeProject({ id: "charlie", featured: false })]} />);
    expect(screen.getByTestId("projects-empty")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /view all 1 project\b/i }));
    expect(rowIds()).toEqual(["charlie"]);
  });
});

describe("ProjectsCard: the Animations toggle", () => {
  it("gives row icons no shared-layout id while Animations is off (the default), so nothing slides on reflow", () => {
    render(<ProjectsCard projects={fixtures} />);
    expect(screen.getByTestId("project-thumb-alpha")).not.toHaveAttribute("data-layout-id");
  });

  it("gives each row icon the shared-layout id the popup morphs from once Animations is on", () => {
    setMotion("on");
    render(<ProjectsCard projects={fixtures} />);
    expect(screen.getByTestId("project-thumb-alpha")).toHaveAttribute("data-layout-id", "project-alpha");
  });
});
