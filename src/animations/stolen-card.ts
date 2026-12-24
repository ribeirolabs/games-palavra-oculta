import { waitingOf } from "../components/StageFooter/wells";
import type { PlayerId, PublicGameEvent, PublicView } from "../engine/types";
import { activePlayer } from "../engine/view";
import {
  ease,
  leftFrom,
  moveHand,
  toLayer,
  type Box,
  type Play,
} from "./motion";
import { handOf } from "./undone-play";

/** A Card Steal that took a card. */
export type Stolen = Extract<PublicGameEvent, { kind: "cardEarned" }> & {
  from: PlayerId;
};

export const isStolen = (event: PublicGameEvent): event is Stolen =>
  event.kind === "cardEarned" &&
  event.source === "steal" &&
  event.from !== undefined;

/** The stage draws the current player's cards in the footer, and the others' small, in their panels. */
export const inFooter = (view: PublicView, player: PlayerId) =>
  activePlayer(view) === player;

/** Out of the round or away: their small cards are dimmed. */
export function sitsOut(view: PublicView, player: PlayerId) {
  const owner = view.players.find((p) => p.id === player);
  return !!(owner?.out || owner?.away);
}

/** A player's small cards, one per place. */
export const smallHand = (main: HTMLElement, player: PlayerId) =>
  main.querySelector<HTMLElement>(`[data-hand="${CSS.escape(player)}"]`);

/**
 * The place a stolen card left, which the stage no longer draws, and the move
 * of the victim's other cards from where they were. Call it before any move.
 */
export function stolenPlace(
  main: HTMLElement,
  layer: HTMLElement,
  { from }: Stolen,
  view: PublicView,
  before: PublicView,
): {
  box: Box;
  close: (play: Play, at: number, seconds: number) => void;
} | null {
  const hand = handOf(view, from);
  const index = handOf(before, from).findIndex(
    (card, i) => JSON.stringify(card) !== JSON.stringify(hand[i]),
  );
  if (index < 0) return null;
  if (inFooter(view, from)) {
    const waiting = waitingOf(view.players.find((p) => p.id === from));
    const box = leftFrom(main, layer, index, hand.length, waiting);
    const change = {
      index,
      change: "out",
      held: hand.length,
      waiting,
    } as const;
    return box
      ? {
          box,
          close: (play, at, seconds) =>
            moveHand(play, main, layer, change, at, seconds),
        }
      : null;
  }
  const places = [...(smallHand(main, from)?.children ?? [])] as HTMLElement[];
  const boxes = places.map((place) => toLayer(place, layer));
  const box = boxes[index];
  return box
    ? {
        box,
        close: (play, at, seconds) =>
          places.slice(index, hand.length).forEach((place, i) => {
            const [to, was] = [boxes[index + i]!, boxes[index + i + 1]!];
            // The card has its own zoom, and its translate is zoomed with it.
            const k = to.w / place.offsetWidth;
            play(
              place,
              [
                { translate: `${(was.x - to.x) / k}px 0px` },
                { translate: "0px 0px" },
              ],
              at,
              seconds,
              ease.io,
            );
          }),
      }
    : null;
}
