import { test, expect, type Locator, type Page } from "@playwright/test";

/**
 * On a phone the popup's screenshots change with a sideways swipe, while an up-or-down drag on the same picture
 * still scrolls the sheet. Real touch input (CDP touchStart / touchMove / touchEnd, as in touch-scroll.spec.ts), not
 * synthetic pointer events: those would pass even if the stage's `touch-action` swallowed the gesture or blocked the
 * sheet's scrolling, which is exactly what this spec exists to catch.
 */
test.skip(
  () => test.info().project.name !== "mobile-chrome",
  "real touch swipes need the touch-emulating project",
);

/** Drag one finger from `from` by (dx, dy), in small steps, like a real swipe. */
async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number, steps: number) => [{ x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0, 1) });
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i, steps) });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function middleOf(target: Locator) {
  const box = (await target.boundingBox())!;
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

test.describe("swiping the project gallery", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#/project/eiyu-system");
    await expect(page.getByTestId("project-gallery-count")).toHaveText("1 / 6");
  });

  test("a sideways swipe steps the screenshots, both ways", async ({ page }) => {
    const stage = page.getByTestId("project-gallery-stage");
    const count = page.getByTestId("project-gallery-count");

    await drag(page, await middleOf(stage), -160, 0);
    await expect(count).toHaveText("2 / 6");
    await expect(page.getByTestId("project-gallery-caption")).toHaveText(/chain of stages/);

    await drag(page, await middleOf(stage), 160, 0);
    await expect(count).toHaveText("1 / 6");
  });

  test("an upward drag on the picture scrolls the sheet instead of changing the screenshot", async ({ page }) => {
    const dialog = page.getByTestId("project-overlay");
    const stage = page.getByTestId("project-gallery-stage");
    expect(await dialog.evaluate((el) => el.scrollTop)).toBe(0);

    await drag(page, await middleOf(stage), 0, -220);

    await expect.poll(() => dialog.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
    await expect(page.getByTestId("project-gallery-count")).toHaveText("1 / 6");
  });
});
