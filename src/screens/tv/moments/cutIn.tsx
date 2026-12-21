import { slideOf } from "../../../animations/turn-slide.timing";
import { CutInTabs } from "../../../components/CutInTab/CutInTab";
import type { PublicView } from "../../../engine/types";
import type { Moment } from "../../moment";

/** tv-cut-in-guessing: "Está chutando" under the Cut In player. The offer stays off the TV. */
const CutIn: Moment<PublicView> = ({ view }) => {
  const { phase } = view;
  if (phase.kind !== "cutInGuess") return null;
  return (
    <CutInTabs
      look="guessing"
      players={view.players}
      current={view.turn?.player ?? null}
      slide={slideOf(view)}
      cutIn={[phase.player]}
    />
  );
};

export default CutIn;
