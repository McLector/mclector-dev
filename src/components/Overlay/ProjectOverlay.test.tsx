import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Project } from "@/content/types";
import { setMotion } from "@/lib/motion";
import { IGNORED_TARGET } from "@/layout/sky/skyEngine";
import { ProjectOverlay } from "./ProjectOverlay";

/**
 * Stream E — the project detail overlay. It is always mounted (App.tsx) and
 * derives everything from the `#/project/:id` hash, so "closed" and "unknown
 * slug" are the same render path: nothing.
 */

const known: Project = {
  id: "eiyu-system",
  title: "Eiyu-System",
  subtitle: "Habit tracker as RPG progression",
  summary: "Summary line.",
  description: [
    "First paragraph about the project.",
    "Second paragraph about the project.",
    "Third paragraph about the project.",
  ],
  role: "Solo developer",
  status: "in-progress",
  category: "mobile",
  year: "2026",
  stack: ["React Native", "Expo", "Supabase", "Escrow wallet"],
  thumbnail: {
    src: "/projects/eiyu-system/icon.svg",
    alt: "Eiyu-System app icon",
    placeholder: { kind: "gradient", seed: "eiyu-system", from: "#ff5f7e", to: "#b34fff" },
  },
  highlights: ["Highlight one.", "Highlight two.", "Highlight three."],
  media: [
    { src: "/projects/eiyu-system/a.webp", alt: "Board", caption: "The board.", frame: "browser" },
    { src: "/projects/eiyu-system/b.webp", alt: "Phone", caption: "On a phone.", frame: "phone" },
    {
      src: "/projects/eiyu-system/poster.webp",
      video: "/projects/eiyu-system/clip.mp4",
      alt: "Clip",
      caption: "A clip.",
      frame: "browser",
    },
  ],
  links: [
    { label: "Live demo", href: "https://eiyu-system.vercel.app", kind: "live" },
    { label: "Email me", href: "mailto:hello@example.com", kind: "case-study" },
  ],
  featured: true,
};

const other: Project = {
  ...known,
  id: "taskbuddy",
  title: "TaskBuddy",
  links: [],
  highlights: undefined,
  media: undefined,
};

const projects = [known, other];

function resetHash() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}

/** Renders the overlay next to a sentinel trigger, mimicking App.tsx's <main>. */
function renderWithTrigger(ui = <ProjectOverlay projects={projects} />) {
  return render(
    <>
      <main>
        <button type="button" data-testid="trigger">
          open eiyu
        </button>
      </main>
      {ui}
    </>,
  );
}

