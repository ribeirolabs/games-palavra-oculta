import { useLayoutEffect, useRef } from "react";

import type { PublicView } from "../engine/types";
import { partsRoot, reducedMotion } from "./motion";
import { COUNT_ENDS, countAt, countLook, type Look } from "./word-value.timing";

/** What the number looks like. With no width, the line gives it its own. */
type Drawn = Omit<Look, "width"> & { width: number | null };

interface Count {
  /** On the animation clock, in ms: unknown until the first frame. */
  start: number | null;
  /** Seconds before it starts. */
  delay: number;
  from: Look;
  to: { value: number; width: number };
}

/** The number after "Palavra vale" on `main`: on its line and on the scenes' copies of it. */
function wordNumber(main: HTMLElement) {
  let drawn: Drawn = { value: 0, width: null, grow: 1 };
  let target = 0;
  let frame = 0;
  let running: Count | null = null;
  let waiting: Count | null = null;

  const all = () => [
    ...main.querySelectorAll<HTMLElement>('[data-part="worth"]'),
  ];
  /** Its text node keeps being React's own, so only the text in it changes. */
  const draw = (worths: HTMLElement[]) => {
    for (const worth of worths) {
      const number = worth.firstElementChild as HTMLElement;
      number.firstChild!.nodeValue = String(drawn.value);
      number.style.width = drawn.width === null ? "" : `${drawn.width}px`;
      worth.style.setProperty("--grow", String(drawn.grow));
    }
  };
  /** The width `value` takes in the line. */
  const widthOf = (value: number) => {
    const number = all()[0]?.firstElementChild as HTMLElement | undefined;
    if (!number) return 0;
    const { width } = number.style;
    const text = number.firstChild!;
    const { nodeValue } = text;
    number.style.width = "";
    text.nodeValue = String(value);
    const natural = parseFloat(getComputedStyle(number).width) || 0;
    text.nodeValue = nodeValue;
    number.style.width = width;
    return natural;
  };

  const step = (now: number) => {
    if (waiting) {
      waiting.start ??= now + waiting.delay * 1000;
      if (now >= waiting.start) {
        // From the number on screen, which an earlier count may have left large.
        const width = drawn.width ?? widthOf(drawn.value);
        running = { ...waiting, from: { ...drawn, width } };
        waiting = null;
      }
    }
    if (running) {
      const t = (now - running.start!) / 1000;
      drawn = countLook(t, running.from, running.to);
      if (t >= COUNT_ENDS) {
        drawn = { value: drawn.value, width: null, grow: 1 };
        running = null;
      }
    }
    draw(all());
    frame = running || waiting ? requestAnimationFrame(step) : 0;
  };

  return {
    shown: () => drawn.value,
    /** Shows `value` at once, unless a count is on its way to it. */
    show(value: number) {
      if (frame && target === value) return draw(all());
      cancelAnimationFrame(frame);
      frame = 0;
      running = waiting = null;
      target = value;
      drawn = { value, width: null, grow: 1 };
      // A scene's copy of the line shows its own old number.
      draw(all().filter((worth) => !worth.closest('[data-part="before"]')));
    },
    /** Counts to `value` in `delay` seconds. */
    count(value: number, delay: number) {
      target = value;
      const to = { value, width: widthOf(value) };
      waiting = { start: null, delay, from: { ...drawn, width: 0 }, to };
      draw(all());
      if (!frame) frame = requestAnimationFrame(step);
    },
  };
}

/**
 * Keeps the number after "Palavra vale" as the scenes need it. It outlives them
 * all, so none touches the number: React writes the new one, and this puts back
 * the one on screen before the next paint, until its count starts.
 */
export function WordValue({ view }: { view: PublicView }) {
  const marker = useRef<HTMLSpanElement>(null);
  const last = useRef(view);
  const number = useRef<ReturnType<typeof wordNumber>>(null);

  useLayoutEffect(() => {
    const main = partsRoot(marker.current);
    if (!main) return;
    const shown = (number.current = wordNumber(main));
    return () => shown.show(last.current.wordValue);
  }, []);

  useLayoutEffect(() => {
    const before = last.current;
    last.current = view;
    const main = number.current;
    if (!main) return;
    const at = reducedMotion() ? null : countAt(before, view, main.shown());
    if (at === null) main.show(view.wordValue);
    else main.count(view.wordValue, at);
  }, [view]);

  return <span ref={marker} hidden />;
}
