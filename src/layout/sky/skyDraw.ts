import { horizonFade, parallaxY, rippleBoost, spotBoost, strengthParams, twinkle, type Star } from "./skyMath";

/** A tap or click's short-lived spotlight. */
export type Pulse = { x: number; y: number; age: number };
/** An expanding ring. `r` is its current radius, `a` its fading alpha. */
export type Ripple = { x: number; y: number; age: number; r: number; a: number };
/** A falling star: starts at (x, y), moves at (vx, vy) px/s for `life` seconds. */
export type Fall = { x: number; y: number; vx: number; vy: number; age: number; life: number };

export type Scene = {
  width: number;
  height: number;
  /** Seconds, for the twinkle. */
  t: number;
  /** The still frame (Animations off): resting stars only, nothing else. */
  still: boolean;
  theme: "dark" | "light";
  /** 0..1, how strongly the sky reacts (fixed at 0.55 by the engine). */
  strength: number;
  stars: Star[];
  /** The cursor, with `k` the eased 0..1 activity (it fades out after the cursor leaves). */
  pointer: { x: number; y: number; k: number } | null;
  pulses: Pulse[];
  ripples: Ripple[];
  falls: Fall[];
  scrollY: number;
  /** Scroll parallax on (touch). */
  parallax: boolean;
};

export const PULSE_LIFE = 1.3;
export const RIPPLE_LIFE = 1.5;
/** Ring growth, px per second. */
export const RIPPLE_SPEED = 200;

type Rgb = readonly [number, number, number];
const COLORS: Record<Scene["theme"], { star: Rgb; arc: Rgb; far: number; near: number; add: boolean }> = {
  // The arc colour is the site's own (--arc in index.css), as plain RGB for canvas. The star colours live only here;
  // they were taken from the CSS star tokens this canvas replaced (dark oklch(0.98 0.01 250), light oklch(0.55 0.08 250)).
  dark: { star: [236, 244, 255], arc: [94, 200, 255], far: 0.35, near: 0.55, add: true },
  light: { star: [78, 112, 160], arc: [26, 134, 245], far: 0.55, near: 0.6, add: false },
};

const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const TAU = Math.PI * 2;

/** Paint one frame of the sky. Pure with respect to its arguments: all state lives in `scene`. */
export function drawSky(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { width: W, height: H, t, still, strength: s } = scene;
  if (!(W > 0 && H > 0)) return;
  ctx.clearRect(0, 0, W, H);

  const C = COLORS[scene.theme];
  const { radius, power } = strengthParams(s);

  // Lights that wake the stars around them.
  const lights: { x: number; y: number; p: number }[] = [];
  const cursor = !still && scene.pointer && scene.pointer.k > 0.02 ? scene.pointer : null;
  if (cursor) lights.push({ x: cursor.x, y: cursor.y, p: power * cursor.k });
  if (!still) for (const p of scene.pulses) lights.push({ x: p.x, y: p.y, p: power * Math.max(0, 1 - p.age / PULSE_LIFE) });

  // The cursor's trailing glow.
  if (cursor) {
    ctx.globalCompositeOperation = C.add ? "lighter" : "source-over";
    const gr = 230 + 150 * s;
    const a = (C.add ? 0.1 + 0.16 * s : 0.07 + 0.1 * s) * cursor.k;
    const g = ctx.createRadialGradient(cursor.x, cursor.y, 0, cursor.x, cursor.y, gr);
    g.addColorStop(0, rgba(C.arc, a));
    g.addColorStop(1, rgba(C.arc, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }

  const ripples = still ? [] : scene.ripples;
  for (const st of scene.stars) {
    let y = st.y * H;
    if (!still && scene.parallax) y = parallaxY(y, H, scene.scrollY, st.layer);
    const x = st.x * W;
    const fade = horizonFade(y / H);
    const base = st.a * (st.layer ? C.near : C.far) * twinkle(t, st.sp, st.ph, still) * fade;

    let b = 0;
    for (const l of lights) b = Math.max(b, spotBoost(Math.hypot(x - l.x, y - l.y), radius, l.p));
    for (const rp of ripples) b = Math.max(b, rippleBoost(Math.hypot(x - rp.x, y - rp.y), rp.r, rp.a, s));

    const alpha = Math.min(1, base + b * (0.4 + 0.6 * Math.max(fade, 0.35)));
    if (alpha < 0.01) continue;
    if (b > 0.12) {
      const hr = 7 + 11 * b;
      const g = ctx.createRadialGradient(x, y, 0, x, y, hr);
      g.addColorStop(0, rgba(C.arc, 0.4 * b));
      g.addColorStop(1, rgba(C.arc, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - hr, y - hr, hr * 2, hr * 2);
    }
    ctx.fillStyle = rgba(C.star, alpha);
    ctx.beginPath();
    ctx.arc(x, y, st.r * (1 + 0.9 * b), 0, TAU);
    ctx.fill();
  }

  if (still) return;

  for (const rp of ripples) {
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(C.arc, 0.34 * rp.a * (0.5 + 0.5 * s));
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, TAU);
    ctx.stroke();
    if (rp.r > 26) {
      ctx.strokeStyle = rgba(C.arc, 0.16 * rp.a * (0.5 + 0.5 * s));
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r - 26, 0, TAU);
      ctx.stroke();
    }
  }

  for (const f of scene.falls) {
    const speed = Math.hypot(f.vx, f.vy);
    if (!(speed > 0 && f.life > 0)) continue;
    const hx = f.x + f.vx * f.age;
    const hy = f.y + f.vy * f.age;
    const tailX = hx - (f.vx / speed) * 110;
    const tailY = hy - (f.vy / speed) * 110;
    const al = Math.sin((Math.PI * f.age) / f.life) * (C.add ? 0.75 : 0.55);
    const g = ctx.createLinearGradient(tailX, tailY, hx, hy);
    g.addColorStop(0, rgba(C.star, 0));
    g.addColorStop(1, rgba(C.star, al));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = rgba(C.star, al);
    ctx.beginPath();
    ctx.arc(hx, hy, 1.4, 0, TAU);
    ctx.fill();
  }
}
