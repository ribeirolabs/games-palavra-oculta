import { Podium } from "../../../components/Podium/Podium";
import type { PublicView } from "../../../engine/types";
import type { Moment } from "../../moment";

/** The final places. No wrapper: the stage paints stone to a wide window's sides only for a direct child. */
const PodiumMoment: Moment<PublicView> = ({ view }) =>
  view.phase.kind === "podium" ? <Podium players={view.players} /> : null;

export default PodiumMoment;
