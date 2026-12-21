import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";
import { pickCancel } from "../../pickCancel";

/** tv-attack, top frame: the attacker picks a target in the admin; the TV only shows the list. */
const Target: Moment<PublicView> = ({ view }) => {
  const now = useNow();
  const { phase } = view;
  if (phase.kind !== "choosingTarget") return null;
  return (
    <TargetPicker
      layout="stage"
      card={phase.play.card}
      chooser={phase.play.player}
      players={view.players}
      nextPlayer={view.nextPlayer}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
      cancelWindow={pickCancel(view, now).window}
      now={now}
    />
  );
};

export default Target;
