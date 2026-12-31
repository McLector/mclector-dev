import { test, expect, type Page } from "@playwright/test";
import { animationsOnState } from "./support/motion";

/**
 * The Animations toggle. Off by default for everyone (the OS reduced-motion setting is never read); switching it on
 * runs AMBIENT motion only. Hover and focus transitions are locked on in both states (see hover.spec.ts).
 *
 * The suite itself runs with the toggle stored OFF (playwright.config.ts). A block that tests the first-visit default
 * opts out with NO_STORAGE; a block that needs the real, animated site opts in with animationsOnState.
 */
const NO_STORAGE = { cookies: [], origins: [] };
const TOGGLE = '[data-testid="motion-toggle"]';
const THEME = '[data-testid="theme-toggle"]';

const desktopOnly = () => test.info().project.name !== "chromium";

const longest = (durations: string) => Math.max(...durations.split(",").map((d) => parseFloat(d)));
const galaxyGlow = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.querySelector(".galaxy")!, "::before").animationDuration);

/** The star canvas as an image string: equal strings mean not one pixel changed. */
const skyPixels = (page: Page) => page.evaluate(() => (document.querySelector(".sky-canvas") as HTMLCanvasElement).toDataURL());

/** How many canvas pixels are painted (alpha > 0) in a square of half-size `r` CSS px around (x, y). */
const paintedAround = (page: Page, x: number, y: number, r: number) =>
  page.evaluate(
    ({ x, y, r }) => {
      const c = document.querySelector(".sky-canvas") as HTMLCanvasElement;
      const s = c.width / window.innerWidth;
      const px = (v: number) => Math.round(v * s);
      const data = c.getContext("2d")!.getImageData(px(Math.max(0, x - r)), px(Math.max(0, y - r)), px(2 * r), px(2 * r)).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n += 1;
      return n;
    },
    { x, y, r },
  );

/**
 * A pointerdown on `selector` (the page body when omitted) at (x, y). Dispatched, not clicked, so a card's own
 * click behaviour (opening an overlay) never runs: this tests the sky's reaction alone.
 */
const pointerDownAt = (page: Page, pointerType: "mouse" | "touch", x: number, y: number, selector = "body") =>
  page.locator(selector).first().evaluate(
    (el, a) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: a.x, clientY: a.y, pointerType: a.pointerType, button: 0 })),
    { x, y, pointerType },
  );

