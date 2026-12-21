import { closedTilePoints } from "../../engine/letterWorth";
import type { Letter, PublicView } from "../../engine/types";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { stage } from "../Stage/variants";
import { footer } from "../StageFooter/variants";
import { WordBoard } from "../WordBoard/WordBoard";
import { StagePick, type StagePickProps } from "../XRayPick/XRayPick";

export interface LetterPickProps {
  /** Nothing is drawn unless its phase is `choosingLetter`. */
  view: PublicView;
  now: number;
  /** As in `StagePick`. */
  cancel?: StagePickProps["cancel"];
  /** The alphabet's look while the host picks here. Missing: as the stage draws it. */
  pick?: "open" | "paused";
  /** Makes the free letters buttons. */
  onLetter?: (letter: Letter) => void;
  /** The paused look of the word. */
  dimmed?: boolean;
}

/** Banned Letter's pick on the stage's `overlay`, also drawn by anim-ban-letter: the question, with the word and the alphabet above the veil. */
export function LetterPick({
  view,
  now,
  cancel,
  pick,
  onLetter,
  dimmed,
}: LetterPickProps) {
  const { phase } = view;
  if (phase.kind !== "choosingLetter") return null;
  return (
    <>
      <StagePick
        card={phase.play.card}
        question={t("wire-card-letter.question")}
        playerName={
          view.players.find((p) => p.id === phase.play.player)?.name ?? ""
        }
        turnTimer={view.turnTimer}
        now={now}
        cancel={cancel}
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            dimmed={dimmed}
            points={closedTilePoints(view)}
          />
        }
      />
      {/* A copy of the footer's alphabet, over it and above the veil. */}
      <div className={stage().footer()}>
        <div className={footer().place()}>
          <div data-part="pick-lit" className={footer().alphabet()}>
            <Alphabet
              letters={view.letters}
              pick={pick}
              onLetter={onLetter}
              buttonLabel={(letter) => t("wire-card-letter.ban", { letter })}
            />
          </div>
        </div>
      </div>
    </>
  );
}
