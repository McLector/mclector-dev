import { describe, expect, it } from "vitest";
import {
  bandBoost,
  fallDelay,
  horizonFade,
  liftFromScroll,
  makeStars,
  parallaxY,
  rippleBoost,
  smoothstep01,
  spotBoost,
  strengthParams,
  twinkle,
} from "./skyMath";

describe("smoothstep01", () => {
  it("is 0 at and below 0, 1 at and above 1, and 0.5 at the midpoint", () => {
    expect(smoothstep01(-3)).toBe(0);
    expect(smoothstep01(0)).toBe(0);
    expect(smoothstep01(0.5)).toBeCloseTo(0.5, 10);
    expect(smoothstep01(1)).toBe(1);
    expect(smoothstep01(7)).toBe(1);
  });
  it("treats NaN as 0 so a bad number can never light a star", () => {
    expect(smoothstep01(Number.NaN)).toBe(0);
  });
});

describe("strengthParams", () => {
  it("maps strength 0..1 to the mock-up's radius 80..180 and power 0.5..1", () => {
    expect(strengthParams(0)).toEqual({ radius: 80, power: 0.5 });
    expect(strengthParams(1)).toEqual({ radius: 180, power: 1 });
    const mid = strengthParams(0.55);
    expect(mid.radius).toBeCloseTo(135, 10);
    expect(mid.power).toBeCloseTo(0.775, 10);
  });
  it("clamps strengths outside 0..1 and survives NaN", () => {
    expect(strengthParams(-5)).toEqual({ radius: 80, power: 0.5 });
    expect(strengthParams(9)).toEqual({ radius: 180, power: 1 });
    expect(strengthParams(Number.NaN)).toEqual({ radius: 80, power: 0.5 });
  });
});

describe("spotBoost", () => {
  it("is the full power at the centre and 0 at or beyond the radius", () => {
    expect(spotBoost(0, 100, 0.8)).toBeCloseTo(0.8, 10);
    expect(spotBoost(100, 100, 0.8)).toBe(0);
    expect(spotBoost(250, 100, 0.8)).toBe(0);
  });
  it("falls off smoothly: half the radius gives half the power", () => {
    expect(spotBoost(50, 100, 1)).toBeCloseTo(0.5, 10);
  });
  it("never increases with distance", () => {
    let prev = Infinity;
    for (let d = 0; d <= 120; d += 5) {
      const b = spotBoost(d, 100, 1);
      expect(b).toBeLessThanOrEqual(prev);
      prev = b;
    }
  });
  it("returns 0 for a zero or negative radius, and for non-finite input", () => {
    expect(spotBoost(0, 0, 1)).toBe(0);
    expect(spotBoost(0, -10, 1)).toBe(0);
    expect(spotBoost(Number.NaN, 100, 1)).toBe(0);
    expect(spotBoost(10, Number.NaN, 1)).toBe(0);
    expect(spotBoost(10, 100, Number.NaN)).toBe(0);
  });
});

describe("bandBoost", () => {
  it("lights stars on the band line and fades to 0 at the band's edge", () => {
    expect(bandBoost(0, 110, 0.9)).toBeCloseTo(0.9, 10);
    expect(bandBoost(110, 110, 0.9)).toBe(0);
    expect(bandBoost(-55, 110, 1)).toBeCloseTo(0.5, 10);
  });
  it("is 0 for a bad radius", () => {
    expect(bandBoost(0, 0, 1)).toBe(0);
  });
});

describe("rippleBoost", () => {
  it("peaks where a star sits on the ring and is 0 more than 22px from it", () => {
    expect(rippleBoost(100, 100, 1, 1)).toBeCloseTo(1, 10);
    expect(rippleBoost(122, 100, 1, 1)).toBe(0);
    expect(rippleBoost(60, 100, 1, 1)).toBe(0);
  });
  it("scales with the ring's fading alpha and with strength (0.5..1 of it)", () => {
    expect(rippleBoost(100, 100, 0.5, 1)).toBeCloseTo(0.5, 10);
    expect(rippleBoost(100, 100, 1, 0)).toBeCloseTo(0.5, 10);
  });
  it("is symmetric inside and outside the ring", () => {
    expect(rippleBoost(90, 100, 1, 1)).toBeCloseTo(rippleBoost(110, 100, 1, 1), 10);
  });
  it("is 0 for a dead ring (alpha 0) and for NaN", () => {
    expect(rippleBoost(100, 100, 0, 1)).toBe(0);
    expect(rippleBoost(Number.NaN, 100, 1, 1)).toBe(0);
  });
});

describe("horizonFade (the same mask the CSS star layers used)", () => {
  it("is fully visible in the top 20% and gone by 76%", () => {
    expect(horizonFade(0)).toBe(1);
    expect(horizonFade(0.2)).toBe(1);
    expect(horizonFade(0.76)).toBe(0);
    expect(horizonFade(1)).toBe(0);
  });
  it("is linear in between", () => {
    expect(horizonFade(0.48)).toBeCloseTo(0.5, 10);
  });
  it("clamps out-of-range and NaN input", () => {
    expect(horizonFade(-1)).toBe(1);
    expect(horizonFade(4)).toBe(0);
    expect(horizonFade(Number.NaN)).toBe(0);
  });
});

