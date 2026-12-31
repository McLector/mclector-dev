import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Project } from "@/content/types";
import { content } from "@/content";
import { ProjectIcon } from "./ProjectIcon";
import { StatusBadge } from "./StatusBadge";
import { StackLogos } from "./StackLogos";

const base: Project = content.projects[0];

describe("ProjectIcon", () => {
  it("draws the real icon as a decorative <img> over the placeholder gradient", () => {
    render(<ProjectIcon project={base} testId="icon" />);
    const box = screen.getByTestId("icon");
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box.getAttribute("style") ?? "").toContain("linear-gradient");
    const img = box.querySelector("img");
    expect(img).toHaveAttribute("src", base.thumbnail.src);
    expect(img).toHaveAttribute("alt", "");
  });

  it("paints only the gradient, with no <img>, when the project has no icon file", () => {
    const noSrc = { ...base, thumbnail: { ...base.thumbnail, src: undefined } };
    render(<ProjectIcon project={noSrc} testId="icon" />);
    expect(screen.getByTestId("icon").querySelector("img")).toBeNull();
  });

  it("drops a broken icon so the gradient shows instead of a broken-image glyph", () => {
    render(<ProjectIcon project={base} testId="icon" />);
    const img = screen.getByTestId("icon").querySelector("img")!;
    fireEvent.error(img);
    expect(screen.getByTestId("icon").querySelector("img")).toBeNull();
  });

  it("tries again when the project changes after a broken icon", () => {
    const { rerender } = render(<ProjectIcon project={base} testId="icon" />);
    fireEvent.error(screen.getByTestId("icon").querySelector("img")!);
    rerender(<ProjectIcon project={content.projects[1]} testId="icon" />);
    expect(screen.getByTestId("icon").querySelector("img")).toHaveAttribute(
      "src",
      content.projects[1].thumbnail.src,
    );
  });

  it("carries a layout id only when it is given one", () => {
    const { rerender } = render(<ProjectIcon project={base} testId="icon" layoutId="project-x" />);
    expect(screen.getByTestId("icon")).toHaveAttribute("data-layout-id", "project-x");
    rerender(<ProjectIcon project={base} testId="icon" />);
    expect(screen.getByTestId("icon")).not.toHaveAttribute("data-layout-id");
  });
});

describe("StatusBadge", () => {
  it.each([
    ["in-progress", "In progress"],
    ["complete", "Complete"],
    ["live", "Live"],
    ["planning", "Planning"],
  ] as const)("shows %s as a dot plus the word %s, never colour alone", (status, word) => {
    const { container } = render(<StatusBadge status={status} />);
    expect(container).toHaveTextContent(word);
    const dot = container.querySelector("[data-status-dot]");
    expect(dot).toHaveAttribute("aria-hidden", "true");
    expect(dot).toHaveAttribute("data-status-dot", status);
  });
});

describe("StackLogos", () => {
  it("draws up to the limit of logos, skipping labels with no mark, and counts the rest", () => {
    const { container } = render(
      <StackLogos stack={["React Native", "Escrow wallet", "Expo", "Supabase", "TypeScript"]} max={3} />,
    );
    expect(container.querySelectorAll("svg")).toHaveLength(3);
    expect(container).toHaveTextContent("+1");
  });

  it("is hidden from assistive tech: the full stack is listed in the detail view", () => {
    const { container } = render(<StackLogos stack={["React Native"]} />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("renders nothing when no label has a mark", () => {
    const { container } = render(<StackLogos stack={["Escrow wallet", "Blynk"]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for an empty stack", () => {
    const { container } = render(<StackLogos stack={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
