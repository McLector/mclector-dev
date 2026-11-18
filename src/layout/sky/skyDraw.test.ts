import { describe, expect, it } from "vitest";
import { drawSky, type Scene } from "./skyDraw";
import type { Star } from "./skyMath";

type Calls = Record<string, unknown[][]>;

/** A recording stand-in for CanvasRenderingContext2D: every method call is logged, every property is stored. */
function recordingCtx() {
  const calls: Calls = {};
  const props: Record<string, unknown> = {};
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, key: string) {
      if (key in props) return props[key];
      return (...args: unknown[]) => {
        (calls[key] ||= []).push(args);
        if (key === "createRadialGradient" || key === "createLinearGradient") return gradient;
        return undefined;
      };
    },
    set(_t, key: string, value) {
      props[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, props };
}

const star = (over: Partial<Star> = {}): Star => ({ x: 0.5, y: 0.1, r: 1, a: 1, sp: 1, ph: 0, layer: 0, ...over });

const scene = (over: Partial<Scene> = {}): Scene => ({
  width: 1000,
  height: 1000,
  t: 0,
  still: false,
  theme: "dark",
  strength: 0.55,
  stars: [star()],
  pointer: null,
  pulses: [],
  ripples: [],
  falls: [],
  scrollY: 0,
  parallax: false,
  ...over,
});

const count = (calls: Calls, name: string) => (calls[name] ?? []).length;

describe("drawSky", () => {
  it("draws nothing for a zero-size or non-finite canvas", () => {
    for (const bad of [{ width: 0 }, { height: 0 }, { width: Number.NaN }, { height: -5 }]) {
      const { ctx, calls } = recordingCtx();
      drawSky(ctx, scene(bad));
      expect(Object.keys(calls), JSON.stringify(bad)).toEqual([]);
    }
  });

  it("clears the canvas first on every frame", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene());
    expect(calls.clearRect?.[0]).toEqual([0, 0, 1000, 1000]);
  });

  it("draws one dot per visible star and skips stars faded out near the horizon", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ still: true, stars: [star({ y: 0.1 }), star({ y: 0.5 }), star({ y: 0.9 })] }));
    expect(count(calls, "arc")).toBe(2);
  });

  it("the still frame ignores the pointer, ripples and falling stars entirely", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(
      ctx,
      scene({
        still: true,
        pointer: { x: 500, y: 100, k: 1 },
        pulses: [{ x: 500, y: 100, age: 0 }],
        ripples: [{ x: 500, y: 100, age: 0.3, r: 60, a: 1 }],
        falls: [{ x: 100, y: 100, vx: 300, vy: 150, age: 0.2, life: 1 }],
      }),
    );
    expect(count(calls, "stroke")).toBe(0);
    expect(count(calls, "createRadialGradient")).toBe(0);
    expect(count(calls, "createLinearGradient")).toBe(0);
    expect(count(calls, "arc")).toBe(1);
    expect((calls.arc[0] as number[])[2]).toBe(1);
  });

  it("a cursor over a star makes it bigger than its resting size and adds a glow", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ pointer: { x: 500, y: 100, k: 1 } }));
    const radii = (calls.arc as number[][]).map((a) => a[2]);
    expect(Math.max(...radii)).toBeGreaterThan(1.5);
    expect(count(calls, "createRadialGradient")).toBeGreaterThanOrEqual(1);
  });

  it("a cursor far from every star leaves the star at its resting size", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ pointer: { x: 5, y: 990, k: 1 } }));
    expect((calls.arc[0] as number[])[2]).toBe(1);
  });

  it("strokes a ring for each live ripple, and a second fainter ring once it is wide enough", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ stars: [], ripples: [{ x: 300, y: 300, age: 0.5, r: 100, a: 0.8 }] }));
    expect(count(calls, "stroke")).toBe(2);
    const small = recordingCtx();
    drawSky(small.ctx, scene({ stars: [], ripples: [{ x: 300, y: 300, age: 0.05, r: 10, a: 1 }] }));
    expect(count(small.calls, "stroke")).toBe(1);
  });

  it("a ripple ring wakes a star it passes over", () => {
    const resting = recordingCtx();
    drawSky(resting.ctx, scene({ stars: [star({ x: 0.5, y: 0.1 })] }));
    const lit = recordingCtx();
    // The ring (centre 500,500, radius 400) passes through the star at (500, 100).
    drawSky(lit.ctx, scene({ stars: [star({ x: 0.5, y: 0.1 })], ripples: [{ x: 500, y: 500, age: 2, r: 400, a: 1 }] }));
    expect((lit.calls.arc[0] as number[])[2]).toBeGreaterThan((resting.calls.arc[0] as number[])[2]);
  });

  it("draws a falling star as a gradient streak with a head dot", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ stars: [], falls: [{ x: 100, y: 100, vx: 300, vy: 150, age: 0.5, life: 1 }] }));
    expect(count(calls, "createLinearGradient")).toBe(1);
    expect(count(calls, "moveTo")).toBe(1);
    expect(count(calls, "lineTo")).toBe(1);
    expect(count(calls, "arc")).toBe(1);
  });

  it("uses additive light for the glow in dark, plain compositing in light, and always restores the default", () => {
    const dark = recordingCtx();
    const seen: unknown[] = [];
    const base = dark.ctx as unknown as Record<string, unknown>;
    drawSky(new Proxy(base, { set(t, k: string, v) { if (k === "globalCompositeOperation") seen.push(v); return Reflect.set(t, k, v); } }) as unknown as CanvasRenderingContext2D, scene({ pointer: { x: 500, y: 500, k: 1 } }));
    expect(seen).toContain("lighter");
    expect(dark.props.globalCompositeOperation).toBe("source-over");

    const light = recordingCtx();
    const seenLight: unknown[] = [];
    drawSky(new Proxy(light.ctx as unknown as Record<string, unknown>, { set(t, k: string, v) { if (k === "globalCompositeOperation") seenLight.push(v); return Reflect.set(t, k, v); } }) as unknown as CanvasRenderingContext2D, scene({ theme: "light", pointer: { x: 500, y: 500, k: 1 } }));
    expect(seenLight).not.toContain("lighter");
  });

  it("wraps star positions under parallax so a huge scroll never draws off-canvas", () => {
    const { ctx, calls } = recordingCtx();
    drawSky(ctx, scene({ parallax: true, scrollY: 1e9, stars: [star({ y: 0.05 }), star({ y: 0.12, layer: 1 })] }));
    for (const a of calls.arc as number[][]) {
      expect(a[1]).toBeGreaterThanOrEqual(0);
      expect(a[1]).toBeLessThanOrEqual(1000);
    }
  });
});