describe("parallaxY", () => {
  it("leaves a star where it is at scroll 0", () => {
    expect(parallaxY(120, 760, 0, 0)).toBeCloseTo(120, 10);
    expect(parallaxY(120, 760, 0, 1)).toBeCloseTo(120, 10);
  });
  it("moves the near layer (1) faster than the far layer (0) as the page scrolls", () => {
    const far = 300 - parallaxY(300, 760, 400, 0);
    const near = 300 - parallaxY(300, 760, 400, 1);
    expect(far).toBeCloseTo(400 * 0.05, 10);
    expect(near).toBeCloseTo(400 * 0.14, 10);
    expect(near).toBeGreaterThan(far);
  });
  it("wraps into [0, height) for huge and negative scroll", () => {
    for (const scroll of [-100000, -1, 0, 99999, 1e9]) {
      for (const layer of [0, 1] as const) {
        const y = parallaxY(10, 760, scroll, layer);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(760);
      }
    }
  });
  it("returns 0 for a zero-height canvas and ignores a NaN scroll", () => {
    expect(parallaxY(5, 0, 100, 0)).toBe(0);
    expect(parallaxY(5, -4, 100, 0)).toBe(0);
    expect(parallaxY(120, 760, Number.NaN, 0)).toBeCloseTo(120, 10);
  });
});

describe("liftFromScroll", () => {
  it("is 0 at the top, 1 at the bottom and linear between", () => {
    expect(liftFromScroll(0, 1000)).toBe(0);
    expect(liftFromScroll(500, 1000)).toBe(0.5);
    expect(liftFromScroll(1000, 1000)).toBe(1);
  });
  it("clamps overscroll and handles a page that cannot scroll", () => {
    expect(liftFromScroll(-40, 1000)).toBe(0);
    expect(liftFromScroll(2000, 1000)).toBe(1);
    expect(liftFromScroll(10, 0)).toBe(0);
    expect(liftFromScroll(Number.NaN, 1000)).toBe(0);
  });
});

describe("fallDelay", () => {
  it("spans 20..40 seconds with a mouse", () => {
    expect(fallDelay(0, false)).toBe(20);
    expect(fallDelay(1, false)).toBe(40);
    expect(fallDelay(0.5, false)).toBe(30);
  });
  it("is twice as long on touch (half as often)", () => {
    expect(fallDelay(0, true)).toBe(40);
    expect(fallDelay(1, true)).toBe(80);
  });
  it("clamps a random value outside 0..1 and survives NaN", () => {
    expect(fallDelay(-3, false)).toBe(20);
    expect(fallDelay(9, false)).toBe(40);
    expect(fallDelay(Number.NaN, false)).toBe(20);
  });
});

describe("twinkle", () => {
  it("is exactly 1 on the still frame, whatever the time", () => {
    expect(twinkle(123.4, 1.1, 2, true)).toBe(1);
  });
  it("stays within 1 ± 0.22 while animating", () => {
    for (let t = 0; t < 30; t += 0.37) {
      const v = twinkle(t, 1.3, 0.7, false);
      expect(v).toBeGreaterThanOrEqual(0.78 - 1e-9);
      expect(v).toBeLessThanOrEqual(1.22 + 1e-9);
    }
  });
});

describe("makeStars", () => {
  it("makes 90 far and 30 near stars by default", () => {
    const stars = makeStars(7);
    expect(stars).toHaveLength(120);
    expect(stars.filter((s) => s.layer === 0)).toHaveLength(90);
    expect(stars.filter((s) => s.layer === 1)).toHaveLength(30);
  });
  it("is deterministic for a seed and differs between seeds", () => {
    expect(makeStars(7)).toEqual(makeStars(7));
    expect(makeStars(7)).not.toEqual(makeStars(8));
  });
  it("keeps every field finite and positions inside [0, 1)", () => {
    for (const s of makeStars(11)) {
      for (const v of [s.x, s.y, s.r, s.a, s.sp, s.ph]) expect(Number.isFinite(v)).toBe(true);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThan(1);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThan(1);
      expect(s.a).toBeGreaterThan(0);
      expect(s.a).toBeLessThanOrEqual(1);
    }
  });
  it("draws near stars larger than far stars", () => {
    const stars = makeStars(11);
    const mean = (layer: 0 | 1) => {
      const xs = stars.filter((s) => s.layer === layer).map((s) => s.r);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(mean(1)).toBeGreaterThan(mean(0));
  });
  it("honours custom counts, including none", () => {
    expect(makeStars(1, 0, 0)).toEqual([]);
    expect(makeStars(1, 3, 2)).toHaveLength(5);
  });
});
