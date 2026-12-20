import { useLayoutEffect, useRef, useState } from "react";

import type { WaitingDouble } from "../components/StageFooter/wells";
import type { AnimationProps } from ".";
import {
  CARD_DOWN_AT,
  CLOSED_AT,
  openingSeconds,
  SHAKE_AT,
  WORD_AT,
} from "./anim-attack-open.timing";
import { BACKDROP_IN, FLY_UP } from "./anim-card-play.timing";
import { boardParts, closeBoard, wordIn } from "./attack-board";
import {
  backdropIn,
  cardInWell,
  ease,
  handWell,
  home,
  partsRoot,
  place,
  reducedMotion,
  shake,
  SHAKE,
  slideHand,
  startFlight,
  timeline,
  toLayer,
} from "./motion";

const { out, io } = ease;

interface Scene {
  /** The card's place in the hand it left. */
  index: number;
  waiting: WaitingDouble;
}

/**
 * Block, Curse, Toll and Card Steal: the card flies from its well to the
 * centre, then the attack board closes over the stage, whose own board is
 * already in place.
 */
function openAttack(
  card: HTMLElement,
  main: HTMLElement,
  layer: HTMLElement,
  { index, waiting }: Scene,
  onDone: () => void,
) {
  const parts = boardParts(card);
  const { board } = parts;
  const overlay = board.parentElement;
  const stageWord = wordIn(main);
  const well = handWell(main, index, waiting);
  if (!overlay || !stageWord || !well) {
    onDone();
    return;
  }
  const { play, after, stop } = timeline();
  // Styles that last until `end`, then leave the parts as they are
  const styles = timeline("none");
  const hold = (el: Element, style: Keyframe, end: number) =>
    styles.play(el, [style, style], 0, end);
  const length = openingSeconds(parts.rows.length);

  closeBoard(play, parts, layer, {
    card: cardInWell(well, layer),
    word: toLayer(stageWord, layer),
  });
  // The band's word stands for it
  play(stageWord.parentElement, [{ opacity: 0 }, { opacity: 0 }], 0, WORD_AT);
  slideHand(play, main, layer, index, waiting, 0);
  play(board, shake(5), SHAKE_AT, SHAKE);
  // The stage shows behind, down to a hand that a tall window puts below 1080 px
  hold(board, { background: "none" }, CLOSED_AT);
  hold(overlay, { background: "none" }, CLOSED_AT);
  hold(board, { height: "100%" }, length);
  // Above the band's word, which is drawn after it
  hold(card, { zIndex: 1 }, CARD_DOWN_AT);
  const endFlight = startFlight(index);
  after(length, onDone);
  return () => {
    stop();
    styles.stop();
    endFlight();
  };
}

/**
 * A played card that opens a pick on the stage flies from its well to the top,
 * while the backdrop fades in and the hand closes the gap. It moves the pick's
 * own parts, which are already in place. Banned Letter and X-Ray play it. The
 * turn player's card that needs a target opens its board instead.
 */
export default function CardPlayAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount, so a later view doesn't start the scene again.
  const [scene] = useState(
    () =>
      event.kind === "cardPlayed" && {
        index: event.index,
        // Another player's card isn't in the footer's hand.
        own: event.player === view.turn?.player,
        waiting:
          view.players.find((p) => p.id === event.player)?.waitingDouble ??
          null,
      },
  );

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const picker =
      scene && scene.own
        ? main?.querySelector<HTMLElement>('[data-part="picker-card"]')
        : null;
    if (layer && main && scene && picker && !reducedMotion())
      return openAttack(picker, main, layer, scene, onDone);
    const card = main?.querySelector<HTMLElement>('[data-part="pick-card"]');
    if (reducedMotion() || !scene || !layer || !main || !card) {
      onDone();
      return;
    }
    const { index, waiting } = scene;
    const { play, after, stop } = timeline();
    // The parts above the veil that can't be picked, on the single screen. All
    // read before the first move, so the styles are computed only once.
    const darkened = [...main.querySelectorAll('[data-part="pick-lit"] *')]
      .map((el) => [el, getComputedStyle(el).filter] as const)
      .filter(([, filter]) => filter !== "none");

    const well = handWell(main, index, waiting);
    if (well) {
      const rest = home(card, layer);
      const from = cardInWell(well, layer);
      play(
        card,
        [
          place(rest, from.x, from.y, from.w / 186),
          { translate: "0 0", scale: 1, rotate: "0deg" },
        ],
        0,
        FLY_UP,
        out,
      );
    }
    backdropIn(play, main, 0);
    for (const [el, filter] of darkened)
      play(el, [{ filter: "none" }, { filter }], 0, BACKDROP_IN, io);
    slideHand(play, main, layer, index, waiting, 0);

    const endFlight = startFlight(index);
    after(FLY_UP, onDone);
    return () => {
      stop();
      endFlight();
    };
  }, [scene, onDone]);

  return <div ref={root} className="absolute inset-0" />;
}
