import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMotion } from "@/lib/motion";
import { createSkyEngine, type SkyEngine } from "./skyEngine";

type Calls = Record<string, unknown[][]>;

function recordingCtx() {
  const calls: Calls = {};
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(t, key: string) {
      if (key in t) return t[key];
      return (...args: unknown[]) => {
        (calls[key] ||= []).push(args);
        return key === "createRadialGradient" || key === "createLinearGradient" ? gradient : undefined;
      };
    },
    set(t, key: string, v) {
      t[key] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}
const count = (calls: Calls, name: string) => (calls[name] ?? []).length;

/** A manual frame loop: callbacks queue until `flush(ms)` runs them. */
function makeLoop() {
  let id = 0;
  const queue = new Map<number, FrameRequestCallback>();
  const caf = vi.fn((i: number) => void queue.delete(i));
  return {
    raf: (cb: FrameRequestCallback) => {
      queue.set(++id, cb);
      return id;
    },
    caf,
    get pending() {
      return queue.size;
    },
    flush(ms: number) {
      const batch = [...queue.values()];
      queue.clear();
      for (const cb of batch) cb(ms);
    },
  };
}

/** Tracks which listeners are live on window, document and <html>, by event type. */
function trackListeners() {
  const ids = new WeakMap<object, number>();
  let n = 0;
  const idOf = (f: object) => ids.get(f) ?? (ids.set(f, ++n), n);
  const live = new Set<string>();
  const targets: EventTarget[] = [window, document, document.documentElement];
  // jsdom defines these as own properties on window but inherits them on document and <html>: remember which.
  const originals = targets.map((t) => ({
    add: t.addEventListener,
    rm: t.removeEventListener,
    own: Object.prototype.hasOwnProperty.call(t, "addEventListener"),
  }));
  targets.forEach((t, i) => {
    const add = t.addEventListener.bind(t);
    const rm = t.removeEventListener.bind(t);
    (t as { addEventListener: unknown }).addEventListener = (type: string, fn: EventListener, o?: unknown) => {
      live.add(`${i}|${type}|${idOf(fn)}`);
      add(type, fn, o as AddEventListenerOptions);
    };
    (t as { removeEventListener: unknown }).removeEventListener = (type: string, fn: EventListener, o?: unknown) => {
      live.delete(`${i}|${type}|${idOf(fn)}`);
      rm(type, fn, o as EventListenerOptions);
    };
  });
  return {
    types: () => [...live].map((k) => k.split("|")[1]).sort(),
    restore: () =>
      targets.forEach((t, i) => {
        const o = originals[i];
        if (o.own) {
          t.addEventListener = o.add;
          t.removeEventListener = o.rm;
        } else {
          delete (t as Partial<EventTarget>).addEventListener;
          delete (t as Partial<EventTarget>).removeEventListener;
        }
      }),
  };
}

function pointer(type: string, init: { x?: number; y?: number; pointerType?: string; button?: number } = {}, target: EventTarget = window) {
  const ev = new MouseEvent(type, { clientX: init.x ?? 0, clientY: init.y ?? 0, button: init.button ?? 0, bubbles: true });
  Object.defineProperty(ev, "pointerType", { value: init.pointerType ?? "mouse" });
  target.dispatchEvent(ev);
}

describe("createSkyEngine", () => {
  const root = document.documentElement;
  let canvas: HTMLCanvasElement;
  let rec: ReturnType<typeof recordingCtx>;
  let loop: ReturnType<typeof makeLoop>;
  let tracker: ReturnType<typeof trackListeners>;
  let engine: SkyEngine | undefined;
  let clock = 0;

  const make = (over: { random?: () => number } = {}) => {
    engine = createSkyEngine(canvas, { raf: loop.raf, caf: loop.caf, now: () => clock, random: over.random ?? (() => 0) });
    return engine;
  };
  const frame = (ms: number) => {
    clock = ms;
    loop.flush(ms);
  };
  const setDims = (w: number, h: number, dpr = 1) => {
    Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: h, configurable: true });
    Object.defineProperty(window, "devicePixelRatio", { value: dpr, configurable: true });
  };

  beforeEach(() => {
    root.removeAttribute("data-motion");
    root.removeAttribute("data-theme");
    root.dataset.input = "mouse";
    root.style.removeProperty("--sky-lift");
    localStorage.clear();
    clock = 0;
    setDims(1024, 768);
    canvas = document.createElement("canvas");
    rec = recordingCtx();
    canvas.getContext = (() => rec.ctx) as unknown as typeof canvas.getContext;
    loop = makeLoop();
    tracker = trackListeners();
    document.body.innerHTML = "";
  });
  afterEach(() => {
    engine?.destroy();
    engine = undefined;
    tracker.restore();
    root.removeAttribute("data-motion");
    root.removeAttribute("data-input");
    root.style.removeProperty("--sky-lift");
    localStorage.clear();
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
  });

  describe("motion off (the default)", () => {
    it("draws the still frame once, schedules no frame and listens only for resize", () => {
      make();
      expect(count(rec.calls, "clearRect")).toBe(1);
      expect(count(rec.calls, "arc")).toBeGreaterThan(0);
      expect(count(rec.calls, "stroke")).toBe(0);
      expect(loop.pending).toBe(0);
      expect(tracker.types()).toEqual(["resize"]);
    });

    it("ignores pointer events entirely", () => {
      make();
      pointer("pointerdown", { x: 100, y: 100 }, document.body);
      pointer("pointermove", { x: 100, y: 100 });
      expect(count(rec.calls, "stroke")).toBe(0);
      expect(loop.pending).toBe(0);
    });

    it("sizes the canvas to the viewport and caps the device pixel ratio at 2", () => {
      setDims(800, 600, 3);
      make();
      expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
      engine!.destroy();
      setDims(800, 600, 1);
      make();
      expect([canvas.width, canvas.height]).toEqual([800, 600]);
    });

    it("redraws the still frame when the viewport is resized", () => {
      make();
      setDims(500, 400);
      window.dispatchEvent(new Event("resize"));
      expect(count(rec.calls, "clearRect")).toBe(2);
      expect([canvas.width, canvas.height]).toEqual([500, 400]);
    });

    it("redraws the still frame when the theme changes", async () => {
      make();
      root.dataset.theme = "light";
      await Promise.resolve();
      await Promise.resolve();
      expect(count(rec.calls, "clearRect")).toBe(2);
    });

    it("does nothing, without throwing, in a zero-size viewport", () => {
      setDims(0, 0);
      expect(() => make()).not.toThrow();
      expect(count(rec.calls, "clearRect")).toBe(0);
    });

    it("survives a browser with no 2D context", () => {
      canvas.getContext = (() => null) as unknown as typeof canvas.getContext;
      expect(() => make()).not.toThrow();
      expect(() => setMotion("on")).not.toThrow();
      expect(loop.pending).toBe(0);
    });
  });

  describe("motion on", () => {
    beforeEach(() => setMotion("on"));

    it("starts one frame loop and listens for pointer, scroll and visibility", () => {
      make();
      expect(loop.pending).toBe(1);
      expect(tracker.types()).toEqual(["pointerdown", "pointerleave", "pointermove", "resize", "scroll", "visibilitychange"]);
      frame(16);
      expect(count(rec.calls, "clearRect")).toBe(1); // the first animated frame (no still frame is drawn first)
      expect(loop.pending).toBe(1);
    });

    it("switching Animations off stops the loop, removes the listeners and redraws the still frame", () => {
      make();
      frame(16);
      const before = count(rec.calls, "clearRect");
      root.style.setProperty("--sky-lift", "0.4");
      setMotion("off");
      expect(loop.pending).toBe(0);
      expect(loop.caf).toHaveBeenCalled();
      expect(tracker.types()).toEqual(["resize"]);
      expect(count(rec.calls, "clearRect")).toBe(before + 1);
      expect(root.style.getPropertyValue("--sky-lift")).toBe("");
    });

    it("switching off and on again never doubles up listeners or frames", () => {
      make();
      setMotion("off");
      setMotion("on");
      expect(loop.pending).toBe(1);
      expect(tracker.types()).toEqual(["pointerdown", "pointerleave", "pointermove", "resize", "scroll", "visibilitychange"]);
    });

    it("pauses while the tab is hidden and resumes when it is visible again", () => {
      make();
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      expect(loop.pending).toBe(0);
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      expect(loop.pending).toBe(1);
    });

    it("a mouse move lights a glow around the cursor", () => {
      make();
      pointer("pointermove", { x: 400, y: 300 });
      frame(16);
      expect(count(rec.calls, "createRadialGradient")).toBeGreaterThan(0);
    });

    it("a touch move does not move the cursor glow", () => {
      make();
      pointer("pointermove", { x: 400, y: 300, pointerType: "touch" });
      frame(16);
      expect(count(rec.calls, "createRadialGradient")).toBe(0);
    });

    it("the glow fades out after the cursor leaves the page", () => {
      make();
      pointer("pointermove", { x: 400, y: 300 });
      frame(16);
      root.dispatchEvent(new Event("pointerleave"));
      for (let i = 2; i < 200; i++) frame(i * 16);
      const before = count(rec.calls, "createRadialGradient");
      frame(201 * 16);
      expect(count(rec.calls, "createRadialGradient")).toBe(before);
    });

    it("a click or tap on empty sky sends a ripple ring", () => {
      for (const pointerType of ["mouse", "touch"]) {
        rec = recordingCtx();
        canvas.getContext = (() => rec.ctx) as unknown as typeof canvas.getContext;
        engine?.destroy();
        make();
        pointer("pointerdown", { x: 300, y: 300, pointerType }, document.body);
        frame(16);
        expect(count(rec.calls, "stroke"), pointerType).toBeGreaterThan(0);
      }
    });

    it("ignores clicks on links, buttons, inputs, cards and the right mouse button", () => {
      make();
      const a = document.body.appendChild(document.createElement("a"));
      const button = document.body.appendChild(document.createElement("button"));
      const input = document.body.appendChild(document.createElement("input"));
      const card = document.body.appendChild(document.createElement("section"));
      card.setAttribute("data-bento-area", "skills");
      const inner = card.appendChild(document.createElement("p"));
      for (const el of [a, button, input, card, inner]) pointer("pointerdown", { x: 50, y: 50 }, el);
      pointer("pointerdown", { x: 50, y: 50, button: 2 }, document.body);
      frame(16);
      expect(count(rec.calls, "stroke")).toBe(0);
    });

    it("ripples die out after about 1.5 seconds", () => {
      make();
      pointer("pointerdown", { x: 300, y: 300 }, document.body);
      frame(16);
      expect(count(rec.calls, "stroke")).toBeGreaterThan(0);
      for (let t = 32; t <= 1700; t += 50) frame(t);
      const before = count(rec.calls, "stroke");
      frame(1800);
      expect(count(rec.calls, "stroke")).toBe(before);
    });

    it("scrolling lifts the horizon glow by how far down the page you are", () => {
      make();
      Object.defineProperty(window, "scrollY", { value: 500, configurable: true });
      Object.defineProperty(root, "scrollHeight", { value: 1768, configurable: true });
      window.dispatchEvent(new Event("scroll"));
      expect(Number(root.style.getPropertyValue("--sky-lift"))).toBeCloseTo(0.5, 3);
    });

    it("a falling star appears after 20 s with a mouse, and not before", () => {
      make({ random: () => 0 });
      frame(16);
      frame(10_000);
      expect(count(rec.calls, "createLinearGradient")).toBe(0);
      frame(21_000);
      expect(count(rec.calls, "createLinearGradient")).toBeGreaterThan(0);
    });

    it("falling stars are half as frequent on touch (40 s)", () => {
      root.dataset.input = "touch";
      make({ random: () => 0 });
      frame(16);
      frame(21_000);
      expect(count(rec.calls, "createLinearGradient")).toBe(0);
      frame(41_000);
      expect(count(rec.calls, "createLinearGradient")).toBeGreaterThan(0);
    });

    it("a huge gap between frames (a throttled tab) does not blow up the animation", () => {
      make();
      pointer("pointerdown", { x: 300, y: 300 }, document.body);
      frame(16);
      expect(() => frame(10 * 60 * 1000)).not.toThrow();
    });
  });

  describe("destroy", () => {
    it("removes every listener, cancels the frame and stops following the Animations toggle", () => {
      setMotion("on");
      make();
      engine!.destroy();
      expect(tracker.types()).toEqual([]);
      expect(loop.pending).toBe(0);
      setMotion("off");
      setMotion("on");
      expect(loop.pending).toBe(0);
      expect(tracker.types()).toEqual([]);
    });

    it("is safe to call twice", () => {
      make();
      engine!.destroy();
      expect(() => engine!.destroy()).not.toThrow();
    });
  });
});
