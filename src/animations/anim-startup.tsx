import { useLayoutEffect, useRef } from "react";

import { Startup, type StartupProps } from "../components/Startup/Startup";
import { frameSize } from "../components/Startup/variants";

// Easings from docs/design/animations/index.html.
const out = "cubic-bezier(0.33, 1, 0.68, 1)";
const io = "cubic-bezier(0.65, 0, 0.35, 1)";
const inn = "cubic-bezier(0.32, 0, 0.67, 0)";
const back = "cubic-bezier(0.34, 1.56, 0.64, 1)";

/**
 * The title screen setting itself like a table: the floor slides up, the card
 * rises from behind it, the card backs fan out, the name pops in and the
 * action arrives last. Scene "Tela inicial" of the design's animations.
 */
export function StartupIntro(props: StartupProps) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Design px are the TV frame's; the notebook frame is smaller.
    const k =
      props.mode === "notebook"
        ? frameSize.notebook.height / frameSize.tv.height
        : 1;
    const px = (n: number) => `${n * k}px`;
    const part = (name: string) =>
      el.querySelector<HTMLElement>(`[data-part="${name}"]`);
    const running: Animation[] = [];
    // Seconds, like the reference.
    const play = (
      target: Element | null,
      keyframes: Keyframe[],
      delay: number,
      duration: number,
      easing = "linear",
    ) => {
      if (target)
        running.push(
          target.animate(keyframes, {
            delay: delay * 1000,
            duration: duration * 1000,
            easing,
            fill: "backwards",
          }),
        );
    };

    // The table, above the card until the card has risen past its edge
    const floor = part("floor");
    play(
      floor,
      [{ translate: `0 ${px(400)}` }, { translate: "0 0" }],
      0.1,
      0.5,
      out,
    );
    play(floor, [{ zIndex: 2 }, { zIndex: 2 }], 0, 1.25);

    // The card rises, falls onto the table and settles with a bump
    const hero = part("hero");
    play(
      hero,
      [
        { translate: `0 ${px(960)}`, rotate: "0deg", easing: out },
        { offset: 0.55 / 1.05, translate: `0 ${px(-142)}`, rotate: "-2deg" },
        {
          offset: 0.65 / 1.05,
          translate: `0 ${px(-142)}`,
          rotate: "-2deg",
          easing: inn,
        },
        { translate: "0 0", rotate: "0deg" },
      ],
      0.7,
      1.05,
    );
    play(
      hero,
      [
        { scale: 1, easing: out },
        { offset: 0.08 / 0.28, scale: 0.985, easing: io },
        { scale: 1 },
      ],
      1.75,
      0.28,
    );
    // It rises face down and turns over on its way down
    play(
      hero,
      [
        { transform: "perspective(2200px) rotateY(180deg)" },
        { transform: "perspective(2200px) rotateY(0deg)" },
      ],
      1.15,
      0.6,
      io,
    );
    play(
      part("frame"),
      [1, -0.8, 0.5, -0.3, 0].reduce<Keyframe[]>(
        (frames, m) => [
          ...frames,
          { translate: `${px(6 * m)} ${px(-2.4 * m)}` },
        ],
        [{ translate: "0 0" }],
      ),
      1.75,
      0.25,
    );

    // The card backs fan out from under the card
    for (const [name, dx, tilt] of [
      ["back-left", 250, "-8deg"],
      ["back-right", -250, "8deg"],
    ] as const) {
      const card = part(name);
      play(card, [{ opacity: 0 }, { opacity: 0 }], 0, 1.8);
      play(
        card,
        [
          { translate: `${px(dx)} ${px(30)}`, rotate: "0deg" },
          { translate: "0 0", rotate: tilt },
        ],
        1.85,
        0.5,
        back,
      );
    }

    // The name's second word pops in letter by letter
    el.querySelectorAll('[data-part="name-letter"]').forEach((letter, i) =>
      play(
        letter,
        [
          { translate: `0 ${px(26)}`, scale: 0.8, opacity: 0 },
          { translate: "0 0", scale: 1, opacity: 1 },
        ],
        2.35 + i * 0.09,
        0.28,
        back,
      ),
    );

    // The action arrives last and pulses once
    const action = part("action");
    // Invisible until 3.1 s, so not clickable either
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (action) {
      action.inert = true;
      timer = setTimeout(() => (action.inert = false), 3100);
    }
    play(
      action,
      [{ translate: `0 ${px(30)}` }, { translate: "0 0" }],
      3.1,
      0.4,
      out,
    );
    play(
      action,
      [
        { opacity: 0, easing: out },
        { offset: 0.2, opacity: 1 },
        { offset: 0.4, opacity: 1, easing: io },
        { offset: 0.7, opacity: 0.55, easing: io },
        { opacity: 1 },
      ],
      3.1,
      2,
    );

    return () => {
      running.forEach((animation) => animation.cancel());
      clearTimeout(timer);
      if (action) action.inert = false;
    };
  }, [props.mode]);

  return (
    <div ref={root} className="h-full w-full">
      <Startup {...props} />
    </div>
  );
}

/** Only for the registry's eager import: no event plays the startup. */
export default function NoEvent() {
  return null;
}
