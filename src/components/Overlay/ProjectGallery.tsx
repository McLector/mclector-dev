import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Project, ProjectMedia } from "@/content/types";
import { ProjectIcon } from "@/features/projects/ProjectIcon";
import { StackLogos } from "@/features/projects/StackLogos";
import { browserAddress } from "@/features/projects/projectMeta";
import { thumbnailStyle } from "@/features/projects/thumbnail";
import "./gallery.css";

/**
 * The left half of the project popup: the project's screenshots and clips, one at a time, each in a frame that
 * matches where it came from, with a caption and a thumbnail strip. A project with nothing to show yet gets a
 * designed cover instead of an empty box.
 *
 * Nothing advances on its own. Clips use the browser's own player and start only when the visitor presses play.
 * The popup mounts one gallery per project (keyed by id), so switching project starts again at the first item.
 */
/** How far a finger must travel sideways, in CSS px, before a drag counts as a swipe. */
const SWIPE_MIN_PX = 40;

export function ProjectGallery({ project }: { project: Project }) {
  const media = project.media ?? [];
  const [index, setIndex] = useState(0);
  /** Where the current one-finger (or pen) drag started; null when no swipe is in progress. */
  const swipeStart = useRef<{ id: number; x: number; y: number } | null>(null);

  if (media.length === 0) return <Cover project={project} />;

  const count = media.length;
  const current = media[Math.min(index, count - 1)];
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);

  // ←/→ step through the screenshots while focus is in here. preventDefault tells the popup's own arrow handler
  // (which switches project) that the key is taken. Modified arrows (Alt+← is Back) and keys aimed at a video
  // (its player seeks with them) are left alone.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if ((event.target as Element).closest("video, audio")) return;
    event.preventDefault();
    go(event.key === "ArrowLeft" ? -1 : 1);
  };

  // A sideways swipe on the picture steps it, as in any phone gallery: touch and pen only (a mouse has the arrow
  // buttons), one finger only (a second finger makes it a pinch), never on a clip (its player owns the gesture) and
  // never while pinch-zoomed in (the drag is panning the zoomed picture). The stage's `touch-action: pan-y
  // pinch-zoom` leaves vertical scrolling and zoom to the browser, which cancels the pointer when it takes over.
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (count < 2 || event.pointerType === "mouse") return;
    if (!event.isPrimary) {
      swipeStart.current = null;
      return;
    }
    if ((event.target as Element).closest("video, audio, button")) return;
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.pointerId !== start.id) return;
    if ((window.visualViewport?.scale ?? 1) > 1) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? 1 : -1);
  };
  const cancelSwipe = () => {
    swipeStart.current = null;
  };

  return (
    <section
      data-testid="project-gallery"
      aria-label={`${project.title} screenshots`}
      onKeyDown={onKeyDown}
      className="pg"
    >
      {/* Tall enough for a phone frame only when there is one; otherwise wide, so landscape shots fill it. */}
      <div
        data-testid="project-gallery-stage"
        data-shape={media.some((item) => item.frame === "phone" || item.portrait) ? "tall" : "wide"}
        className="pg-stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelSwipe}
      >
        <div className="pg-media">
          <Framed item={current} address={browserAddress(project)} />
        </div>

        {count > 1 && (
          <>
            <button type="button" aria-label="Previous screenshot" onClick={() => go(-1)} className="pg-nav pg-nav--prev">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button type="button" aria-label="Next screenshot" onClick={() => go(1)} className="pg-nav pg-nav--next">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
            <span data-testid="project-gallery-count" className="pg-count">
              {Math.min(index, count - 1) + 1} / {count}
            </span>
          </>
        )}
      </div>

      <p data-testid="project-gallery-caption" aria-live="polite" className="pg-caption">
        {current.caption}
      </p>

      {count > 1 && (
        <ul aria-label="All screenshots" className="pg-thumbs">
          {media.map((item, i) => (
            <li key={item.src}>
              <button
                type="button"
                aria-label={`${item.video ? "Clip" : `Screenshot ${i + 1}`}: ${item.caption}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
                className="pg-thumb"
              >
                <img src={item.src} alt="" loading="lazy" decoding="async" draggable={false} />
                {item.video && (
                  <span className="pg-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Media({ item }: { item: ProjectMedia }) {
  if (item.video) {
    return (
      <video
        key={item.video}
        src={item.video}
        poster={item.src}
        controls
        preload="none"
        muted
        playsInline
        aria-label={item.alt}
        className="pg-img"
      >
        {item.captions && <track kind="captions" src={item.captions} srcLang="en" label="English" default />}
      </video>
    );
  }
  return <img key={item.src} src={item.src} alt={item.alt} decoding="async" draggable={false} className="pg-img" />;
}

function Framed({ item, address }: { item: ProjectMedia; address: string | undefined }) {
  if (item.frame === "phone") {
    return (
      <div data-frame="phone" className="pg-phone">
        <Media item={item} />
      </div>
    );
  }
  if (item.frame === "browser") {
    return (
      <div data-frame="browser" className="pg-browser">
        <div className="pg-bar" aria-hidden="true">
          <i />
          <i />
          <i />
          {address && <span>{address}</span>}
        </div>
        <Media item={item} />
      </div>
    );
  }
  return (
    <div data-frame="none" className="pg-raw">
      <Media item={item} />
    </div>
  );
}

function coverMessage(project: Project): string {
  if (project.status === "planning") return "In planning — nothing to show yet";
  if (project.category === "iot") return "Device photos coming soon";
  return "Screenshots coming soon";
}

function Cover({ project }: { project: Project }) {
  return (
    <div data-testid="project-gallery-cover" className="pg-cover" style={thumbnailStyle(project.thumbnail)}>
      <ProjectIcon
        project={project}
        className="size-24 rounded-[26px] shadow-[0_20px_50px_-16px_rgb(0_0_0/0.6)]"
      />
      <p className="pg-cover-msg">{coverMessage(project)}</p>
      <StackLogos stack={project.stack} max={5} className="pg-cover-logos" />
    </div>
  );
}
