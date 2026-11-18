/**
 * Pure maths for the interactive sky. No DOM, no canvas, no clock: everything here is a function of its
 * arguments, so it is unit-tested directly and the engine (skyEngine.ts) only has to wire it to events and frames.
 * The numbers are the approved mock-up's (https://claude.ai/artifact/R4QTEsJbA9SmvfLfF6QRHq).
 *
 * Every function treats NaN and infinities as "no effect" so a bad measurement can never light a star or
 * throw a frame away.
 */

export type StarLayer = 0 | 1;

export type Star = {
  /** Position as a fraction of the canvas, in [0, 1). */
  x: number;
  y: number;
  /** Radius in CSS pixels. */
  r: number;
  /** Resting brightness, in (0, 1]. */
  a: number;
  /** Twinkle speed and phase. */
  sp: number;
  ph: number;
  /** 0 = far (small, faint, slow parallax), 1 = near (larger, brighter, faster parallax). */
  layer: StarLayer;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const finite = (...vs: number[]) => vs.every(Number.isFinite);

/** 0 at and below 0, 1 at and above 1, an ease in between. NaN is 0. */
export function smoothstep01(k: number): number {
  if (!Number.isFinite(k)) return 0;
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
}

/** How far and how strongly the cursor (or a tap) wakes stars, from a 0..1 strength. */
export function strengthParams(strength: number): { radius: number; power: number } {
  const s = Number.isFinite(strength) ? clamp(strength, 0, 1) : 0;
  return { radius: 80 + 100 * s, power: 0.5 + 0.5 * s };
}

/** Brightness boost for a star `dist` px from a light of the given radius and power. 0 outside the radius. */
export function spotBoost(dist: number, radius: number, power: number): number {
  if (!finite(dist, radius, power) || radius <= 0) return 0;
  const k = 1 - Math.max(0, dist) / radius;
  return k <= 0 ? 0 : smoothstep01(k) * power;
}

/** The same fall-off for a horizontal band of light: `dy` is the vertical distance from the band's centre line. */
export function bandBoost(dy: number, radius: number, power: number): number {
  return spotBoost(Math.abs(dy), radius, power);
}

/** The width, in px, of the bright rim of an expanding ripple ring. */
export const RIPPLE_WIDTH = 22;

/**
 * Boost for a star `dist` px from a ripple's centre, given the ring's current radius and fading alpha.
 * Only stars within RIPPLE_WIDTH of the ring are touched; the effect is 50%..100% of alpha, by strength.
 */
export function rippleBoost(dist: number, ringRadius: number, alpha: number, strength: number): number {
  if (!finite(dist, ringRadius, alpha)) return 0;
  const off = Math.abs(dist - ringRadius);
  if (off >= RIPPLE_WIDTH) return 0;
  const s = Number.isFinite(strength) ? clamp(strength, 0, 1) : 0;
  return (1 - off / RIPPLE_WIDTH) * Math.max(0, alpha) * (0.5 + 0.5 * s);
}

/** The mask the CSS star layers used: full brightness in the top 20%, thinning to nothing by 76% of the height. */
export function horizonFade(yNorm: number): number {
  if (!Number.isFinite(yNorm)) return 0;
  if (yNorm <= 0.2) return 1;
  if (yNorm >= 0.76) return 0;
  return (0.76 - yNorm) / 0.56;
}

const PARALLAX = [0.05, 0.14] as const;

/** A star's drawn y once the page has scrolled `scrollY`, wrapped into [0, height). The near layer moves faster. */
export function parallaxY(y: number, height: number, scrollY: number, layer: StarLayer): number {
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(y)) return 0;
  const shift = Number.isFinite(scrollY) ? scrollY * PARALLAX[layer] : 0;
  return (((y - shift) % height) + height) % height;
}

/** 0 at the top of the page, 1 at the bottom. Drives how far the horizon glow lifts. */
export function liftFromScroll(scrollY: number, maxScroll: number): number {
  if (!finite(scrollY, maxScroll) || maxScroll <= 0) return 0;
  return clamp(scrollY / maxScroll, 0, 1);
}

/** Seconds until the next falling star: 20..40 with a mouse, twice that on touch (half as often). */
export function fallDelay(rand01: number, touch: boolean): number {
  const r = Number.isFinite(rand01) ? clamp(rand01, 0, 1) : 0;
  return (20 + r * 20) * (touch ? 2 : 1);
}

/** A star's brightness multiplier at time `t` (seconds). Exactly 1 on the still frame. */
export function twinkle(t: number, speed: number, phase: number, still: boolean): number {
  return still ? 1 : 1 + 0.22 * Math.sin(t * speed + phase);
}

/** mulberry32: a tiny seeded generator, so the star field is the same every load (and testable). */
export function seededRandom(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The star field: `far` small faint stars and `near` larger brighter ones, scattered over the whole canvas. */
export function makeStars(seed: number, far = 90, near = 30): Star[] {
  const rand = seededRandom(seed);
  const out: Star[] = [];
  for (let i = 0; i < far; i++) {
    out.push({ x: rand(), y: rand(), r: 0.7 + rand() * 0.5, a: 0.4 + rand() * 0.6, sp: 0.6 + rand() * 1.4, ph: rand() * 6.28, layer: 0 });
  }
  for (let i = 0; i < near; i++) {
    out.push({ x: rand(), y: rand(), r: 1.2 + rand() * 0.7, a: 0.6 + rand() * 0.4, sp: 0.4 + rand() * 0.9, ph: rand() * 6.28, layer: 1 });
  }
  return out;
}
