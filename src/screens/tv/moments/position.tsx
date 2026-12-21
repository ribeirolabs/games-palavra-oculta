import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { StagePick } from "../../../components/XRayPick/XRayPick";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { pickCancel } from "../../pickCancel";

/** tv-x-ray-position: the host picks in the admin; the TV shows the word as the stage draws it. */
const Position: Moment<PublicView> = ({ view }) => {
  const now = useNow();
  const { phase } = view;
  if (phase.kind !== "choosingPosition") return null;
  return (
    <StagePick
      card={phase.play.card}
      question={t("ui-x-ray-pick.question")}
      playerName={
        view.players.find((p) => p.id === phase.play.player)?.name ?? ""
      }
      turnTimer={view.turnTimer}
      now={now}
      cancel={{ window: pickCancel(view, now).window }}
      word={
        <WordBoard
          look="stage"
          tiles={view.tiles}
          prizePosition={view.prizePosition}
        />
      }
    />
  );
};

export default Position;
