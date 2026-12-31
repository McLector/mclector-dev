import { describe, expect, it } from "vitest";
import { content } from "./index";
import { gmailComposeUrl } from "@/lib/contactUrl";
import { getSkillIcon } from "@/features/skills/skillIcons";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidIanaTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

describe("content invariants", () => {
  it("has a non-empty profile identity", () => {
    expect(content.profile.displayName.trim().length).toBeGreaterThan(0);
    expect(content.profile.handle.startsWith("@")).toBe(true);
    expect(content.profile.headline).toHaveLength(2);
  });

  it("profile email is a valid address", () => {
    expect(content.profile.email).toMatch(EMAIL_RE);
  });

  it("profile location uses a valid IANA time zone", () => {
    expect(isValidIanaTimeZone(content.profile.location.timeZone)).toBe(true);
  });

  it("CV button never links out when unavailable", () => {
    if (!content.profile.cv.available) {
      expect(content.profile.cv.href).toBeUndefined();
    } else {
      expect(content.profile.cv.href).toBeTruthy();
    }
  });

  it("the CV is published: available, and its href is a root-relative PDF that exists in public/", () => {
    const { cv } = content.profile;
    expect(cv.available).toBe(true);
    expect(cv.href).toMatch(/^\/[\w.-]+\.pdf$/);
    // `src/` has no Node types, so ask Vite which files exist under public/. The PDF's bytes are
    // checked by e2e/centre-column.spec.ts against the built site.
    const publicPdfs = Object.keys(import.meta.glob("/public/*.pdf"));
    expect(publicPdfs).toContain(`/public${cv.href}`);
  });

  it("the badge subtitle matches the resume's full-stack positioning", () => {
    expect(content.profile.badge.subtitle).toBe("CS Student · Full-Stack Mobile Dev");
  });

  it("has at least one skill and every skill has a stable id", () => {
    expect(content.skills.length).toBeGreaterThan(0);
    const ids = content.skills.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every skill icon slug that is set resolves to a registered brand mark", () => {
    const unresolved = content.skills
      .filter((s) => s.icon !== undefined && getSkillIcon(s.icon) === null)
      .map((s) => `${s.id} → ${s.icon}`);
    expect(unresolved).toEqual([]);
  });

  it("ships the full 29-skill GitHub set", () => {
    expect(content.skills).toHaveLength(29);
  });

  it("project ids are unique and URL-safe slugs", () => {
    const ids = content.projects.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(SLUG_RE);
    }
  });

  it("lists Welcome to Lipa City as a featured Roblox project led by the owner", () => {
    const lipa = content.projects.find((p) => p.id === "welcome-to-lipa-city");
    expect(lipa).toBeDefined();
    expect(lipa?.title).toBe("Welcome to Lipa City");
    expect(lipa?.featured).toBe(true);
    expect(lipa?.category).toBe("game");
    expect(lipa?.status).toBe("complete");
    expect(lipa?.role).toMatch(/lead developer/i);
    expect(lipa?.stack).toEqual(expect.arrayContaining(["Luau", "Roblox Studio"]));
    // The game is unpublished, so the only honest link is the public source repo.
    expect(lipa?.links).toEqual([
      { label: "Repository", href: "https://github.com/McLector/Lipa-Highlights-Rblx", kind: "repo" },
    ]);
  });

  it("features exactly the owner's three picks, in order (2026-12-25: the ones with real screenshots)", () => {
    expect(content.projects.filter((p) => p.featured).map((p) => p.id)).toEqual([
      "eiyu-system",
      "taskbuddy",
      "welcome-to-lipa-city",
    ]);
  });

  it("keeps the other five projects in the data, reachable through View all and by link", () => {
    expect(content.projects.filter((p) => !p.featured).map((p) => p.id)).toEqual([
      "stark-rent",
      "esp32-study-monitor",
      "cleanops",
      "mal-voice-assistant",
      "vahlorun",
    ]);
  });

  it("calls the ESP32 monitor DeskPulse, keeps its stable id, and links the renamed repo", () => {
    const desk = content.projects.find((p) => p.id === "esp32-study-monitor");
    expect(desk?.title).toBe("DeskPulse");
    expect(desk?.subtitle).toMatch(/ESP32/);
    expect(desk?.links.map((l) => l.href)).toContain(
      "https://github.com/McLector/DeskPulse_esp32-study-monitor",
    );
    expect(desk?.links.map((l) => l.href)).not.toContain(
      "https://github.com/McLector/esp32-study-monitor",
    );
  });

  it("links the CleanOps live demo", () => {
    const cleanops = content.projects.find((p) => p.id === "cleanops");
    expect(cleanops?.links).toContainEqual({
      label: "Live demo",
      href: "https://clean-ops-alpha.vercel.app/",
      kind: "live",
    });
  });

  it("describes TaskBuddy's payments as its README does: escrow at hire, no wallet, Xendit test mode", () => {
    // TaskBuddy removed its user wallet (its migration 0056): a client pays per hire, and the escrowed payment is
    // released on completion, in Xendit's test mode.
    const taskbuddy = content.projects.find((p) => p.id === "taskbuddy");
    expect(taskbuddy).toBeDefined();
    const text = [taskbuddy!.summary, ...taskbuddy!.description, ...(taskbuddy!.highlights ?? [])].join(" ");
    expect(text).not.toMatch(/wallet|real money/i);
    expect(text).toMatch(/escrow/i);
    expect(text).toMatch(/Xendit test mode/);
    expect(taskbuddy!.stack).toContain("Xendit");
    expect(taskbuddy!.stack.join(" ")).not.toMatch(/wallet/i);
  });

  it("states Eiyu's streak recovery and offline support the way its README does", () => {
    const lines = (content.projects.find((p) => p.id === "eiyu-system")?.highlights ?? []).join(" ");
    expect(lines).toMatch(/Recovery Quest/);
    expect(lines).not.toMatch(/penalty quest/i);
    expect(lines).toMatch(/On Android, quests keep working offline/);
  });

  it("gives every project a known category", () => {
    for (const project of content.projects) {
      expect(["mobile", "web", "iot", "game", "desktop"], project.id).toContain(project.category);
    }
  });

  it("every featured project has three short highlights and at least two gallery items", () => {
    for (const project of content.projects.filter((p) => p.featured)) {
      expect(project.highlights, project.id).toHaveLength(3);
      for (const line of project.highlights ?? []) {
        expect(line.trim().length, project.id).toBeGreaterThan(0);
        expect(line.length, `${project.id}: "${line}"`).toBeLessThanOrEqual(160);
      }
      expect(project.media?.length ?? 0, project.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("no project has more than three highlights", () => {
    for (const project of content.projects) {
      expect(project.highlights?.length ?? 0, project.id).toBeLessThanOrEqual(3);
    }
  });

  it("every gallery item has alt text, a caption, and lives in its project's public folder", () => {
    for (const project of content.projects) {
      for (const item of project.media ?? []) {
        expect(item.alt.trim().length, item.src).toBeGreaterThan(0);
        expect(item.caption.trim().length, item.src).toBeGreaterThan(0);
        expect(item.src.startsWith(`/projects/${project.id}/`), item.src).toBe(true);
        if (item.video) expect(item.video, item.src).toMatch(new RegExp(`^/projects/${project.id}/.+\\.mp4$`));
        if (item.captions) expect(item.video, `${item.src} has captions but no clip`).toBeDefined();
        if (item.captions) expect(item.captions, item.src).toMatch(/\.vtt$/);
      }
    }
  });

  it("every icon, screenshot, clip and caption file the content names exists in public/", () => {
    // `src/` has no Node types, so ask Vite which files exist under public/projects.
    const shipped = new Set(
      Object.keys(import.meta.glob("/public/projects/**/*")).map((k) => k.replace(/^\/public/, "")),
    );
    const named = content.projects.flatMap((p) => [
      p.thumbnail.src,
      ...(p.media ?? []).flatMap((m) => [m.src, m.video, m.captions]),
    ]);
    const missing = named.filter((path): path is string => path !== undefined && !shipped.has(path));
    expect(missing).toEqual([]);
  });

  it("every project has a real icon file, so no row falls back to a bare gradient", () => {
    for (const project of content.projects) {
      expect(project.thumbnail.src, project.id).toMatch(
        new RegExp(`^/projects/${project.id}/icon\\.(svg|webp)$`),
      );
    }
  });

  it("every featured project has a thumbnail with alt text", () => {
    const featured = content.projects.filter((p) => p.featured);
    expect(featured.length).toBeGreaterThan(0);
    for (const project of featured) {
      expect(project.thumbnail.alt.trim().length).toBeGreaterThan(0);
    }
  });

  it("every project has at least one link", () => {
    for (const project of content.projects) {
      expect(project.links.length).toBeGreaterThan(0);
    }
  });

  it("social hexIndex values are unique", () => {
    const indices = content.socials.map((s) => s.hexIndex);
    expect(new Set(indices).size).toBe(indices.length);
  });

  it("every social has a real https href, with no '#' placeholder left", () => {
    for (const social of content.socials) {
      expect(social.href, social.id).toMatch(/^https:\/\//);
    }
  });

  it("links the owner's real X, Instagram, TikTok and Upwork profiles", () => {
    const hrefOf = (id: string) => content.socials.find((s) => s.id === id)?.href;
    expect(hrefOf("x")).toBe("https://x.com/mclectorr");
    expect(hrefOf("instagram")).toBe("https://www.instagram.com/maljamore/");
    expect(hrefOf("tiktok")).toBe("https://www.tiktok.com/@mclectorr");
    expect(hrefOf("upwork")).toBe("https://www.upwork.com/freelancers/~01894ee04fe2d6293e");
  });

  it("no social link carries a share-tracking query string", () => {
    for (const social of content.socials) {
      expect(social.href, social.id).not.toMatch(/mp_source|utm_|[?&]igsh/);
    }
  });

  it("ships all seven honeycomb links with contiguous hex indices", () => {
    const indices = content.socials.map((s) => s.hexIndex).sort((a, b) => a - b);
    expect(indices).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("links Upwork (not YouTube) in the sixth hexagon", () => {
    const upwork = content.socials.find((s) => s.id === "upwork");
    expect(upwork).toMatchObject({ label: "Upwork", icon: "upwork", hexIndex: 5 });
    expect(content.socials.some((s) => s.id === "youtube" || s.icon === ("youtube" as never))).toBe(
      false,
    );
  });

  it("the Email hexagon opens Gmail compose for the profile address, not a mailto: link", () => {
    const email = content.socials.find((s) => s.id === "email");
    expect(email?.href).toBe(gmailComposeUrl(content.profile.email));
    expect(email?.href).not.toMatch(/^mailto:/);
  });

  it("certifications ship empty in v1 but are well-typed", () => {
    expect(Array.isArray(content.certifications)).toBe(true);
    expect(content.certifications).toHaveLength(0);
  });

  it("certification ids, when present, are unique", () => {
    const ids = content.certifications.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
