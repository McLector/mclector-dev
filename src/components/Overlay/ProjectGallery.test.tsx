import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Project, ProjectMedia } from "@/content/types";
import { content } from "@/content";
import { ProjectGallery } from "./ProjectGallery";
import galleryCss from "./gallery.css?raw";

const eiyu = content.projects.find((p) => p.id === "eiyu-system")!;

const shot = (n: number, frame: ProjectMedia["frame"] = "browser"): ProjectMedia => ({
  src: `/projects/x/${n}.webp`,
  alt: `Alt ${n}`,
  caption: `Caption ${n}`,
  frame,
});

function project(media: ProjectMedia[] | undefined, overrides: Partial<Project> = {}): Project {
  return { ...eiyu, id: "x", title: "X", media, ...overrides };
}

const caption = () => screen.getByTestId("project-gallery-caption");

describe("ProjectGallery: with screenshots", () => {
  it("starts on the first item and shows its picture, alt text, caption and position", () => {
    render(<ProjectGallery project={project([shot(1), shot(2), shot(3)])} />);
    const stage = screen.getByTestId("project-gallery-stage");
    expect(within(stage).getByRole("img", { name: "Alt 1" })).toHaveAttribute("src", "/projects/x/1.webp");
    expect(caption()).toHaveTextContent("Caption 1");
    expect(screen.getByTestId("project-gallery-count")).toHaveTextContent("1 / 3");
  });

  it("steps forward and back with the buttons, wrapping at both ends", async () => {
    const user = userEvent.setup();
    render(<ProjectGallery project={project([shot(1), shot(2), shot(3)])} />);

    await user.click(screen.getByRole("button", { name: "Next screenshot" }));
    expect(caption()).toHaveTextContent("Caption 2");
    await user.click(screen.getByRole("button", { name: "Next screenshot" }));
    await user.click(screen.getByRole("button", { name: "Next screenshot" }));
    expect(caption()).toHaveTextContent("Caption 1");
    await user.click(screen.getByRole("button", { name: "Previous screenshot" }));
    expect(caption()).toHaveTextContent("Caption 3");
    expect(screen.getByTestId("project-gallery-count")).toHaveTextContent("3 / 3");
  });

  it("jumps straight to an item from its thumbnail, and marks the current one", async () => {
    const user = userEvent.setup();
    render(<ProjectGallery project={project([shot(1), shot(2), shot(3)])} />);
    const strip = screen.getByRole("list", { name: /all screenshots/i });
    const thumbs = within(strip).getAllByRole("button");
    expect(thumbs).toHaveLength(3);
    expect(thumbs[0]).toHaveAttribute("aria-current", "true");

    await user.click(within(strip).getByRole("button", { name: /Caption 3/ }));
    expect(caption()).toHaveTextContent("Caption 3");
    expect(thumbs[2]).toHaveAttribute("aria-current", "true");
    expect(thumbs[0]).not.toHaveAttribute("aria-current");
  });

  it("announces the caption politely as it changes", () => {
    render(<ProjectGallery project={project([shot(1), shot(2)])} />);
    expect(caption()).toHaveAttribute("aria-live", "polite");
  });

  it("steps with the arrow keys while focus is inside it, and claims the key so the popup does not switch project", async () => {
    const user = userEvent.setup();
    render(<ProjectGallery project={project([shot(1), shot(2), shot(3)])} />);
    const seen: boolean[] = [];
    const spy = (e: KeyboardEvent) => seen.push(e.defaultPrevented);
    document.addEventListener("keydown", spy);

    screen.getByRole("button", { name: "Next screenshot" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(caption()).toHaveTextContent("Caption 2");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(caption()).toHaveTextContent("Caption 3");
    expect(seen.every(Boolean)).toBe(true);

    document.removeEventListener("keydown", spy);
  });

  it("ignores arrows with a modifier held (Alt+Left is the browser's Back)", async () => {
    const user = userEvent.setup();
    render(<ProjectGallery project={project([shot(1), shot(2)])} />);
    screen.getByRole("button", { name: "Next screenshot" }).focus();
    await user.keyboard("{Alt>}{ArrowRight}{/Alt}{Control>}{ArrowRight}{/Control}{Shift>}{ArrowRight}{/Shift}");
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("has no arrows, counter or thumbnails when there is only one item", () => {
    render(<ProjectGallery project={project([shot(1)])} />);
    expect(screen.queryByRole("button", { name: /screenshot/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("project-gallery-count")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: /all screenshots/i })).not.toBeInTheDocument();
    expect(caption()).toHaveTextContent("Caption 1");
  });
});

describe("ProjectGallery: stage shape", () => {
  const stage = () => screen.getByTestId("project-gallery-stage");

  it("is wide when every item is landscape, so landscape shots fill it", () => {
    render(<ProjectGallery project={project([shot(1, "browser"), shot(2, "none")])} />);
    expect(stage()).toHaveAttribute("data-shape", "wide");
  });

  it("is tall when any item is a phone shot", () => {
    render(<ProjectGallery project={project([shot(1, "browser"), shot(2, "phone")])} />);
    expect(stage()).toHaveAttribute("data-shape", "tall");
  });

  it("is tall when any item is a portrait picture, even unframed", () => {
    render(<ProjectGallery project={project([shot(1, "none"), { ...shot(2, "none"), portrait: true }])} />);
    expect(stage()).toHaveAttribute("data-shape", "tall");
  });
});

describe("ProjectGallery: frames", () => {
  it("puts a phone shot in a phone frame", () => {
    render(<ProjectGallery project={project([shot(1, "phone")])} />);
    expect(screen.getByTestId("project-gallery-stage").querySelector('[data-frame="phone"]')).not.toBeNull();
  });

  it("puts a web shot in a browser frame whose address bar shows the live demo's host", () => {
    render(<ProjectGallery project={project([shot(1, "browser")])} />);
    const frame = screen.getByTestId("project-gallery-stage").querySelector('[data-frame="browser"]');
    expect(frame).not.toBeNull();
    expect(frame).toHaveTextContent("eiyu-system.vercel.app");
  });

  it("leaves the address bar empty when the project has no live demo", () => {
    render(<ProjectGallery project={project([shot(1, "browser")], { links: [] })} />);
    const frame = screen.getByTestId("project-gallery-stage").querySelector('[data-frame="browser"]');
    expect(frame?.textContent?.trim()).toBe("");
  });

  it("shows an unframed picture as it is", () => {
    render(<ProjectGallery project={project([shot(1, "none")])} />);
    expect(screen.getByTestId("project-gallery-stage").querySelector('[data-frame="none"]')).not.toBeNull();
  });
});

describe("ProjectGallery: demo clips", () => {
  const clip: ProjectMedia = {
    src: "/projects/x/poster.webp",
    video: "/projects/x/clip.mp4",
    captions: "/projects/x/clip.vtt",
    alt: "Demo clip",
    caption: "Clip caption",
    frame: "browser",
  };

  it("shows the clip with its poster and native controls, and never starts it on its own", () => {
    render(<ProjectGallery project={project([clip])} />);
    const video = screen.getByTestId("project-gallery-stage").querySelector("video")!;
    expect(video).toHaveAttribute("src", "/projects/x/clip.mp4");
    expect(video).toHaveAttribute("poster", "/projects/x/poster.webp");
    expect(video).toHaveAttribute("controls");
    expect(video).toHaveAttribute("preload", "none");
    expect(video).not.toHaveAttribute("autoplay");
    expect(video).not.toHaveAttribute("loop");
    expect(video).toHaveAccessibleName("Demo clip");
  });

  it("attaches its captions track when it has one", () => {
    render(<ProjectGallery project={project([clip])} />);
    const track = screen.getByTestId("project-gallery-stage").querySelector("track");
    expect(track).toHaveAttribute("kind", "captions");
    expect(track).toHaveAttribute("src", "/projects/x/clip.vtt");
    expect(track).toHaveAttribute("srclang", "en");
  });

  it("has no track for a clip without captions", () => {
    render(<ProjectGallery project={project([{ ...clip, captions: undefined }])} />);
    expect(screen.getByTestId("project-gallery-stage").querySelector("track")).toBeNull();
  });

  it("marks a clip's thumbnail as a clip", () => {
    render(<ProjectGallery project={project([shot(1), clip])} />);
    expect(screen.getByRole("button", { name: /clip: clip caption/i })).toBeInTheDocument();
  });

  it("leaves the arrow keys to the video player's own seek controls", () => {
    render(<ProjectGallery project={project([clip, shot(2)])} />);
    const video = screen.getByTestId("project-gallery-stage").querySelector("video")!;
    const event = fireEvent.keyDown(video, { key: "ArrowRight" });
    expect(event).toBe(true); // not default-prevented
    expect(caption()).toHaveTextContent("Clip caption");
  });
});

describe("ProjectGallery: no screenshots yet", () => {
  it("shows a designed cover instead of an empty gallery", () => {
    render(<ProjectGallery project={project(undefined, { category: "mobile", status: "in-progress" })} />);
    const cover = screen.getByTestId("project-gallery-cover");
    expect(cover).toHaveTextContent(/screenshots coming soon/i);
    expect(cover.querySelector("img")).toHaveAttribute("src", eiyu.thumbnail.src);
    expect(screen.queryByTestId("project-gallery-stage")).not.toBeInTheDocument();
  });

  it("treats an empty media list the same as none", () => {
    render(<ProjectGallery project={project([])} />);
    expect(screen.getByTestId("project-gallery-cover")).toBeInTheDocument();
  });

  it("asks for device photos on a hardware project", () => {
    render(<ProjectGallery project={project(undefined, { category: "iot", status: "complete" })} />);
    expect(screen.getByTestId("project-gallery-cover")).toHaveTextContent(/device photos coming soon/i);
  });

  it("says a project in planning has nothing to show yet", () => {
    render(<ProjectGallery project={project(undefined, { category: "game", status: "planning" })} />);
    expect(screen.getByTestId("project-gallery-cover")).toHaveTextContent(/in planning/i);
  });
});

describe("ProjectGallery: swiping on a touch screen", () => {
  type Point = { x: number; y: number };
  const stage = () => screen.getByTestId("project-gallery-stage");

  /** One finger (or pen) down at `from`, up at `to`, on `target` (the stage's picture by default). */
  function swipe(from: Point, to: Point, options: { pointerType?: string; target?: Element } = {}) {
    const target = options.target ?? stage().querySelector(".pg-media")!;
    const pointer = { pointerId: 7, pointerType: options.pointerType ?? "touch", isPrimary: true };
    fireEvent.pointerDown(target, { ...pointer, clientX: from.x, clientY: from.y });
    fireEvent.pointerUp(target, { ...pointer, clientX: to.x, clientY: to.y });
  }

  const three = () => project([shot(1), shot(2), shot(3)]);

  afterEach(() => {
    Reflect.deleteProperty(window, "visualViewport");
  });

  it("a swipe to the left shows the next screenshot, and one to the right the previous", () => {
    render(<ProjectGallery project={three()} />);

    swipe({ x: 300, y: 200 }, { x: 200, y: 210 });
    expect(caption()).toHaveTextContent("Caption 2");
    expect(screen.getByTestId("project-gallery-count")).toHaveTextContent("2 / 3");

    swipe({ x: 200, y: 200 }, { x: 300, y: 195 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("wraps around the ends, like the buttons", () => {
    render(<ProjectGallery project={three()} />);
    swipe({ x: 200, y: 200 }, { x: 300, y: 200 });
    expect(caption()).toHaveTextContent("Caption 3");
  });

  it("works with a pen too", () => {
    render(<ProjectGallery project={three()} />);
    swipe({ x: 300, y: 200 }, { x: 200, y: 200 }, { pointerType: "pen" });
    expect(caption()).toHaveTextContent("Caption 2");
  });

  it("ignores a short drag", () => {
    render(<ProjectGallery project={three()} />);
    swipe({ x: 300, y: 200 }, { x: 275, y: 200 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("ignores a drag that is mostly up or down (that is the sheet scrolling)", () => {
    render(<ProjectGallery project={three()} />);
    swipe({ x: 300, y: 200 }, { x: 250, y: 120 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("ignores a mouse drag: a mouse has the arrow buttons", () => {
    render(<ProjectGallery project={three()} />);
    swipe({ x: 300, y: 200 }, { x: 150, y: 200 }, { pointerType: "mouse" });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("leaves a clip's player alone: a swipe that starts on the video does nothing", async () => {
    const user = userEvent.setup();
    const clip: ProjectMedia = { ...shot(2), video: "/projects/x/clip.mp4", caption: "A clip" };
    render(<ProjectGallery project={project([shot(1), clip, shot(3)])} />);
    await user.click(screen.getByRole("button", { name: "Clip: A clip" }));

    swipe({ x: 300, y: 200 }, { x: 150, y: 200 }, { target: stage().querySelector("video")! });
    expect(caption()).toHaveTextContent("A clip");
  });

  it("drops the swipe when the browser takes the gesture over (pointercancel)", () => {
    render(<ProjectGallery project={three()} />);
    const target = stage().querySelector(".pg-media")!;
    const pointer = { pointerId: 7, pointerType: "touch", isPrimary: true };
    fireEvent.pointerDown(target, { ...pointer, clientX: 300, clientY: 200 });
    fireEvent.pointerCancel(target, pointer);
    fireEvent.pointerUp(target, { ...pointer, clientX: 150, clientY: 200 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("drops the swipe when a second finger lands (a pinch, not a swipe)", () => {
    render(<ProjectGallery project={three()} />);
    const target = stage().querySelector(".pg-media")!;
    fireEvent.pointerDown(target, { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 300, clientY: 200 });
    fireEvent.pointerDown(target, { pointerId: 2, pointerType: "touch", isPrimary: false, clientX: 320, clientY: 260 });
    fireEvent.pointerUp(target, { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 200 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("does nothing while the page is pinch-zoomed in, so panning the zoomed picture never flips it", () => {
    Object.defineProperty(window, "visualViewport", { value: { scale: 2 }, configurable: true });
    render(<ProjectGallery project={three()} />);
    swipe({ x: 300, y: 200 }, { x: 150, y: 200 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("does nothing with a single screenshot", () => {
    render(<ProjectGallery project={project([shot(1)])} />);
    swipe({ x: 300, y: 200 }, { x: 150, y: 200 });
    expect(caption()).toHaveTextContent("Caption 1");
  });

  it("leaves vertical scrolling and pinch-zoom to the browser, taking only sideways drags", () => {
    // `pan-y` alone would also switch off pinch-zoom, the only way to read a web screenshot on a phone.
    const stageRule = galleryCss.match(/\.pg-stage\s*\{[^}]*\}/)?.[0] ?? "";
    expect(stageRule).toMatch(/touch-action:\s*pan-y pinch-zoom;/);
  });
});
