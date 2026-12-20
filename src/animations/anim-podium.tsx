import { useLayoutEffect, useRef, useState } from "react";

import { Podium } from "../components/Podium/Podium";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import { placeOf, podiumSteps, WINNERS } from "./anim-podium.timing";
import {
  ease,
  extraHeight,
  reducedMotion,
  shake,
  SHAKE,
  timeline,
  toLayer,
} from "./motion";

const { out, io } = ease;

/**
 * The pedestals rise from last place up, counting their scores, and the
 * winners land last with a shake before the title. Scenes "Pódio" and "Pódio
 * com empate" of the design's animations. Draws a copy of `Podium`, which the
 * podium moment shows under it.
 */
export default function PodiumAnimation({ view, onDone }: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const [players] = useState(() =>
    view.players.map(({ id, name, score }) => ({ id, name, score })),
  );

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (reducedMotion()) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline();
    const byText = (selector: string, text: string) =>
      [...el.querySelectorAll<HTMLElement>(selector)].find(
        (node) => node.textContent === text,
      );

    const scores = players.map((p) => p.score);
    const placed = players.map((p) => ({
      ...p,
      place: placeOf(p.score, scores),
    }));
    const { rise, winnersAt: w, titleAt: h, length } = podiumSteps(scores);

    const counts: {
      score: HTMLElement;
      column: HTMLElement;
      from: number;
      to: number;
    }[] = [];
    for (const player of placed) {
      const name = byText("span", player.name);
      const column = name?.parentElement?.parentElement?.parentElement;
      const body = name?.parentElement?.parentElement?.children[2];
      if (!name || !column || !body) continue;
      const score = [...body.children].find(
        (child): child is HTMLElement =>
          child instanceof HTMLElement &&
          child.textContent === String(player.score),
      );
      const label = t("ui-pedestal.place", { place: player.place });
      const place = [...body.querySelectorAll("span")].find(
        (span) => span.textContent === label,
      )?.parentElement;

      const winner = player.place === 1;
      const [start, duration] = winner ? [w, WINNERS] : rise(player.place);
      const end = start + duration;

      // Below the frame, in the row's zoomed px
      const box = toLayer(column, el);
      const from =
        (1080 + extraHeight(el) - box.y) / (box.h / column.offsetHeight);
      play(
        column,
        [{ translate: `0 ${from}px` }, { translate: "0 0" }],
        start,
        duration,
        winner ? io : out,
      );
      play(place, [{ opacity: 0 }, { opacity: 1 }], end - 0.05, 0.25);
      play(
        score,
        [
          { scale: 1, easing: out },
          { offset: 0.1 / 0.28, scale: 1.1, easing: io },
          { scale: 1 },
        ],
        end,
        0.28,
      );
      if (score) counts.push({ score, column, from, to: player.score });
      if (winner)
        play(
          name,
          [
            { scale: 1, transformOrigin: "50% 80%", easing: out },
            {
              offset: 0.12 / 0.34,
              scale: 1.12,
              transformOrigin: "50% 80%",
              easing: io,
            },
            { scale: 1, transformOrigin: "50% 80%" },
          ],
          end,
          0.34,
        );
    }

    const kicker = byText("div", t("ui-podium.gameOver"));
    const title = [...(kicker?.parentElement?.children ?? [])].find(
      (child) => child !== kicker,
    );
    play(
      kicker,
      [
        { translate: "0 -14px", opacity: 0 },
        { translate: "0 0", opacity: 1 },
      ],
      0.25,
      0.4,
      out,
    );
    // The whole view shakes, as the reference's camera.
    play(el, shake(5), w + WINNERS - 0.06, SHAKE);
    play(
      title,
      [
        { scale: 1.16, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      h,
      0.32,
      out,
    );
    after(length, onDone);

    // Each score follows its column's eased rise, as the reference's tween.
    let frame = 0;
    const tick = () => {
      for (const { score, column, from, to } of counts) {
        const y = parseFloat(
          getComputedStyle(column).translate.split(" ")[1] ?? "0",
        );
        score.textContent = String(Math.round(to * (1 - (y || 0) / from)));
      }
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      stop();
      cancelAnimationFrame(frame);
      // A second run, as in StrictMode, finds each score by its text.
      for (const { score, to } of counts) score.textContent = String(to);
    };
  }, [players, onDone]);

  return (
    <>
      {/* The stone stays still under the shaking copy, so no edge of the real
          podium shows as it moves. */}
      <div className="absolute -inset-x-(--bleed) inset-y-0 texture-stone" />
      {/* The root stays 1920 wide for toLayer; only the copy reaches the sides. */}
      <div ref={root} className="absolute inset-0">
        <div className="absolute -inset-x-(--bleed) inset-y-0">
          <Podium players={players} />
        </div>
      </div>
    </>
  );
}
