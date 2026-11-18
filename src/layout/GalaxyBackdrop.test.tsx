import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { GalaxyBackdrop } from "./GalaxyBackdrop";
import { setMotion } from "@/lib/motion";

/**
 * The backdrop is the CSS sky and horizon plus one canvas of stars (src/layout/sky). With Animations off it is a
 * still frame: no frame loop and no pointer, scroll or visibility listener. They exist only while it is on.
 */
describe("GalaxyBackdrop", () => {
  const root = document.documentElement;
  let spies: { mockRestore: () => void }[] = [];

  beforeEach(() => {
    root.removeAttribute("data-motion");
    root.dataset.input = "mouse";
    localStorage.clear();
    // jsdom has no canvas: give it a context that accepts every call.
    const gradient = { addColorStop: () => {} };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k: string) => (k in t ? t[k] : () => (k.startsWith("create") ? gradient : undefined)),
      set: (t, k: string, v) => ((t[k] = v), true),
    });
    spies.push(vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D));
  });
  afterEach(() => {
    root.removeAttribute("data-motion");
    root.removeAttribute("data-input");
    localStorage.clear();
    spies.forEach((spy) => spy.mockRestore());
    spies = [];
  });

  it("renders the sky, the star canvas and the horizon hairline, hidden from assistive tech", () => {
    const { container } = render(<GalaxyBackdrop />);
    for (const selector of [".galaxy", ".sky-canvas", ".horizon-line"]) {
      const el = container.querySelector(selector);
      expect(el, selector).not.toBeNull();
      expect(el!.getAttribute("aria-hidden"), selector).toBe("true");
    }
    expect(container.querySelector(".sky-canvas")!.tagName).toBe("CANVAS");
  });

  it("renders none of the removed layers", () => {
    const { container } = render(<GalaxyBackdrop />);
    for (const selector of [".stars", ".stars-near", ".galaxy-parallax", ".starfield-grid", ".comet"]) {
      expect(container.querySelector(selector), selector).toBeNull();
    }
  });

  it("with Animations off, schedules no frame and listens only for resize", () => {
    const add = vi.spyOn(window, "addEventListener");
    const raf = vi.spyOn(window, "requestAnimationFrame");
    spies.push(add, raf);
    render(<GalaxyBackdrop />);
    const types = add.mock.calls.map((call) => call[0]);
    expect(types).toContain("resize");
    for (const t of ["pointermove", "pointerdown", "scroll"]) expect(types).not.toContain(t);
    expect(raf).not.toHaveBeenCalled();
  });

  it("turning Animations on starts the loop and the listeners, and turning it off removes them, with no reload", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const raf = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    const caf = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    spies.push(add, remove, raf, caf);

    render(<GalaxyBackdrop />);
    act(() => setMotion("on"));
    const added = add.mock.calls.map((call) => call[0]);
    for (const t of ["pointermove", "pointerdown", "scroll"]) expect(added).toContain(t);
    expect(raf).toHaveBeenCalled();

    act(() => setMotion("off"));
    const removed = remove.mock.calls.map((call) => call[0]);
    for (const t of ["pointermove", "pointerdown", "scroll"]) expect(removed).toContain(t);
    expect(caf).toHaveBeenCalled();
  });

  it("unmounting removes every listener and stops following the Animations toggle", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const raf = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    spies.push(remove, raf);
    const { unmount } = render(<GalaxyBackdrop />);
    unmount();
    expect(remove.mock.calls.map((call) => call[0])).toContain("resize");
    act(() => setMotion("on"));
    expect(raf).not.toHaveBeenCalled();
  });
});