beforeEach(resetHash);
afterEach(() => {
  resetHash();
  document.body.style.overflow = "";
  document.documentElement.removeAttribute("data-motion");
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("ProjectOverlay — when nothing is open", () => {
  it("renders nothing with no hash at all", () => {
    const { container } = render(<ProjectOverlay projects={projects} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders nothing for an unknown slug (falls through to the grid)", () => {
    window.location.hash = "#/project/does-not-exist";
    render(<ProjectOverlay projects={projects} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(["#/project/", "#/project", "#something-else", "#/project/../../etc"])(
    "renders nothing for the malformed hash %s",
    (hash) => {
      window.location.hash = hash;
      expect(() => render(<ProjectOverlay projects={projects} />)).not.toThrow();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    },
  );

  it("leaves body scroll and <main> untouched while closed", () => {
    renderWithTrigger();
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
  });
});

describe("ProjectOverlay — open via a known slug", () => {
  beforeEach(() => {
    window.location.hash = "#/project/eiyu-system";
  });

  it("renders a modal dialog portaled to document.body", () => {
    const { container } = render(<ProjectOverlay projects={projects} />);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(container).toBeEmptyDOMElement();
    expect(document.body).toContainElement(dialog);
  });

  it("labels the dialog with its own heading", () => {
    render(<ProjectOverlay projects={projects} />);

    const dialog = screen.getByRole("dialog");
    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    const heading = document.getElementById(labelledBy!);
    expect(heading).toHaveTextContent("Eiyu-System");
  });

  it("moves focus to the dialog heading on open", async () => {
    renderWithTrigger();

    const heading = await screen.findByRole("heading", { name: "Eiyu-System" });
    expect(heading).toHaveAttribute("tabindex", "-1");
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("renders the project's metadata", () => {
    render(<ProjectOverlay projects={projects} />);
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByText("Habit tracker as RPG progression")).toBeInTheDocument();
    expect(within(dialog).getByText("Solo developer")).toBeInTheDocument();
    expect(within(dialog).getByText("2026")).toBeInTheDocument();
    expect(within(dialog).getByText(/in progress/i)).toBeInTheDocument();
  });

  it("renders every stack chip", () => {
    render(<ProjectOverlay projects={projects} />);
    const dialog = screen.getByRole("dialog");
    for (const tech of known.stack) {
      expect(within(dialog).getByText(tech)).toBeInTheDocument();
    }
  });

  it("renders ALL description paragraphs, one element each, for a project without highlights", () => {
    window.location.hash = "#/project/taskbuddy";
    render(<ProjectOverlay projects={projects} />);

    const body = screen.getByTestId("project-overlay-description");
    expect(body.children).toHaveLength(other.description.length);
    for (const paragraph of other.description) {
      expect(within(body).getByText(paragraph)).toBeInTheDocument();
    }
  });

  it("leads with the one-line summary instead, when the highlights carry the detail", () => {
    render(<ProjectOverlay projects={projects} />);

    const body = screen.getByTestId("project-overlay-description");
    expect(body.children).toHaveLength(1);
    expect(body).toHaveTextContent(known.summary);
    expect(within(body).queryByText(known.description[0])).not.toBeInTheDocument();
  });

  it("puts the links and Copy link right after the lead, ahead of the highlights", () => {
    render(<ProjectOverlay projects={projects} />);
    const lead = screen.getByTestId("project-overlay-description");
    const live = screen.getByRole("link", { name: /Live demo/ });
    const copy = screen.getByRole("button", { name: "Copy link" });
    const highlights = screen.getByRole("list", { name: "Highlights" });

    const follows = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(lead, live)).toBe(true);
    expect(follows(live, highlights)).toBe(true);
    expect(follows(copy, highlights)).toBe(true);
  });

  it("renders links as real anchors, with target/rel only for external https links", () => {
    render(<ProjectOverlay projects={projects} />);
    const dialog = screen.getByRole("dialog");

    const live = within(dialog).getByRole("link", { name: /Live demo/ });
    expect(live).toHaveAttribute("href", "https://eiyu-system.vercel.app");
    expect(live).toHaveAttribute("target", "_blank");
    expect(live).toHaveAttribute("rel", "noopener noreferrer");

    const mail = within(dialog).getByRole("link", { name: /Email me/ });
    expect(mail).toHaveAttribute("href", "mailto:hello@example.com");
    expect(mail).not.toHaveAttribute("target");
    expect(mail).not.toHaveAttribute("rel");
  });

  it("renders no links section for a project with no links", () => {
    window.location.hash = "#/project/taskbuddy";
    render(<ProjectOverlay projects={projects} />);
    expect(screen.queryByTestId("project-overlay-links")).not.toBeInTheDocument();
  });

  it("makes the grid behind it inert and locks body scroll", () => {
    renderWithTrigger();

    expect(document.querySelector("main")).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("carries the shared-layout id matching the card row's thumbnail", () => {
    setMotion("on"); // the morph is opt-in now: animations default to off
    render(<ProjectOverlay projects={projects} />);
    expect(screen.getByTestId("project-overlay-thumb")).toHaveAttribute(
      "data-layout-id",
      "project-eiyu-system",
    );
  });
});

describe("ProjectOverlay — closing", () => {
  beforeEach(() => {
    window.location.hash = "#/project/eiyu-system";
  });

  it("closes on Escape, clearing the hash and removing the dialog", async () => {
    const user = userEvent.setup();
    renderWithTrigger();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(window.location.hash).toBe("");
  });

  it("closes when the explicit close button is pressed", async () => {
    const user = userEvent.setup();
    renderWithTrigger();

    await user.click(screen.getByRole("button", { name: /close/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(window.location.hash).toBe("");
  });

  it("closes when the backdrop is clicked", async () => {
    const user = userEvent.setup();
    renderWithTrigger();

    await user.click(screen.getByTestId("project-overlay-backdrop"));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("tells the sky to ignore a press on the backdrop, so closing never sets off a ripple behind the popup", () => {
    // The backdrop sits beside the dialog, not inside it, so [role="dialog"] does not cover it.
    render(<ProjectOverlay projects={projects} />);
    const backdrop = screen.getByTestId("project-overlay-backdrop");

    expect(backdrop.closest('[role="dialog"]'), "the backdrop is outside the dialog").toBeNull();
    expect(backdrop.closest(IGNORED_TARGET), "the sky's ignore list must cover the backdrop").not.toBeNull();
  });

  it("returns focus to the element that was focused when it opened", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <main>
          <button type="button" data-testid="trigger">
            open eiyu
          </button>
        </main>
      </>,
    );
    screen.getByTestId("trigger").focus();

    rerender(
      <>
        <main>
          <button type="button" data-testid="trigger">
            open eiyu
          </button>
        </main>
        <ProjectOverlay projects={projects} />
      </>,
    );

    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.getByTestId("trigger")).toHaveFocus());
  });

  it("restores body scroll and un-inerts the grid on close", async () => {
    const user = userEvent.setup();
    renderWithTrigger();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(document.body.style.overflow).not.toBe("hidden"));
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
  });

  it("cleans up body scroll lock and inert if it unmounts while open", () => {
    const { unmount } = renderWithTrigger();
    expect(document.body.style.overflow).toBe("hidden");

    unmount();

    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

describe("ProjectOverlay — focus trap", () => {
  it("keeps Tab inside the dialog", async () => {
    window.location.hash = "#/project/eiyu-system";
    const user = userEvent.setup();
    renderWithTrigger();

    await screen.findByRole("dialog");
    for (let i = 0; i < 8; i += 1) {
      await user.tab();
      expect(screen.getByRole("dialog")).toContainElement(
        document.activeElement as HTMLElement,
      );
    }
  });
});

describe("ProjectOverlay — the Animations toggle", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-motion");
    localStorage.clear();
  });

  it("drops the shared-layout morph when the visitor has switched animations off", () => {
    setMotion("off");
    window.location.hash = "#/project/eiyu-system";
    render(<ProjectOverlay projects={projects} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("project-overlay-thumb")).not.toHaveAttribute("data-layout-id");
  });

  it("has no shared-layout morph by default: a first visit is calm", () => {
    window.location.hash = "#/project/eiyu-system";
    render(<ProjectOverlay projects={projects} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("project-overlay-thumb")).not.toHaveAttribute("data-layout-id");
  });

  it("keeps the shared-layout morph once switched on, even when the OS asks for reduced motion", () => {
    // The OS setting is deliberately ignored (owner decision): the visible toggle is the only input.
    setMotion("on");
    const matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal("matchMedia", matchMedia);

    window.location.hash = "#/project/eiyu-system";
    render(<ProjectOverlay projects={projects} />);

    expect(screen.getByTestId("project-overlay-thumb")).toHaveAttribute("data-layout-id");
    expect(matchMedia).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("ProjectOverlay — the split view's content", () => {
  beforeEach(() => {
    window.location.hash = "#/project/eiyu-system";
  });

  it("lists the highlights under their own heading", () => {
    render(<ProjectOverlay projects={projects} />);
    const list = screen.getByRole("list", { name: "Highlights" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual(known.highlights);
  });

  it("has no highlights section for a project without highlights", () => {
    window.location.hash = "#/project/taskbuddy";
    render(<ProjectOverlay projects={projects} />);
    expect(screen.queryByRole("list", { name: "Highlights" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Highlights" })).not.toBeInTheDocument();
  });

  it("shows the screenshot gallery for a project that has screenshots", () => {
    render(<ProjectOverlay projects={projects} />);
    expect(screen.getByTestId("project-gallery")).toBeInTheDocument();
    expect(screen.getByTestId("project-gallery-caption")).toHaveTextContent("The board.");
  });

  it("shows the designed cover for a project without screenshots", () => {
    window.location.hash = "#/project/taskbuddy";
    render(<ProjectOverlay projects={projects} />);
    expect(screen.getByTestId("project-gallery-cover")).toBeInTheDocument();
  });

  it("names the project's type among the facts", () => {
    render(<ProjectOverlay projects={projects} />);
    const facts = screen.getByTestId("project-overlay-facts");
    expect(within(facts).getByText("Type")).toBeInTheDocument();
    expect(within(facts).getByText("Mobile")).toBeInTheDocument();
  });

  it("draws a stack chip's brand logo when it has one, and just the word when it does not", () => {
    render(<ProjectOverlay projects={projects} />);
    const stack = screen.getByTestId("project-overlay-stack");
    expect(within(stack).getByText("React Native").closest("li")?.querySelector("svg")).not.toBeNull();
    expect(within(stack).getByText("Escrow wallet").closest("li")?.querySelector("svg")).toBeNull();
  });

  it("offers to copy the project's own link", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<ProjectOverlay projects={projects} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}${window.location.pathname}${window.location.search}#/project/eiyu-system`,
    );
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  });

  it("offers Copy link even for a project with no other links", () => {
    window.location.hash = "#/project/taskbuddy";
    render(<ProjectOverlay projects={projects} />);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });
});

describe("ProjectOverlay — previous and next project", () => {
  // Content order puts a non-featured project first; the popup walks featured first, like the card's list. Three
  // featured projects (Eiyu, TaskBuddy, Lipa) plus one that sits behind "View all" (Stark).
  const stark: Project = { ...other, id: "stark", title: "Stark", featured: false };
  const third: Project = { ...other, id: "lipa", title: "Lipa", featured: true };
  const three = [stark, known, other, third];

  beforeEach(() => {
    window.location.hash = "#/project/eiyu-system";
  });

  it("names both neighbours, featured first and wrapping around the ends", () => {
    render(<ProjectOverlay projects={three} />);
    expect(screen.getByRole("button", { name: "Previous project: Lipa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next project: TaskBuddy" })).toBeInTheDocument();
  });

  it("switches project in place, replacing the history entry so Back still closes the popup", async () => {
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);
    const before = window.history.length;

    await user.click(screen.getByRole("button", { name: "Next project: TaskBuddy" }));

    expect(window.location.hash).toBe("#/project/taskbuddy");
    expect(window.history.length).toBe(before);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("TaskBuddy");
    expect(screen.getByRole("dialog")).toHaveAccessibleName("TaskBuddy");
  });

  it("keeps focus on the button pressed, so it can be pressed again, and announces the new project", async () => {
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);

    await user.click(screen.getByRole("button", { name: "Next project: TaskBuddy" }));
    const next = screen.getByRole("button", { name: "Next project: Lipa" });
    expect(next).toHaveFocus();
    expect(screen.getByTestId("project-overlay-announcer")).toHaveTextContent("TaskBuddy");

    await user.click(next);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Lipa");
  });

  it("switches with ← and →, and moves focus to the new title", async () => {
    const user = userEvent.setup();
    renderWithTrigger(<ProjectOverlay projects={three} />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Eiyu-System" })).toHaveFocus());

    await user.keyboard("{ArrowRight}");
    expect(window.location.hash).toBe("#/project/taskbuddy");
    await waitFor(() => expect(screen.getByRole("heading", { name: "TaskBuddy" })).toHaveFocus());

    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(window.location.hash).toBe("#/project/lipa");
  });

  it("ignores arrows with a modifier held (Alt+← is the browser's Back)", async () => {
    const user = userEvent.setup();
    renderWithTrigger(<ProjectOverlay projects={three} />);
    await screen.findByRole("dialog");

    await user.keyboard("{Alt>}{ArrowRight}{/Alt}{Control>}{ArrowLeft}{/Control}{Meta>}{ArrowRight}{/Meta}");
    expect(window.location.hash).toBe("#/project/eiyu-system");
  });

  it("inside the gallery, the arrows step through screenshots instead of switching project", async () => {
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);

    screen.getByRole("button", { name: "Next screenshot" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(window.location.hash).toBe("#/project/eiyu-system");
    expect(screen.getByTestId("project-gallery-caption")).toHaveTextContent("On a phone.");
  });

  it("leaves the arrows to a focused video player", async () => {
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);
    await user.click(screen.getByRole("button", { name: /clip: a clip/i }));

    const video = screen.getByTestId("project-gallery-stage").querySelector("video")!;
    fireEvent.keyDown(video, { key: "ArrowRight" });

    expect(window.location.hash).toBe("#/project/eiyu-system");
    expect(screen.getByTestId("project-gallery-caption")).toHaveTextContent("A clip.");
  });

  it("starts the next project's gallery at its first screenshot", async () => {
    const user = userEvent.setup();
    const withShots = { ...other, media: known.media };
    render(<ProjectOverlay projects={[known, withShots]} />);

    await user.click(screen.getByRole("button", { name: /clip: a clip/i }));
    await user.click(screen.getByRole("button", { name: "Next project: TaskBuddy" }));

    expect(screen.getByTestId("project-gallery-caption")).toHaveTextContent("The board.");
  });

  it("from a featured project, cycles the featured projects only, never one behind View all", async () => {
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);

    for (const expected of ["TaskBuddy", "Lipa", "Eiyu-System"]) {
      await user.click(screen.getByRole("button", { name: /^Next project:/ }));
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(expected);
    }
    expect(screen.queryByRole("button", { name: /project: Stark$/ })).not.toBeInTheDocument();
  });

  it("the arrow keys keep to the featured projects too", async () => {
    const user = userEvent.setup();
    renderWithTrigger(<ProjectOverlay projects={three} />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Eiyu-System" })).toHaveFocus());

    await user.keyboard("{ArrowLeft}");
    expect(window.location.hash).toBe("#/project/lipa");
    await user.keyboard("{ArrowLeft}");
    expect(window.location.hash).toBe("#/project/taskbuddy");
  });

  it("a visit that opens on a project behind View all walks every project", () => {
    window.location.hash = "#/project/stark";
    render(<ProjectOverlay projects={three} />);

    expect(screen.getByRole("button", { name: "Previous project: Lipa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next project: Eiyu-System" })).toBeInTheDocument();
  });

  it("stepping from there into a featured project keeps the full cycle, so the rest stay reachable", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/project/stark";
    render(<ProjectOverlay projects={three} />);

    await user.click(screen.getByRole("button", { name: "Next project: Eiyu-System" }));

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Eiyu-System");
    expect(screen.getByRole("button", { name: "Previous project: Stark" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next project: TaskBuddy" })).toBeInTheDocument();
  });

  it("a link to a project behind View all, followed while a featured one is open, still opens it", async () => {
    render(<ProjectOverlay projects={three} />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Eiyu-System");

    act(() => {
      window.location.hash = "#/project/stark";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    await waitFor(() => expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Stark"));
    expect(screen.getByRole("button", { name: "Previous project: Lipa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next project: Eiyu-System" })).toBeInTheDocument();
  });

  it("with only one featured project, walks every project instead of offering nothing", () => {
    const loneFeatured = [known, { ...other, featured: false }, stark];
    render(<ProjectOverlay projects={loneFeatured} />);

    expect(screen.getByRole("button", { name: "Previous project: Stark" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next project: TaskBuddy" })).toBeInTheDocument();
  });

  it("offers no previous/next, and ignores the arrows, when there is only one project", async () => {
    const user = userEvent.setup();
    renderWithTrigger(<ProjectOverlay projects={[known]} />);
    await screen.findByRole("dialog");

    expect(screen.queryByRole("button", { name: /previous project|next project/i })).not.toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(window.location.hash).toBe("#/project/eiyu-system");
  });

  it("with Animations on, a project switched to does not morph in from its row behind the scrim", async () => {
    setMotion("on");
    const user = userEvent.setup();
    render(<ProjectOverlay projects={three} />);
    expect(screen.getByTestId("project-overlay-thumb")).toHaveAttribute("data-layout-id", "project-eiyu-system");

    await user.click(screen.getByRole("button", { name: "Next project: TaskBuddy" }));
    expect(screen.getByTestId("project-overlay-thumb")).not.toHaveAttribute("data-layout-id");

    // Nor on the way back to the one it opened with: that row is still behind the scrim too.
    await user.click(screen.getByRole("button", { name: "Previous project: Eiyu-System" }));
    expect(screen.getByTestId("project-overlay-thumb")).not.toHaveAttribute("data-layout-id");
  });
});
