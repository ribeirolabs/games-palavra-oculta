import { StealPicker } from "../../../components/StealPicker/StealPicker";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";
import { pickCancel } from "../../pickCancel";
import { stealChoice } from "../../steal";

/** The host picks the card in the admin; the TV only shows the target's hand. */
const Steal: Moment<PublicView> = ({ view }) => {
  const now = useNow();
  const choice = stealChoice(view);
  if (!choice) return null;
  return (
    <StealPicker
      layout="stage"
      thief={choice.thief}
      target={choice.target}
      players={view.players}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
      cancelWindow={pickCancel(view, now).window}
      enter={view.lastActionType !== "chooseTarget"}
      now={now}
    />
  );
};

export default Steal;
