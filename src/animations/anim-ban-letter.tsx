import { useLayoutEffect, useRef, useState } from "react";

import { LetterPick } from "../components/LetterPick/LetterPick";
import type { Letter } from "../engine/types";
import { useNow } from "../hooks/useTicker";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  BACKDROP_OUT,
  BAN_LENGTH,
  CARD_FADE,
  FLY_DOWN,
  SIGN_POP,
} from "./anim-ban-letter.timing";
import {
  backdropIn,
  cardFlight,
  cardInWell,
  ease,
  flightBox,
  handWell,
  home,
  partsRoot,
  place,
  reducedMotion,
  slideHand,
  timeline,
  toLayer,
} from "./motion";

const { io, back } = ease;

/** `letter`'s tile in the first alphabet under `root`: the 26 are in order. */
const tileOf = (root: HTMLElement, letter: Letter) =>
  root.querySelector(`[role="group"][aria-label="${t("ui-alphabet.group")}"]`)
    ?.children[letter.charCodeAt(0) - "A".charCodeAt(0)];
/** The circle-and-slash on a banned tile. */
const signOf = (tile: Element | undefined) =>
  tile?.querySelector("svg")?.parentElement;

/**
 * Banned Letter's card flies onto the picked letter, which turns banned, and
 * the stage comes back. The state is already in the turn, so it draws the pick
 * from the view before. Clicks go through it to the real letters.
 */
export default function BanLetterAnimation({
  event,
  view,
  before,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const now = useNow();
  // Frozen at mount: only the timer follows the live view.
  const [scene] = useState(() =>
    event.kind === "letterBanned" && before?.phase.kind === "choosingLetter"
      ? {
          before,
          letter: event.letter,
          letters: view.letters,
          waiting:
            view.players.find((p) => p.id === event.player)?.waitingDouble ??
            null,
          // The letter was picked before the card reached the top.
          flight: cardFlight(),
        }
      : null,
  );
  const [landed, setLanded] = useState(false);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const card = layer?.querySelector<HTMLElement>('[data-part="pick-card"]');
    const tile = layer && scene && tileOf(layer, scene.letter);
    if (reducedMotion() || !scene || !layer || !main || !card || !tile) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline();

    const rest = home(card, layer);
    let from = rest;
    if (scene.flight) {
      const { elapsed, index } = scene.flight;
      const well = handWell(main, index, scene.waiting);
      if (well) from = flightBox(cardInWell(well, layer), rest, elapsed);
      // They carry on from where they were.
      backdropIn(play, layer, -elapsed);
      slideHand(play, main, layer, index, scene.waiting, -elapsed);
    }
    const to = toLayer(tile, layer);
    const s = to.h / 252;
    play(
      card,
      [
        place(rest, from.x, from.y, from.w / 186),
        place(rest, to.x + to.w / 2 - 93 * s, to.y, s),
      ],
      0,
      FLY_DOWN,
      io,
    );
    after(FLY_DOWN, () => setLanded(true));
    return stop;
  }, [scene, onDone]);

  // The real tile's sign hangs out from under the copy's: hidden until the copy
  // is drawn banned, in the same frame.
  useLayoutEffect(() => {
    const main = partsRoot(root.current);
    const sign = main && scene && signOf(tileOf(main, scene.letter));
    if (landed || reducedMotion() || !sign) return;
    // setProperty, not assignment: `sign` is found through the state.
    sign.style.setProperty("visibility", "hidden");
    return () => {
      sign.style.removeProperty("visibility");
    };
  }, [landed, scene]);

  // Once the new letters are drawn, so the tile under the card is already banned.
  useLayoutEffect(() => {
    const layer = root.current;
    if (!landed || !scene || !layer) return;
    const { play, after, stop } = timeline();
    play(
      layer.querySelector('[data-part="pick-card"]'),
      [{ opacity: 1 }, { opacity: 0 }],
      0,
      CARD_FADE,
    );
    play(
      signOf(tileOf(layer, scene.letter)),
      [{ scale: 1.4 }, { scale: 1 }],
      0,
      SIGN_POP,
      back,
    );
    play(
      copy.current,
      [{ opacity: 1 }, { opacity: 0 }],
      SIGN_POP,
      BACKDROP_OUT,
      io,
    );
    after(BAN_LENGTH - FLY_DOWN, onDone);
    return stop;
  }, [landed, scene, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && (
        <div
          ref={copy}
          data-part="ban-copy"
          inert
          className="absolute -inset-x-(--bleed) inset-y-0"
        >
          {/* With no pick look, the darkened letters are bright again at once. */}
          <LetterPick
            view={{
              ...scene.before,
              letters: landed ? scene.letters : scene.before.letters,
              turnTimer: view.turnTimer,
            }}
            now={now}
          />
        </div>
      )}
    </div>
  );
}
