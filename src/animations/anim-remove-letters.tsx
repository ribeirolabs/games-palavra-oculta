import { useLayoutEffect, useRef, useState } from "react";

import { key } from "../components/Alphabet/variants";
import { Card } from "../components/Card/Card";
import { HandSlots } from "../components/StageFooter/StageFooter";
import { noWaiting, waitingOf } from "../components/StageFooter/wells";
import type { AnimationProps } from ".";
import { BACKDROP_OUT, CARD_FADE, FLY_DOWN } from "./anim-ban-letter.timing";
import { BACKDROP_IN, FLY_UP, HAND_SLIDE } from "./anim-card-play.timing";
import {
  BRIGHT_HOLD,
  landsAt,
  LETTER_POP,
  REMOVE_TOP,
  RING,
  SPREAD,
} from "./anim-remove-letters.timing";
import { Over } from "./Before";
import {
  detailsBox,
  ease,
  handWell,
  home,
  leftFrom,
  moveHand,
  partsRoot,
  place,
  reducedMotion,
  sizeName,
  tileOf,
  timeline,
  toLayer,
  track,
  type Box,
  type Step,
} from "./motion";

const { out, io, back } = ease;

/** Where the real parts are. */
interface Parts {
  /** The removed letters' keys. */
  keys: Box[];
  /** The alphabet's free keys are buttons. */
  clickable: boolean;
  /** Its free keys are grey: the player is at the wrong-letter limit. */
  off: boolean;
  hand: Box;
  footerTop: number;
  /** Reduced motion: only the bright letters show. */
  still: boolean;
}

/**
 * Remove 1 Letter's or Remove 3 Letters' card flies up, spreads into one card
 * for each letter, and each lands on its own, which stays big and bright for a
 * moment. The real keys are already red, so a copy of the unused one covers
 * each until its card lands. Clicks go through to the real letters.
 */
