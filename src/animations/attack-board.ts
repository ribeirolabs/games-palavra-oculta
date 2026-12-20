import { t } from "../i18n";
import { type Box } from "./motion";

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
