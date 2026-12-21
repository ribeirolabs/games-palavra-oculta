import { useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { betCard, placesOf, waitingOf } from "../components/StageFooter/wells";
import type { AnimationProps } from ".";
import {
  COUNT_AT,
  GROW,
  LOOP,
  loopAt,
  PLAYED,
  SHRINK,
  SHRINK_AT,
  type Spot,
} from "./anim-all-or-nothing.timing";
import { COUNT_UP } from "./anim-double.timing";
import { Before } from "./Before";
import {
  ease,
  partsRoot,
  place,
  reducedMotion,
  stageParts,
  timeline,
  toLayer,
  track,
  type Box,
} from "./motion";

const { out, io } = ease;

/** A played bet waits this far out of its well. */
const LIFTED = 28;
/** The path is drawn as this many straight pieces, two for each 60 Hz frame. */
const PIECES = Math.round(LOOP * 120);

const centre = ({ x, y, w, h }: Box): Spot => ({
  x: x + w / 2,
  y: y + h / 2,
  s: w / 186,
});

/** What the word is worth, in the line under it. */
const worthIn = (line: Element | null | undefined) =>
  line?.querySelector<HTMLElement>(":scope > :last-child > span");

/** The played bet, lifted in the stage's hand. */
const betIn = (main: HTMLElement) =>
  main.querySelector('[data-part="waiting-bet"]');

/**
 * Tudo ou nada: played, it touches "Palavra vale", which counts up to the
 * triple, and comes back lifted. How it ends isn't drawn yet.
 */
export default function AllOrNothingAnimation({
  event,
  view,
  before: liveBefore,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [scene] = useState(() => {
    const player = view.players.find((p) => p.id === view.turn?.player);
    return event.kind === "allOrNothingPlayed" && liveBefore
      ? {
          before: liveBefore,
          worth: view.wordValue,
          narrow: placesOf(player?.hand.length ?? 0, waitingOf(player)) > 3,
        }
      : null;
  });
  const [boxes, setBoxes] = useState<{ info: Box; lift: Box } | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    // The card itself: its place is a hair wider.
    const bet = main && betIn(main)?.firstElementChild;
    const info = main && layer && stageParts(main, layer).info;
    if (reducedMotion() || !scene || !layer || !bet || !info) onDone();
    else setBoxes({ info, lift: toLayer(bet, layer) });
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const worth = worthIn(layer?.querySelector('[data-part="before-info"] p'));
    if (!layer || !main || !worth?.firstChild || !scene || !boxes) return;
    const { play, count, after, stop } = timeline();
    const line = stageParts(main, layer).infoLine;

    // Opacity, not visibility: the card can still be clicked. Until the scene
    // unmounts, so nothing shows between the copies and the real ones.
    for (const part of [betIn(main), line])
      play(part, [{ opacity: 0 }, { opacity: 0 }], 0, 0);

    const lift = centre(boxes.lift);
    const from = { ...lift, y: lift.y + LIFTED };
    const old = toLayer(worth, layer);
    const number = centre(old);
    play(
      card.current,
      Array.from({ length: PIECES + 1 }, (_, i) => {
        const { x, y, s } = loopAt(i / PIECES, from, number, lift);
        return place(boxes.lift, x - 93 * s, y - 126 * s, s);
      }),
      0,
      LOOP,
    );

    // It opens to its last width as it grows, so the centred line glides there
    // once, and doesn't follow each number.
    worth.style.display = "inline-block";
    worth.style.transformOrigin = "0 50%";
    const width = worthIn(line) && toLayer(worthIn(line)!, layer).w;
    play(
      worth,
      [{ width: `${old.w}px` }, { width: `${width ?? old.w}px` }],
      COUNT_AT,
      GROW,
      out,
    );
    track(play, worth, { scale: 1 }, [
      [COUNT_AT, GROW, { scale: 1.4 }, out],
      [SHRINK_AT, SHRINK, { scale: 1 }, io],
    ]);
    count(
      worth.firstChild,
      scene.before.wordValue,
      scene.worth,
      COUNT_AT,
      COUNT_UP,
    );
    after(PLAYED, onDone);
    return stop;
  }, [boxes, scene, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && boxes && (
        <>
          <Before view={scene.before} parts={{ info: boxes.info, early: [] }} />
          <div
            ref={card}
            data-part="flying-bet"
            className="absolute"
            style={{ left: boxes.lift.x, top: boxes.lift.y }}
          >
            <div style={{ zoom: boxes.lift.w / 186 }}>
              <Card card={betCard} narrow={scene.narrow} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
