// Shared timing and placement for the `anim-*` files. Times are in seconds
// and positions in canvas px, as in docs/design/animations/index.html.

/** The design's four easings. */
export const ease = {
  out: "cubic-bezier(0.33, 1, 0.68, 1)",
  io: "cubic-bezier(0.65, 0, 0.35, 1)",
  inn: "cubic-bezier(0.32, 0, 0.67, 0)",
  // The design's 1 + 2.4(p − 1)³ + 1.4(p − 1)², exactly.
  back: "cubic-bezier(0.3333, 1.4667, 0.6667, 1)",
};

/** Moves and timers for one effect, all cancelled by `stop()`. */
export function timeline(fill: FillMode = "both") {
  const running: Animation[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  return {
    play(
      target: Element | null | undefined,
      keyframes: Keyframe[],
      at: number,
      duration: number,
      easing = "linear",
    ) {
      if (target)
        running.push(
          target.animate(keyframes, {
            delay: at * 1000,
            duration: duration * 1000,
            easing,
            fill,
          }),
        );
    },
    after(at: number, fn: () => void) {
      timers.push(setTimeout(fn, at * 1000));
    },
    stop() {
      running.forEach((animation) => animation.cancel());
      timers.forEach(clearTimeout);
    },
  };
}

export const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the real screen parts live: the closest `main`. */
export const partsRoot = (el: Element | null): HTMLElement | null =>
  el?.closest("main") ?? null;

/** A box in canvas px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `el`'s box in `layer`'s canvas px, with the layer's zoom divided out. */
export function toLayer(el: Element, layer: Element): Box {
  const rect = el.getBoundingClientRect();
  const base = layer.getBoundingClientRect();
  const k = base.width / 1920;
  return {
    x: (rect.x - base.x) / k,
    y: (rect.y - base.y) / k,
    w: rect.width / k,
    h: rect.height / k,
  };
}

/** How much taller than 1080 the layer is: parts pinned to the bottom sit this much lower. */
export const extraHeight = (layer: HTMLElement): number =>
  layer.offsetHeight - 1080;

/**
 * The box `el` would have untransformed: a tilt doesn't inflate it. Call it
 * before the first `play()` on `el`, since its first frames apply at once.
 */
export function home(el: HTMLElement, layer: HTMLElement): Box {
  const { x, y, w, h } = toLayer(el, layer);
  // `currentCSSZoom` is recent; where missing, a factor of 1 is exact inside the layer.
  const zoomOf = (e: HTMLElement) =>
    (e.currentCSSZoom as number | undefined) ?? 1;
  const zoom = zoomOf(el) / zoomOf(layer);
  const width = el.offsetWidth * zoom;
  const height = el.offsetHeight * zoom;
  return {
    x: x + w / 2 - width / 2,
    y: y + h / 2 - height / 2,
    w: width,
    h: height,
  };
}

/** Puts a card measured at `from` on the reference's top-left (x, y), scale and tilt. */
export function place(
  from: Box,
  x: number,
  y: number,
  s: number,
  r = 0,
): Keyframe {
  const dx = x + 93 * s - (from.x + from.w / 2);
  const dy = y + 126 * s - (from.y + from.h / 2);
  return {
    translate: `${dx}px ${dy}px`,
    scale: String((186 * s) / from.w),
    rotate: `${r}deg`,
  };
}

/** Played over this many seconds, linear: one frame every 0.05 s. */
export const SHAKE = 0.25;

/** The design's camera shake, `a` px wide. */
export const shake = (a: number): Keyframe[] => [
  { translate: "0 0" },
  ...[1, -0.8, 0.5, -0.3, 0].map((m) => ({
    translate: `${a * m}px ${-0.4 * a * m}px`,
  })),
];
