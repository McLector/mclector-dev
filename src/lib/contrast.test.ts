import { describe, expect, it } from "vitest";
import { contrastRatio, TOKEN_CONTRAST_PAIRS } from "./contrast";

describe("contrastRatio", () => {
  it("returns 21 for pure black on pure white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it("returns 1 for identical colors", () => {
    expect(contrastRatio("#4f7cff", "#4f7cff")).toBeCloseTo(1, 5);
  });

  it("is symmetric regardless of argument order", () => {
    const a = contrastRatio("#0a0a0f", "#f5f5f7");
    const b = contrastRatio("#f5f5f7", "#0a0a0f");
    expect(a).toBeCloseTo(b, 5);
  });

  it("accepts 3-digit hex shorthand", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 0);
  });
});

describe("design-token contrast budget", () => {
  it("every foreground/background token pair meets its WCAG threshold", () => {
    const failures: string[] = [];
    for (const pair of TOKEN_CONTRAST_PAIRS) {
      const ratio = contrastRatio(pair.foreground, pair.background);
      if (ratio < pair.minimumRatio) {
        failures.push(
          `${pair.name}: ratio ${ratio.toFixed(2)} < required ${pair.minimumRatio}`,
        );
      }
    }
    expect(failures).toEqual([]);
  });
});

describe("design-token contrast budget — coverage", () => {
  const names = TOKEN_CONTRAST_PAIRS.map((p) => p.name);

  it("covers the arc-tinted eyebrow and group heading in BOTH themes", () => {
    for (const theme of ["dark", "light"]) {
      expect(names.some((n) => n.startsWith(`${theme}: eyebrow`))).toBe(true);
    }
  });

  it("covers the light-theme hologram bay: its caption, and the fallback badge's title and subtitle", () => {
    for (const part of ["stage caption", "hologram badge title", "hologram badge subtitle"]) {
      expect(names.some((n) => n.startsWith(`light: ${part} on the hologram bay`)), part).toBe(true);
    }
  });

  it("covers the project gallery's fixed colours, the same in both themes: the browser frame's address and the cover note", () => {
    expect(names).toContain("both themes: gallery browser-frame address on its bar");
    expect(names).toContain("both themes: gallery cover note on its pill, over the lightest project gradient");
  });

  it("covers a light-theme chip pair, not just dark", () => {
    expect(names.some((n) => n.startsWith("light: chip"))).toBe(true);
  });

  it("covers the accent 'Open to' band — its chip text AND its label — in BOTH themes", () => {
    for (const theme of ["dark", "light"]) {
      expect(names.some((n) => n.startsWith(`${theme}: Open to chip`)), `${theme} chip`).toBe(true);
      expect(names.some((n) => n.startsWith(`${theme}: Open to label`)), `${theme} label`).toBe(
        true,
      );
    }
  });

  it("never lowers the threshold below AA for normal text", () => {
    for (const pair of TOKEN_CONTRAST_PAIRS) {
      expect(pair.minimumRatio).toBeGreaterThanOrEqual(4.5);
    }
  });
});
