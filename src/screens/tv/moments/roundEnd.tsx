import type { PublicView } from "../../../engine/types";
import type { Moment } from "../../moment";
import { RoundResults } from "../../RoundResults";

/** The round's results. No z: the full-hand choice and the card details go above. */
const RoundEndMoment: Moment<PublicView> = ({ view }) => (
  <RoundResults view={view} />
);

export default RoundEndMoment;
