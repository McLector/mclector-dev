import { getInputMode, modeForPointer } from "@/lib/inputMode";
import { getMotion, subscribeMotion } from "@/lib/motion";
import { drawSky, PULSE_LIFE, RIPPLE_LIFE, RIPPLE_SPEED, type Fall, type Pulse, type Ripple, type Scene } from "./skyDraw";
import { fallDelay, liftFromScroll, makeStars } from "./skyMath";

export type SkyOptions = {
  win?: Window;
  raf?: (cb: FrameRequestCallback) => number;
  caf?: (id: number) => void;
  now?: () => number;
  random?: () => number;
};

export type SkyEngine = { destroy(): void };

/** The sky reacts at the mock-up's default (0.55). It is fixed: there is no setting. */
const STRENGTH = 0.55;

/**
 * What a click or tap must NOT answer to: anything the visitor can operate, and every bento card (so the sky
 * only reacts to empty space, the margins and the window's own panel). Exported so a component that layers UI over
 * the sky (the project popup's backdrop) can prove it is covered.
 */
export const IGNORED_TARGET ='a, button, input, select, textarea, summary, label, [role="button"], [role="dialog"], [data-bento-area], [data-sky-ignore]';

/**
 * Paints and animates the backdrop's stars on a full-viewport canvas.
 *
 * Animations OFF (the default): one still frame, redrawn only when the viewport or theme changes. No frame loop
 * and no pointer, scroll or visibility listener exists (only `resize`, to keep that frame the right size).
 * Animations ON: one requestAnimationFrame loop, paused while the tab is hidden, plus listeners that live only
 * as long as the setting stays on. Input is told apart by `pointerType` (src/lib/inputMode.ts), never by a
 * media query, and the OS reduced-motion setting is never read (docs/contracts.md).
 */
