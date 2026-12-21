import { AfterMissPrompt } from "../../../components/AfterMissPrompt/AfterMissPrompt";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";

/** The pause after a miss: the host chooses in the admin; the TV only shows it. */
const AfterMiss: Moment<PublicView> = ({ view }) => {
  const now = useNow();
  const { phase, countdown } = view;
  if (phase.kind !== "afterMiss" || !countdown) return null;
  return (
    <AfterMissPrompt
      layout="stage"
      playerName={
        view.players.find((p) => p.id === phase.player)?.name ?? phase.player
      }
      cards={phase.cards}
      miss={
        phase.missed
          ? { kind: "letter", letter: phase.missed }
          : { kind: "guess" }
      }
      countdown={countdown}
      now={now}
    />
  );
};

export default AfterMiss;
