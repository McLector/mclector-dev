import { useEffect, useRef, useState } from "react";

type CopyState = "idle" | "copied" | "failed";

const LABELS: Record<CopyState, string> = {
  idle: "Copy link",
  copied: "Link copied",
  failed: "Couldn't copy",
};

/**
 * Copies a project's own link (`…#/project/:id`) so it can be shared. The result shows on the button and is
 * announced through a polite status region, then the button goes back to "Copy link". The clipboard API needs a
 * secure context, so "no clipboard" is a normal failure, not a crash.
 */
export function CopyLinkButton({
  url,
  resetAfterMs = 2000,
  className = "",
}: {
  url: string;
  resetAfterMs?: number;
  className?: string;
}) {
  const [state, setState] = useState<CopyState>("idle");
  const mounted = useRef(true);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const settle = (next: CopyState) => {
    if (!mounted.current) return;
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (mounted.current) setState("idle");
    }, resetAfterMs);
  };

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(url);
      settle("copied");
    } catch {
      settle("failed");
    }
  };

  return (
    <>
      <button type="button" onClick={() => void copy()} className={className}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[13px] fill-none stroke-current stroke-2">
          {state === "copied" ? (
            <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path
              d="M10 14a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1M14 10a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
        {LABELS[state]}
      </button>
      <span role="status" className="sr-only">
        {state === "idle" ? "" : LABELS[state]}
      </span>
    </>
  );
}
