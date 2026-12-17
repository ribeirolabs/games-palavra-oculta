import { useLayoutEffect, type RefObject } from "react";

/** The tallest window shape a board grows to; past it, stone bands. */
export const MIN_ASPECT = 4 / 3;
/** The widest window shape a board grows to (21:9 ultrawides). */
export const MAX_ASPECT = 2.4;

/**
 * Zooms `board` (drawn at `width`×`height`) to fit `area`, never past it.
 * With `grow`, the board also takes the window's extra width or height, up to
 * 2.4:1 and 4:3. It always writes `--bleed`, the px the window's shape leaves
 * on each side of a `width`-wide board, for layers that keep the design width.
 */
export function useFit(
  area: RefObject<HTMLElement | null>,
  board: RefObject<HTMLElement | null>,
  width: number,
  height: number,
  grow: "none" | "width" | "height" | "both" = "none",
): void {
  useLayoutEffect(() => {
    const box = area.current;
    const el = board.current;
    if (!box || !el) return;
    const fit = () => {
      const cw = box.clientWidth;
      const ch = box.clientHeight;
      const zoom = Math.min(cw / width, ch / height);
      if (!zoom) return;
      const reachX = Math.min(cw / zoom, height * MAX_ASPECT);
      const reachY = Math.min(ch / zoom, width / MIN_ASPECT);
      const wide = grow === "width" || grow === "both";
      const tall = grow === "height" || grow === "both";
      // setProperty, not assignment: the board is a hook argument
      el.style.setProperty("zoom", String(zoom));
      el.style.setProperty("width", `${wide ? reachX : width}px`);
      el.style.setProperty("height", `${tall ? reachY : height}px`);
      el.style.setProperty("--bleed", `${(reachX - width) / 2}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [area, board, width, height, grow]);
}