export default function RemoveLettersAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount, so a later view doesn't start the scene again.
  const [scene] = useState(() => {
    if (event.kind !== "lettersRemoved") return null;
    const player = view.players.find((p) => p.id === event.player);
    return {
      player: event.player,
      card: event.card,
      index: event.index,
      // The cards go to them from left to right.
      letters: [...event.letters].sort(),
      change: "out" as const,
      hand: player?.hand ?? [],
      held: player?.hand.length ?? 0,
      waiting: waitingOf(player),
    };
  });
  const [parts, setParts] = useState<Parts | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const hand = main && handWell(main, 0, noWaiting)?.parentElement;
    const tiles =
      (main && scene?.letters.flatMap((l) => tileOf(main, l) ?? [])) ?? [];
    if (
      !layer ||
      !hand ||
      !tiles[0] ||
      tiles.length !== scene?.letters.length
    ) {
      onDone();
      return;
    }
    setParts({
      keys: tiles.map((tile) => toLayer(tile, layer)),
      clickable: !!tiles[0].parentElement?.querySelector("button"),
      off: tiles[0].parentElement?.ariaDisabled === "true",
      hand: toLayer(hand, layer),
      footerTop: toLayer(hand.parentElement!, layer).y,
      still: reducedMotion(),
    });
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (!layer || !main || !scene || !parts) return;
    const { play, after, stop } = timeline();
    const all = (name: string) =>
      layer.querySelectorAll<HTMLElement>(`[data-part="${name}"]`);

    const count = parts.keys.length;
    const lands = (i: number) => (parts.still ? 0 : landsAt(i, count));
    const lastLandsAt = lands(count - 1);
    const settlesAt = lastLandsAt + BRIGHT_HOLD;
    after(settlesAt + BACKDROP_OUT, onDone);

    all("bright").forEach((letter, i) => {
      track(play, letter, { opacity: parts.still ? 1 : 0 }, [
        [lands(i), 0, { opacity: 1 }],
        [settlesAt, BACKDROP_OUT, { opacity: 0 }, io],
      ]);
      if (!parts.still)
        track(play, letter, { scale: 1 }, [
          [lands(i), LETTER_POP, { scale: 1.35 }, back],
          [settlesAt, BACKDROP_OUT, { scale: 1 }, io],
        ]);
    });
    if (parts.still) return stop;

    const { index, held, waiting } = scene;
    const big = detailsBox(scene.player, scene.card);
    const from = big ?? leftFrom(main, layer, index, held, waiting);
    all("card").forEach((card, i) => {
      const rest = home(card, layer);
      const to = parts.keys[i]!;
      const s = to.h / 252;
      const top = place(rest, ...REMOVE_TOP);
      const steps: Step[] = [[0, FLY_UP, top, out]];
      if (count > 1) {
        // How many cards from the middle: -1, 0 and 1, or -0.5 and 0.5
        const off = i - (count - 1) / 2;
        const side = Math.sign(off);
        steps.push([
          FLY_UP,
          SPREAD,
          place(
            rest,
            802 + 440 * off,
            200 + 18 * Math.abs(side),
            1.7,
            5 * side,
          ),
          back,
        ]);
      }
      steps.push([
        lands(i) - FLY_DOWN,
        FLY_DOWN,
        place(rest, to.x + to.w / 2 - 93 * s, to.y, s),
        io,
      ]);
      track(
        play,
        card,
        from ? place(rest, from.x, from.y, from.w / 186) : top,
        steps,
      );
      if (!big) sizeName(play, card, scene, 0, FLY_UP, out);
      // Only the first shows until they spread.
      track(play, card, { opacity: i === 0 ? 1 : 0 }, [
        [FLY_UP, 0, { opacity: 1 }],
        [lands(i), CARD_FADE, { opacity: 0 }],
      ]);
    });
    moveHand(play, main, layer, scene, 0, HAND_SLIDE);

    all("cover").forEach((cover, i) =>
      track(play, cover, { opacity: 1 }, [[lands(i), 0, { opacity: 0 }]]),
    );
    for (const veil of all("veil"))
      track(play, veil, { opacity: big ? 1 : 0 }, [
        [0, BACKDROP_IN, { opacity: 1 }, io],
        [settlesAt, BACKDROP_OUT, { opacity: 0 }, io],
      ]);
    for (const ring of all("ring")) {
      play(
        ring,
        [{ scale: 0.24 }, { scale: 0.24 * 1.35 }],
        lastLandsAt,
        RING,
        out,
      );
      track(play, ring, { opacity: 0 }, [
        [lastLandsAt, 0, { opacity: 0.9 }],
        [lastLandsAt, RING, { opacity: 0 }, out],
      ]);
    }
    return stop;
  }, [scene, parts, onDone]);

  const last = parts?.keys.at(-1);
  return (
    <div ref={root} className="absolute inset-0">
      {scene && parts && last && (
        <>
          {!parts.still && (
            <>
              <div
                data-part="veil"
                className="absolute -inset-x-(--bleed) top-0 bg-iron-975/60"
                style={{ height: parts.footerTop }}
              />
              {/* The waiting Double's badge rises out of the footer: never dimmed. */}
              {scene.waiting.double && (
                <div
                  data-part="badge-strip"
                  className="absolute inset-x-0 top-0 overflow-hidden"
                  style={{ height: parts.footerTop }}
                >
                  {/* Three 189 px wells and two 12 px gaps, as in the footer. */}
                  <Over box={parts.hand} w={591}>
                    <div className="isolate flex gap-3">
                      <HandSlots hand={scene.hand} waiting={scene.waiting} />
                    </div>
                  </Over>
                </div>
              )}
              {parts.keys.map((box, i) => (
                <Over key={i} box={box} w={66}>
                  {/* The footer's color behind it: a grey key is see-through, and the real one is red. */}
                  <div data-part="cover" className="rounded-[13px] bg-iron-855">
                    <div
                      className={key({
                        state: parts.off ? "off" : "unused",
                        clickable: parts.clickable,
                      })}
                    >
                      {scene.letters[i]}
                    </div>
                  </div>
                </Over>
              ))}
            </>
          )}
          {parts.keys.map((box, i) => (
            <Over key={i} box={box} w={66}>
              <div data-part="bright" className={key({ state: "removing" })}>
                {scene.letters[i]}
              </div>
            </Over>
          ))}
          {!parts.still && (
            <>
              <div
                data-part="ring"
                className="absolute h-[504px] w-[372px] rounded-[44px] border-8 border-gold-260"
                style={{
                  left: last.x + last.w / 2 - 186,
                  top: last.y + last.h / 2 - 252,
                }}
              />
              {parts.keys.map((_, i) => (
                <div key={i} data-part="card" className="absolute top-0 left-0">
                  <Card
                    card={{
                      faceDown: false,
                      card: scene.card,
                      roundsLeft: null,
                    }}
                  />
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