test.describe("the Animations toggle", () => {
  test.use({ storageState: NO_STORAGE });

  test("is visible, named 'Animations', NOT pressed by default, and does not depend on the OS setting", async ({ page }) => {
    await page.goto("/");
    const toggle = page.locator(TOGGLE);
    await expect(toggle).toBeVisible();
    await expect(page.getByRole("button", { name: "Animations" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  });

  test("sits directly next to the day/night toggle, on one axis, not overlapping it", async ({ page }) => {
    await page.goto("/");
    const theme = (await page.locator(THEME).boundingBox())!;
    const motion = (await page.locator(TOGGLE).boundingBox())!;
    // (`desktopOnly()` reads inverted: it is true when this is NOT the desktop project, which is what test.skip wants.)
    const onPhone = desktopOnly();
    if (onPhone) {
      // A phone: the pair is a ROW pinned bottom-right (`.toggle-dock`, styles/index.css), so it never covers the
      // intro card. Animations sits to the right of day/night on one horizontal line.
      expect(motion.x).toBeGreaterThanOrEqual(theme.x + theme.width); // beside, never overlapping
      expect(motion.x - (theme.x + theme.width)).toBeLessThan(16); // a gap, not a separate island
      expect(Math.abs(motion.y + motion.height / 2 - (theme.y + theme.height / 2))).toBeLessThan(1); // one axis
    } else {
      // Desktop: a COLUMN top-right, Animations directly below day/night on one vertical line (approved design).
      expect(motion.y).toBeGreaterThanOrEqual(theme.y + theme.height); // below, never overlapping
      expect(motion.y - (theme.y + theme.height)).toBeLessThan(16); // a gap, not a separate island
      expect(Math.abs(motion.x + motion.width / 2 - (theme.x + theme.width / 2))).toBeLessThan(1); // one axis
    }
  });

  test("switching it on sticks across a reload", async ({ page }) => {
    await page.goto("/");
    await page.locator(TOGGLE).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "on");
    expect(await page.evaluate(() => localStorage.getItem("mclector-motion"))).toBe("on");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "on");
    await expect(page.locator(TOGGLE)).toHaveAttribute("aria-pressed", "true");
    expect(longest(await galaxyGlow(page))).toBeGreaterThan(1);
  });

  test("is keyboard operable", async ({ page }) => {
    await page.goto("/");
    await page.locator(TOGGLE).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(TOGGLE)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(page.locator(TOGGLE)).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("the Animations toggle, switched on", () => {
  test.use({ storageState: async ({ baseURL }, provide) => provide(animationsOnState(baseURL!)) });

  test("off freezes the sky; on brings it back, live with no reload", async ({ page }) => {
    await page.goto("/");

    // ON: the glow breathes (30s keyframes) and the star canvas twinkles, so its pixels change between frames.
    const expectOn = async () => {
      await expect.poll(() => galaxyGlow(page)).toBe("30s");
      const before = await skyPixels(page);
      await page.waitForTimeout(700);
      expect(await skyPixels(page) === before, "the star canvas should twinkle while animations are on").toBe(false);
    };
    await expectOn();

    // OFF: nothing moves, and a click on the sky does nothing.
    await page.locator(TOGGLE).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    await expect(page.locator(TOGGLE)).toHaveAttribute("aria-pressed", "false");
    expect(longest(await galaxyGlow(page))).toBeLessThan(0.01);
    await page.waitForTimeout(300); // let the last in-flight frame land
    const still = await skyPixels(page);
    await pointerDownAt(page, "mouse", 300, 300);
    await page.waitForTimeout(700);
    expect(await skyPixels(page) === still, "the sky kept moving, or reacted to a click, with animations off").toBe(true);

    // ON again
    await page.locator(TOGGLE).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "on");
    await expectOn();
  });

  for (const pointerType of ["mouse", "touch"] as const) {
    test(`a ${pointerType === "mouse" ? "click" : "tap"} on empty sky sends a ring across it; on a card it does nothing`, async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-motion", "on");
      const R = 200;
      const card = page.locator("[data-bento-area]").first();

      // On a card: ignored. Nothing new is painted around the point.
      const beforeCard = await paintedAround(page, 300, 300, R);
      await card.evaluate(
        (el, a) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: a.x, clientY: a.y, pointerType: a.t, button: 0 })),
        { x: 300, y: 300, t: pointerType },
      );
      await page.waitForTimeout(350);
      expect(Math.abs((await paintedAround(page, 300, 300, R)) - beforeCard), "a card must not trigger the sky").toBeLessThan(80);
      await page.waitForTimeout(1500); // let any stray ring die

      // On empty sky: a ring about 70px wide after 350ms puts hundreds of new pixels on the canvas.
      const beforeSky = await paintedAround(page, 300, 300, R);
      await pointerDownAt(page, pointerType, 300, 300);
      await page.waitForTimeout(350);
      expect((await paintedAround(page, 300, 300, R)) - beforeSky, "the ring").toBeGreaterThan(200);
    });

    test(`a ${pointerType === "mouse" ? "click" : "tap"} on the project popup's backdrop leaves the sky alone`, async ({ page }) => {
      await page.goto("/#/project/eiyu-system");
      await expect(page.locator("html")).toHaveAttribute("data-motion", "on");
      const backdrop = page.getByTestId("project-overlay-backdrop");
      await expect(backdrop).toBeVisible();
      await page.waitForTimeout(600); // let the popup's entrance settle
      const R = 200;

      // On the backdrop (the press that closes the popup): ignored, so no ring behind the closing popup.
      const beforeBackdrop = await paintedAround(page, 300, 300, R);
      await pointerDownAt(page, pointerType, 300, 300, '[data-testid="project-overlay-backdrop"]');
      await page.waitForTimeout(350);
      expect(Math.abs((await paintedAround(page, 300, 300, R)) - beforeBackdrop), "the backdrop must not trigger the sky").toBeLessThan(80);
      await page.waitForTimeout(1500); // let any stray ring die

      // Control: the same press on the page itself still rings, so the measurement can see a ring with the popup open.
      const beforeSky = await paintedAround(page, 300, 300, R);
      await pointerDownAt(page, pointerType, 300, 300);
      await page.waitForTimeout(350);
      expect((await paintedAround(page, 300, 300, R)) - beforeSky, "the ring").toBeGreaterThan(200);
    });
  }

  test("the sky does not widen the page on a phone, with animations on", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await pointerDownAt(page, "touch", 100, 100);
    await page.waitForTimeout(300);
    const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
  });

  test("the horizon hairline stays 4% above the bottom edge", async ({ page }) => {
    test.skip(desktopOnly(), "desktop project only");
    for (const height of [600, 1200]) {
      await page.setViewportSize({ width: 1440, height });
      await page.goto("/");
      const box = await page.locator(".horizon-line").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { y: r.y, height: r.height };
      });
      const bottom = box.y + box.height;
      expect(Math.abs(bottom - 0.96 * height), `hairline bottom at viewport height ${height}`).toBeLessThanOrEqual(2);
      expect(bottom).toBeLessThanOrEqual(height);
      expect(box.y).toBeGreaterThanOrEqual(0);
    }
  });

  test("the fixed layers do not create a horizontal scrollbar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
  });

  test("remembers switching it off across a reload", async ({ page }) => {
    await page.goto("/");
    await page.locator(TOGGLE).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    expect(await page.evaluate(() => localStorage.getItem("mclector-motion"))).toBe("off");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    await expect(page.locator(TOGGLE)).toHaveAttribute("aria-pressed", "false");
    expect(longest(await galaxyGlow(page))).toBeLessThan(0.01);
  });

  test("switching off never zeroes a hover transition", async ({ page }) => {
    test.skip(desktopOnly(), "hover is desktop-only");
    await page.goto("/");
    await page.locator(TOGGLE).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    const link = page.locator('[data-bento-area="social"] a.hexgrid__link').first();
    const duration = await link.evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration.split(",").every((d) => parseFloat(d) > 0)).toBe(true);
  });
});
