import { CardDetails } from "../../../components/CardDetails/CardDetails";
import type { PublicView } from "../../../engine/types";
import type { Moment } from "../../moment";

/** The card the host opened, for the room to read. No close button: the TV is read-only. */
const CardDetailsMoment: Moment<PublicView> = ({ view }) => {
  const details = view.cardDetails;
  if (!details) return null;
  const owner = view.players.find((p) => p.id === details.owner);
  return (
    <div className="absolute inset-0 z-20">
      <CardDetails card={details.card} owner={owner?.name ?? details.owner} />
    </div>
  );
};

export default CardDetailsMoment;
