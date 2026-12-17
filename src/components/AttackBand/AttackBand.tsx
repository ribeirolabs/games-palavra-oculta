import type { ReactNode } from "react";

import { WordBoard } from "../WordBoard/WordBoard";

export interface AttackBandProps {
  /** `view.tiles` and `view.prizePosition`. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Each screen's turn time and buttons, placed in the 1920×1080 frame. */
  children?: ReactNode;
}

// The band word is drawn at 0.6 of the stage size, 855 px wide at most.
const BAND_WORD_WIDTH = 1418;

/** The word band under the `tv-attack` boards. Placed in a 1920×1080 `relative` frame. */
export function AttackBand({
  tiles,
  prizePosition,
  children,
}: AttackBandProps) {
  return (
    <>
      <div className="absolute inset-x-0 top-[784px] h-[296px] border-t-8 border-iron-605 bg-linear-to-b/srgb from-iron-805 to-iron-895" />
      <div className="absolute inset-x-0 top-[826px] flex h-[202px] items-center justify-center opacity-80">
        <div className="[zoom:.6]">
          <WordBoard
            look="stage"
            tiles={tiles}
            prizePosition={prizePosition}
            maxWidth={BAND_WORD_WIDTH}
          />
        </div>
      </div>
      {children}
    </>
  );
}
