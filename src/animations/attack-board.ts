import { t } from "../i18n";
import {
  BAND,
  BAND_AT,
  CAPTION_AT,
  CARD,
  CARD_AT,
  EXTRAS_AT,
  HALVES,
  HALVES_AT,
  HEADLINE_AT,
  ROW,
  ROW_STEP,
  ROWS_AT,
  TEXT,
  WHO_AT,
  WORD,
  WORD_AT,
} from "./anim-attack-open.timing";
import {
  BAND as OPEN_BAND,
  BAND_AT as OPEN_BAND_AT,
  FADE as OPEN_FADE,
  HALVES as OPEN_HALVES,
  WORD as OPEN_WORD,
} from "./anim-cancel-play.timing";
import { FLY_UP } from "./anim-card-play.timing";
import {
  ease,
  home,
  place,
  shadowIn,
  toLayer,
  track,
  type Box,
  type timeline,
} from "./motion";

const { out, io, inn } = ease;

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

/** Where the played card stops first, from its well: `place()`'s x, y, size and tilt. */
export const BOARD_TOP = [754, 130, 2.2, -3] as const;

/**
 * The board comes in over the stage: the played card flies to the centre, the
 * halves meet behind it, the stage's word becomes the band's, and the texts and
 * the rows follow. The moves of `opening` in the design's animations. `from` is where the card and the word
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
  // Their list is zoomed to fit, and their translate with it.
  const [first] = parts.rows;
  const zoom =
    first instanceof HTMLElement
      ? toLayer(first, layer).w / first.offsetWidth
      : 1;
  const comeIn = (
    el: Element | undefined,
    start: Keyframe,
    at: number,
    duration: number,
    easing: string,
  ) => play(el, [{ ...start, offset: 0 }], at, duration, easing);

  shadowIn(play, card, 0);
  track(play, card, place(rest, from.card.x, from.card.y, from.card.w / 186), [
    [0, FLY_UP, place(rest, ...BOARD_TOP), out],
    [CARD_AT, CARD, { translate: "0 0", scale: 1, rotate: tilt }, io],
  ]);
  for (const part of ["attackHalf", "playersHalf", "diagonal"] as const)
    comeIn(parts[part], APART[part], HALVES_AT, HALVES, io);
  comeIn(parts.band, { opacity: 0 }, BAND_AT, BAND, io);
  if (wordBox)
    comeIn(bandWord, overStage(wordBox, from.word), WORD_AT, WORD, io);
  comeIn(
    parts.headline,
    { opacity: 0, translate: "-90px 0px" },
    HEADLINE_AT,
    TEXT,
    out,
  );
  comeIn(parts.who, { opacity: 0, translate: "90px 0px" }, WHO_AT, TEXT, out);
  for (const part of parts.extras)
    comeIn(part, { opacity: 0 }, EXTRAS_AT, TEXT, out);
  parts.rows.forEach((row, i) =>
    comeIn(
      row,
      { opacity: 0, translate: `${160 / zoom}px 0px` },
      ROWS_AT + ROW_STEP * i,
      ROW,
      out,
    ),
  );
  comeIn(
    parts.caption,
    { opacity: 0, translate: "0px 24px" },
    CAPTION_AT,
    TEXT,
    out,
  );
}

/** Where its moves have `el` now, for another move to start from there. */
export function now(el: Element): Keyframe {
  const { clipPath, translate, scale, rotate, opacity, boxShadow } =
    getComputedStyle(el);
  return { clipPath, translate, scale, rotate, opacity, boxShadow };
}

/** `now()` of each part. Read it before stopping the moves. */
export const partsNow = ({ board, rows, extras, ...parts }: BoardParts) =>
  new Map(
    [board, ...rows, ...extras, ...Object.values(parts)].flatMap((el) =>
      el ? [[el, now(el)] as const] : [],
    ),
  );

/**
 * The board opens, as a duel ends in anim-attack-defend, and the band's word
 * becomes the stage's. Every part starts from its value in `values`.
 */
export function openBoard(
  play: ReturnType<typeof timeline>["play"],
  hide: (el: Element | null) => void,
  stageWord: HTMLElement,
  layer: HTMLElement,
  parts: BoardParts,
  values: ReturnType<typeof partsNow>,
) {
  const bandWord = wordIn(parts.bandWord);
  if (!bandWord) return;
  parts.board.style.background = "none";
  const go = (
    el: Element | undefined,
    to: Keyframe,
    at: number,
    duration: number,
    easing: string,
  ) => {
    const from = el && values.get(el);
    play(el, [{ ...from }, { ...from, ...to }], at, duration, easing);
  };
  // Measured before the first move
  const risen = overStage(toLayer(bandWord, layer), toLayer(stageWord, layer));
  for (const part of ["attackHalf", "playersHalf", "diagonal"] as const)
    go(parts[part], APART[part], 0, OPEN_HALVES, io);
  for (const part of [
    parts.headline,
    parts.who,
    parts.caption,
    ...parts.rows,
    ...parts.extras,
  ])
    go(part, { opacity: 0 }, 0, OPEN_FADE, inn);
  go(parts.band, { opacity: 0 }, OPEN_BAND_AT, OPEN_BAND, io);
  // The stage's word waits for the band's
  go(parts.bandWord, risen, 0, OPEN_WORD, io);
  // Its slot, so a word guess opened at once waits too
  hide(stageWord.parentElement);
}

/**
 * Card Steal's pick comes in as a duel ends, at `e`: the halves meet again from
 * where the hit pushed them, then the texts and the target's cards. "Qual carta
 * de Davi?" in the design's "Roubo de carta".
 */
export function openPick(
  play: ReturnType<typeof timeline>["play"],
  parts: BoardParts,
  e: number,
) {
  // 1600 px at the top, as anim-attack-defend leaves the duel
  const pushed = {
    attackHalf: {
      clipPath: "polygon(0px 0px, 1600px 0px, 1440px 784px, 0px 784px)",
    },
    playersHalf: {
      clipPath: "polygon(1600px 0px, 1920px 0px, 1920px 784px, 1440px 784px)",
    },
    diagonal: { translate: "560px 0px" },
  };
  const comeIn = (
    el: Element | undefined,
    start: Keyframe,
    at: number,
    duration = TEXT,
    easing = out,
  ) => play(el, [{ ...start, offset: 0 }], e + at, duration, easing);
  for (const part of ["attackHalf", "playersHalf", "diagonal"] as const)
    comeIn(parts[part], pushed[part], 0, OPEN_HALVES, io);
  comeIn(parts.headline, { opacity: 0, translate: "-90px 0px" }, 0.2);
  comeIn(parts.who, { opacity: 0, translate: "90px 0px" }, 0.25);
  comeIn(parts.caption, { opacity: 0, translate: "0px 20px" }, 0.4);
  for (const part of parts.extras) comeIn(part, { opacity: 0 }, 0.3);
  // The first row holds the cards, each with its label.
  [...(parts.rows[0]?.children ?? [])].forEach((slot, i) =>
    comeIn(
      slot,
      { opacity: 0, translate: "160px 0px" },
      0.35 + ROW_STEP * i,
      ROW,
    ),
  );
}
