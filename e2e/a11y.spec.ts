import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Stream G — the cross-cutting accessibility net for the whole page, not
 * just the certifications card. Other streams' cards land against this.
 *
 * Gate: zero violations of impact `serious` or `critical`. `minor` and
 * `moderate` findings are reported by axe but not failed on, so a stream
 * still mid-flight (grey Phase-0 placeholders, incomplete landmarks) can
 * land without this spec turning into noise — while anything that actually
 * blocks a user still fails the build.
 */

const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

async function assertNoBlockingViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const violations = results.violations.filter(
    (v) => v.impact != null && BLOCKING_IMPACTS.has(v.impact),
  );
  // The serialized violations become the failure message, so a red run tells
  // you the rule, the impact and the offending nodes without a re-run.
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

test.describe("accessibility", () => {
  // These two run the DEFAULT theme, which is dark. (Before dark became the default they inherited
  // Playwright's light OS and silently tested the light theme, so dark had no axe coverage at all.)
  test("has no serious or critical axe violations at desktop (default dark theme)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.locator('[data-bento-area="certifications"]').waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await assertNoBlockingViolations(page);
  });

  test("has no serious or critical axe violations at mobile (default dark theme)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator('[data-bento-area="certifications"]').waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await assertNoBlockingViolations(page);
  });

  test("has no serious or critical axe violations in the light theme", async ({ page }) => {
    // Pin the stored choice so this never depends on the OS colour scheme.
    await page.addInitScript(() => localStorage.setItem("mclector-theme", "light"));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.locator('[data-bento-area="certifications"]').waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await assertNoBlockingViolations(page);
  });

  test("has no serious or critical axe violations in the light theme at mobile", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("mclector-theme", "light"));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator('[data-bento-area="certifications"]').waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await assertNoBlockingViolations(page);
  });
});

/**
 * The same gate with the project popup open, which the page-level scans above never see: the gallery (frames,
 * thumbnails, a clip player), the split view's details, and the "coming soon" cover a project without screenshots
 * shows instead.
 */
test.describe("accessibility of the project popup", () => {
  const cases = [
    { project: "eiyu-system", theme: "dark", width: 1440, height: 900 },
    { project: "eiyu-system", theme: "dark", width: 390, height: 844 },
    { project: "eiyu-system", theme: "light", width: 1440, height: 900 },
    { project: "eiyu-system", theme: "light", width: 390, height: 844 },
    { project: "stark-rent", theme: "dark", width: 1440, height: 900 },
  ] as const;

  for (const { project, theme, width, height } of cases) {
    test(`#/project/${project} in the ${theme} theme at ${width}px has no serious or critical axe violations`, async ({
      page,
    }) => {
      await page.addInitScript((value) => localStorage.setItem("mclector-theme", value), theme);
      await page.setViewportSize({ width, height });
      await page.goto(`/#/project/${project}`);
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("heading", { level: 2 })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await assertNoBlockingViolations(page);
    });
  }

  test("the clip slide (a video player with captions) has no serious or critical axe violations", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/project/eiyu-system");
    await page.getByRole("button", { name: /^Clip:/ }).click();
    await expect(page.getByTestId("project-gallery-stage").locator("video")).toBeVisible();
    await assertNoBlockingViolations(page);
  });
});
