/**
 * FROZEN after Phase 0. See docs/contracts.md.
 *
 * Every card in the bento grid consumes these types as props — never by
 * deep-importing `src/content/index.ts` directly. That indirection is what
 * lets tests inject fixtures (empty arrays, absurd string lengths, missing
 * images) without touching real data, and what lets a stream land without
 * ever needing to edit this file.
 *
 * Changing a field here is a request to the integrator, not a unilateral
 * edit by a stream — this is the single most contested file in the repo.
 */

/** A placeholder-first image reference. `src` is optional by design: a
 * missing asset is a deliberately designed render state, not a broken
 * `<img>`. See `src/content/assets.ts` for the swap point. */
export type ImageRef = {
  /** Root-relative path under public/. Unset = only the placeholder is drawn. */
  src?: string;
  alt: string;
  placeholder: {
    kind: "monogram" | "gradient" | "pattern";
    /** Seed for deterministic placeholder generation (e.g. initials, a hash). */
    seed: string;
    from: string;
    to: string;
  };
};

export type Profile = {
  handle: string; // "@McLector"
  displayName: string; // "Myre Lector"
  headline: [string, string]; // ["Hello!", "I'm Myre Lector"]
  bioLead: string; // bolded first phrase of the bio
  bioRest: string;
  avatar: ImageRef;
  badge: {
    title: string;
    subtitle: string;
    idLabel: string;
    caption: string;
  };
  location: {
    city: string;
    country: string;
    /** IANA time zone, e.g. "Asia/Manila". Validated in content.test.ts. */
    timeZone: string;
    utcLabel: string; // "GMT+8"
    mapTexture: ImageRef;
  };
  email: string;
  cv: {
    href?: string;
    label: string;
    /** false = button renders disabled/hidden per docs/contracts.md until a real PDF exists. */
    available: boolean;
  };
  /** What the owner is open to — rendered as chips under the bio. Empty = row omitted. */
  openTo: string[];
};

export type SkillGroup =
  | "language"
  | "mobile"
  | "web"
  | "data"
  | "hardware"
  | "tooling";

export type Skill = {
  id: string;
  label: string;
  group: SkillGroup;
  /** featured skills sort first within their group in the skills grid. */
  featured?: boolean;
  /** simple-icons slug for the brand logo (e.g. "typescript"). Omit for
   *  skills with no matching brand mark — the grid draws a lettered fallback. */
  icon?: string;
};

export type ProjectStatus = "live" | "in-progress" | "complete" | "planning";

/** What kind of thing a project is: the tag on its row and the type filter in the card. */
export type ProjectCategory = "mobile" | "web" | "iot" | "game" | "desktop";

/** One screenshot or demo clip in a project's detail gallery. */
export type ProjectMedia = {
  /** Root-relative path under `public/projects/<id>/`. For a clip, this is its poster frame. */
  src: string;
  alt: string;
  /** One line on what the screen shows, rendered under the gallery stage. */
  caption: string;
  /** How the stage frames it: a phone bezel, a browser window, or the image as it is. */
  frame: "phone" | "browser" | "none";
  /** Taller than it is wide (an unframed phone screen, say): the gallery switches to its tall stage. */
  portrait?: boolean;
  /** A short mp4 demo clip. It never plays on its own: the visitor presses play. */
  video?: string;
  /** WebVTT captions for the clip. */
  captions?: string;
};

export type ProjectLink = {
  label: string;
  href: string;
  kind: "live" | "repo" | "case-study";
};

export type Project = {
  /** URL-safe slug, used in the `#/project/:id` hash route. Stable forever. */
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  /** One paragraph per array entry, rendered in the detail overlay. */
  description: string[];
  role: string;
  status: ProjectStatus;
  category: ProjectCategory;
  year: string;
  stack: string[];
  /** The app icon. `src` set = drawn as an <img> over the placeholder gradient. */
  thumbnail: ImageRef;
  cover?: ImageRef;
  /**
   * Up to three short lines for the detail view: the best feature, how it works, the owner's part. When set, the
   * detail view leads with `summary` and these lines rather than the full `description`.
   */
  highlights?: string[];
  /** Screenshots and clips for the detail gallery, in order. None = a designed cover instead. */
  media?: ProjectMedia[];
  links: ProjectLink[];
  /** true = listed in the "Latest projects" card by default; false = behind "View all" and reachable by link. */
  featured: boolean;
};

export type SocialIconName =
  | "github"
  | "linkedin"
  | "email"
  | "x"
  | "upwork"
  | "instagram"
  | "tiktok";

export type Social = {
  id: string;
  label: string;
  href: string;
  icon: SocialIconName;
  /** Position in the honeycomb grid; must be unique. */
  hexIndex: number;
};

export type CertificationStatus = "earned" | "in-progress" | "planned";

export type Certification = {
  id: string;
  title: string;
  issuer: string;
  issued?: string;
  credentialUrl?: string;
  status: CertificationStatus;
};

export type SiteContent = {
  profile: Profile;
  skills: Skill[];
  projects: Project[];
  socials: Social[];
  certifications: Certification[];
};
