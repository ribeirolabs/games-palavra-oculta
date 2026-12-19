import { Alphabet } from "../../../components/Alphabet/Alphabet";
import { stage } from "../../../components/Stage/variants";
import { footer } from "../../../components/StageFooter/variants";
import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { StagePick } from "../../../components/XRayPick/XRayPick";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";

/** tv-banned-letter: the host picks in the admin; the TV shows the word and the alphabet as the stage draws them. */
const BannedLetter: Moment<PublicView> = ({ view }) => {
  const now = useNow();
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
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
          />
        }
      />
      {/* A copy of the footer's alphabet, over it and above the veil. */}
      <div className={stage().footer()}>
        <div className={footer().place()}>
          <div className={footer().alphabet()}>
            <Alphabet letters={view.letters} />
          </div>
        </div>
      </div>
    </>
  );
};

export default BannedLetter;
