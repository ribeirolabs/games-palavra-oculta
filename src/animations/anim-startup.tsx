import { useLayoutEffect, useRef } from "react";

import { Startup, type StartupProps } from "../components/Startup/Startup";
import { isStartKey } from "../components/Startup/startKey";
import { frameSize } from "../components/Startup/variants";
import { ease, reducedMotion, shake, SHAKE, timeline } from "./motion";

const { out, io, inn, back } = ease;

/**
 * The title screen setting itself like a table: the floor slides up, the card
 * rises from behind it, the card backs fan out, the name pops in and the
 * action arrives last. Scene "Tela inicial" of the design's animations.
 */
export function StartupIntro(props: StartupProps) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    // Design px are the TV frame's; the notebook frame is smaller.
    const k =
      props.mode === "notebook"
        ? frameSize.notebook.height / frameSize.tv.height
        : 1;
    const px = (n: number) => `${n * k}px`;
    const part = (name: string) =>
      el.querySelector<HTMLElement>(`[data-part="${name}"]`);
    // "backwards": the floor's zIndex hold must not stick after 1.25 s.
    const { play, after, stop } = timeline("backwards");
    // The idle motion waits until all but the action's pulse is over
    const rest = () => delete el.dataset.playing;
    el.dataset.playing = "";
    after(3.5, rest);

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
    play(part("frame"), shake(6 * k), 1.75, SHAKE);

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
    if (action) {
      action.inert = true;
      after(3.1, () => (action.inert = false));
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

    // A key while the intro plays jumps to its end instead of reaching the
    // screen's own key handler: capture runs before it on the same window.
    const skip = (event: KeyboardEvent) => {
      if (!isStartKey(event)) return;
      // Not the idle loops, which have no end to jump to
      const live = el
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
      if (!live.length) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      live.forEach((animation) => animation.finish());
      if (action) action.inert = false;
      rest();
    };
    // The TV has no keyboard to answer
    if (props.mode === "notebook")
      window.addEventListener("keydown", skip, true);

    return () => {
      window.removeEventListener("keydown", skip, true);
      stop();
      rest();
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
