import { t } from "../i18n";
import {
  BAND,
  BAND_AT,
  CARD,
  CARD_AT,
  CLOSED_AT,
  HALVES,
  HALVES_AT,
  WORD,
  WORD_AT,
} from "./anim-attack-open.timing";
import { FLY_UP } from "./anim-card-play.timing";
import {
  ease,
  home,
  JUMP,
  place,
  shadowIn,
  toLayer,
  track,
  type Box,
  type timeline,
} from "./motion";

const { out, io } = ease;

// The board of TargetPicker and StealPicker, for the scenes that close it over
// the stage (anim-attack-open) and open it again (anim-cancel-play).

/** The first word under `root`. The stage comes first in the document, before a scene's copy. */
export const wordIn = (root: Element | null | undefined) =>
  root?.querySelector<HTMLElement>(
    `[role="group"][aria-label="${t("ui-word.board")}"]`,
  );

/** A picker's parts, found by their order around its card. */
export function boardParts(card: HTMLElement) {
  const board = card.parentElement!;
  const [
    attackHalf,
    playersHalf,
    diagonal,
    headline,
    who,
    ,
    caption,
    list,
    band,
    bandWord,
    // The turn time and Cancelar, each only on some screens
    ...extras
  ] = board.children;
  return {
    board,
    card,
    attackHalf,
    playersHalf,
    diagonal,
    headline,
    who,
    caption,
    /** The player rows, or the target's cards and the line under them. */
    rows: [...(list?.firstElementChild?.children ?? [])],
    band,
    bandWord,
    extras,
  };
}

export type BoardParts = ReturnType<typeof boardParts>;

/** Where the halves and the diagonal are when the stage shows: past its sides. */
export const APART = {
  attackHalf: {
    clipPath: "polygon(0px 0px, -260px 0px, -420px 784px, 0px 784px)",
  },
  playersHalf: {
    clipPath: "polygon(2180px 0px, 1920px 0px, 1920px 784px, 2020px 784px)",
  },
  diagonal: { translate: "-1300px 0px" },
} satisfies Record<string, Keyframe>;

/** Puts the band's word, at rest in `band`, over the stage's, in `stage`. */
export const overStage = (band: Box, stage: Box): Keyframe => ({
  translate: `${stage.x + stage.w / 2 - band.x - band.w / 2}px ${stage.y + stage.h / 2 - band.y - band.h / 2}px`,
  scale: String(stage.w / band.w),
  opacity: 1,
});

/**
 * The board comes in over the stage: the played card flies to the centre, the
 * halves meet behind it and the stage's word becomes the band's. The moves of
 * `opening` in the design's animations. `from` is where the card and the word
 * are on the stage. A lone first keyframe ends at the part's own value.
 */
export function closeBoard(
  play: ReturnType<typeof timeline>["play"],
  parts: BoardParts,
  layer: HTMLElement,
  from: { card: Box; word: Box },
) {
  const { card, bandWord } = parts;
  // Measured before the first move
  const rest = home(card, layer);
  const tilt = getComputedStyle(card).rotate;
  const word = wordIn(bandWord);
  const wordBox = word && toLayer(word, layer);
  const comeIn = (
    el: Element | undefined,
    start: Keyframe,
    at: number,
    duration: number,
    easing: string,
  ) => play(el, [{ ...start, offset: 0 }], at, duration, easing);

  shadowIn(play, card, 0);
  track(play, card, place(rest, from.card.x, from.card.y, from.card.w / 186), [
    [0, FLY_UP, place(rest, 754, 130, 2.2, -3), out],
    [CARD_AT, CARD, { translate: "0 0", scale: 1, rotate: tilt }, io],
  ]);
  for (const part of ["attackHalf", "playersHalf", "diagonal"] as const)
    comeIn(parts[part], APART[part], HALVES_AT, HALVES, io);
  comeIn(parts.band, { opacity: 0 }, BAND_AT, BAND, io);
  if (wordBox)
    comeIn(bandWord, overStage(wordBox, from.word), WORD_AT, WORD, io);
  for (const part of [
    parts.headline,
    parts.who,
    parts.caption,
    ...parts.rows,
    ...parts.extras,
  ])
    comeIn(part, { opacity: 0 }, CLOSED_AT, JUMP, "linear");
}
