import { useLayoutEffect, useRef, useState } from "react";

import type { AnimationProps } from ".";
import {
  CARD_DOWN_AT,
  CLOSED_AT,
  FINISH,
  openingSeconds,
  SHAKE_AT,
  WORD_AT,
} from "./anim-attack-open.timing";
import { BACKDROP_IN, FLY_UP, HAND_SLIDE } from "./anim-card-play.timing";
import { boardParts, closeBoard, partsNow, wordIn } from "./attack-board";
import {
  backdropIn,
  ease,
  home,
  leftFrom,
  moveHand,
  partsRoot,
  place,
  placesChange,
  reducedMotion,
  shake,
  SHAKE,
  sizeName,
  startFlight,
  timeline,
  toLayer,
  type HandChange,
} from "./motion";

const { out, io } = ease;

/**
 * Block, Curse, Toll and Card Steal: the card flies from its well to the
 * centre, then the attack board closes over the stage, whose own board is
 * already in place.
 */
function openAttack(
  card: HTMLElement,
  main: HTMLElement,
  layer: HTMLElement,
  hand: HandChange,
  onDone: () => void,
) {
  const parts = boardParts(card);
  const { board } = parts;
  const overlay = board.parentElement;
  const stageWord = wordIn(main);
  const { index, held, waiting } = hand;
  const from = leftFrom(main, layer, index, held, waiting);
  if (!overlay || !stageWord || !from) {
    onDone();
    return;
  }
  // What stays until the scene is gone, then the board's own moves
  const stage = timeline();
  let moves = timeline();
  // Styles that last until `end`, then leave the parts as they are
  let styles = timeline("none");
  const hold = (el: Element, style: Keyframe, end: number) =>
    styles.play(el, [style, style], 0, end);
  /** The stage shows behind, down to a hand that a tall window puts below 1080 px. */
  const showStage = (bare: number, tall: number) => {
    hold(board, { background: "none" }, bare);
    hold(overlay, { background: "none" }, bare);
    hold(board, { height: "100%" }, tall);
  };
  /** The card is above the band's word, which is drawn after it. */
  const lift = (end: number) => hold(card, { zIndex: 1 }, end);
  const length = openingSeconds(parts.rows.length);

  closeBoard(moves.play, parts, layer, {
    card: from,
    word: toLayer(stageWord, layer),
  });
  moves.play(board, shake(5), SHAKE_AT, SHAKE);
  showStage(CLOSED_AT, length);
  lift(CARD_DOWN_AT);
  // The band's word stands for it
  stage.play(
    stageWord.parentElement,
    [{ opacity: 0 }, { opacity: 0 }],
    0,
    WORD_AT,
  );
  if (placesChange(hand))
    sizeName(stage.play, card, "fromFour", 0, FLY_UP, out);
  moveHand(stage.play, main, layer, hand, 0, HAND_SLIDE);
  const endFlight = startFlight(index);
  moves.after(length, onDone);

  return {
    /** Everything goes from where it is to its place, but what is still coming in fades. */
    finish() {
      const values = partsNow(parts);
      moves.stop();
      styles.stop();
      moves = timeline();
      styles = timeline("none");
      const { headline, who, caption, rows, extras } = parts;
      const fading = new Set([headline, who, caption, ...rows, ...extras]);
      for (const [el, value] of values)
        moves.play(
          el,
          fading.has(el)
            ? [value, { ...value, opacity: 0 }]
            : // Alone, it ends at the part's own value
              [{ ...value, offset: 0 }],
          0,
          FINISH,
          out,
        );
      showStage(FINISH, FINISH);
      lift(FINISH);
    },
    stop() {
      stage.stop();
      moves.stop();
      styles.stop();
      endFlight();
    },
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
  finishing,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const attack = useRef<ReturnType<typeof openAttack>>(undefined);
  // Frozen at mount, so a later view doesn't start the scene again.
  const [scene] = useState(() => {
    if (event.kind !== "cardPlayed") return null;
    const player = view.players.find((p) => p.id === event.player);
    return {
      index: event.index,
      change: "out" as const,
      held: player?.hand.length ?? 0,
      waiting: player?.waitingDouble ?? null,
      // Another player's card isn't in the footer's hand.
      own: event.player === view.turn?.player,
    };
  });

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const picker =
      scene && scene.own
        ? main?.querySelector<HTMLElement>('[data-part="picker-card"]')
        : null;
    if (layer && main && scene && picker && !reducedMotion()) {
      attack.current = openAttack(picker, main, layer, scene, onDone);
      return attack.current?.stop;
    }
    const card = main?.querySelector<HTMLElement>('[data-part="pick-card"]');
    if (reducedMotion() || !scene || !layer || !main || !card) {
      onDone();
      return;
    }
    const { index, held, waiting } = scene;
    const { play, after, stop } = timeline();
    // The parts above the veil that can't be picked, on the single screen. All
    // read before the first move, so the styles are computed only once.
    const darkened = [...main.querySelectorAll('[data-part="pick-lit"] *')]
      .map((el) => [el, getComputedStyle(el).filter] as const)
      .filter(([, filter]) => filter !== "none");

    const from = leftFrom(main, layer, index, held, waiting);
    if (from) {
      const rest = home(card, layer);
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
      if (placesChange(scene)) sizeName(play, card, "fromFour", 0, FLY_UP, out);
    }
    backdropIn(play, main, 0);
    for (const [el, filter] of darkened)
      play(el, [{ filter: "none" }, { filter }], 0, BACKDROP_IN, io);
    moveHand(play, main, layer, scene, 0, HAND_SLIDE);

    const endFlight = startFlight(index);
    after(FLY_UP, onDone);
    return () => {
      stop();
      endFlight();
    };
  }, [scene, onDone]);

  useLayoutEffect(() => {
    if (finishing) attack.current?.finish();
  }, [finishing]);

  return <div ref={root} className="absolute inset-0" />;
}
