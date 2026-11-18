import { useEffect, useRef } from "react";
import { createSkyEngine } from "./sky/skyEngine";

/**
 * The full-bleed backdrop behind the portfolio: a CSS sky and horizon glow, a canvas of stars, and a horizon
 * hairline. The look of the sky and glow lives in index.css. The stars are drawn by the sky engine
 * (./sky/skyEngine): one still frame while Animations is off, and a live, visitor-reactive sky while it is on.
 */
export function GalaxyBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createSkyEngine(canvas);
    return () => engine.destroy();
  }, []);

  return (
    <>
      <div aria-hidden="true" className="galaxy" />
      <canvas ref={canvasRef} aria-hidden="true" className="sky-canvas" />
      <div aria-hidden="true" className="horizon-line" />
    </>
  );
}