export function createSkyEngine(canvas: HTMLCanvasElement, opts: SkyOptions = {}): SkyEngine {
  const win = opts.win ?? window;
  const doc = win.document;
  const root = doc.documentElement;
  const raf = opts.raf ?? ((cb: FrameRequestCallback) => win.requestAnimationFrame(cb));
  const caf = opts.caf ?? ((id: number) => win.cancelAnimationFrame(id));
  const now = opts.now ?? (() => win.performance.now());
  const random = opts.random ?? Math.random;

  const ctx = canvas.getContext("2d");
  if (!ctx) return { destroy() {} };

  const stars = makeStars(7);
  let width = 0;
  let height = 0;
  let rafId = 0;
  let last = 0;
  let attached = false;
  let destroyed = false;

  const ptr = { tx: 0, ty: 0, x: 0, y: 0, on: false, k: 0 };
  let pulses: Pulse[] = [];
  let ripples: Ripple[] = [];
  let falls: Fall[] = [];
  let nextFall = 0;
  let scrollY = 0;

  const theme = (): Scene["theme"] => (root.dataset.theme === "light" ? "light" : "dark");

  function resize() {
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    width = win.innerWidth;
    height = win.innerHeight;
    if (!(width > 0 && height > 0)) return;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function paint(t: number, still: boolean) {
    drawSky(ctx!, {
      width,
      height,
      t,
      still,
      theme: theme(),
      strength: STRENGTH,
      stars,
      pointer: ptr.k > 0.02 ? { x: ptr.x, y: ptr.y, k: ptr.k } : null,
      pulses,
      ripples,
      falls,
      scrollY,
      parallax: getInputMode(root) === "touch",
    });
  }

  const paintStill = () => paint(0, true);
  const loopActive = () => !destroyed && getMotion(root) === "on" && !doc.hidden;

  function spawnFall() {
    const ang = ((22 + random() * 14) * Math.PI) / 180;
    const speed = 380 + random() * 160;
    falls.push({ x: width * (0.1 + random() * 0.55), y: height * (0.04 + random() * 0.26), vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, age: 0, life: 1 + random() * 0.4 });
  }

  function update(dt: number, t: number) {
    if (ptr.on) ptr.k += (1 - ptr.k) * (1 - Math.exp(-dt * 5));
    else ptr.k *= Math.exp(-dt * 2.2);
    const follow = 1 - Math.exp(-dt * 3.2);
    ptr.x += (ptr.tx - ptr.x) * follow;
    ptr.y += (ptr.ty - ptr.y) * follow;

    if (!nextFall) nextFall = t + fallDelay(random(), getInputMode(root) === "touch");
    else if (t >= nextFall) {
      spawnFall();
      nextFall = t + fallDelay(random(), getInputMode(root) === "touch");
    }

    for (const r of ripples) {
      r.age += dt;
      r.r = r.age * RIPPLE_SPEED;
      r.a = Math.pow(Math.max(0, 1 - r.age / RIPPLE_LIFE), 1.3);
    }
    ripples = ripples.filter((r) => r.age < RIPPLE_LIFE);
    for (const p of pulses) p.age += dt;
    pulses = pulses.filter((p) => p.age < PULSE_LIFE);
    for (const f of falls) f.age += dt;
    falls = falls.filter((f) => f.age < f.life);
  }

  function tick(ms: number) {
    rafId = 0;
    if (!loopActive()) return;
    const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000));
    last = ms;
    update(dt, ms / 1000);
    paint(ms / 1000, false);
    rafId = raf(tick);
  }

  function startLoop() {
    if (rafId) return;
    last = now();
    rafId = raf(tick);
  }
  function stopLoop() {
    if (rafId) caf(rafId);
    rafId = 0;
  }

  /* ---- listeners that exist only while Animations is on ---- */

  function onMove(e: Event) {
    const p = e as PointerEvent;
    if (modeForPointer(p.pointerType, getInputMode(root)) !== "mouse") return;
    if (!ptr.on && ptr.k < 0.03) {
      ptr.x = p.clientX;
      ptr.y = p.clientY;
    }
    ptr.tx = p.clientX;
    ptr.ty = p.clientY;
    ptr.on = true;
  }
  function onLeave() {
    ptr.on = false;
  }
  function onDown(e: Event) {
    const p = e as PointerEvent;
    if (p.button > 0) return;
    const target = p.target;
    if (target instanceof Element && target.closest(IGNORED_TARGET)) return;
    ripples.push({ x: p.clientX, y: p.clientY, age: 0, r: 0, a: 1 });
    pulses.push({ x: p.clientX, y: p.clientY, age: 0 });
  }
  function onScroll() {
    scrollY = win.scrollY;
    const lift = liftFromScroll(scrollY, root.scrollHeight - win.innerHeight);
    root.style.setProperty("--sky-lift", lift.toFixed(3));
  }
  function onVisibility() {
    if (doc.hidden) stopLoop();
    else if (loopActive()) startLoop();
  }

  function attach() {
    if (attached) return;
    attached = true;
    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerdown", onDown);
    win.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    doc.addEventListener("visibilitychange", onVisibility);
  }
  function detach() {
    if (!attached) return;
    attached = false;
    win.removeEventListener("pointermove", onMove);
    win.removeEventListener("pointerdown", onDown);
    win.removeEventListener("scroll", onScroll);
    root.removeEventListener("pointerleave", onLeave);
    doc.removeEventListener("visibilitychange", onVisibility);
  }

  function sync() {
    if (destroyed) return;
    if (getMotion(root) === "on") {
      attach();
      if (doc.hidden) stopLoop();
      else startLoop();
      return;
    }
    detach();
    stopLoop();
    pulses = [];
    ripples = [];
    falls = [];
    nextFall = 0;
    ptr.on = false;
    ptr.k = 0;
    scrollY = 0;
    root.style.removeProperty("--sky-lift");
    paintStill();
  }

  function onResize() {
    resize();
    if (!rafId) paintStill();
  }

  win.addEventListener("resize", onResize);
  // The still frame's colours follow the theme, so repaint it when the theme attribute changes.
  const themeWatch = new MutationObserver(() => {
    if (!rafId) paintStill();
  });
  themeWatch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  const unsubscribe = subscribeMotion(sync);

  resize();
  sync();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unsubscribe();
      themeWatch.disconnect();
      detach();
      stopLoop();
      win.removeEventListener("resize", onResize);
      root.style.removeProperty("--sky-lift");
    },
  };
}
