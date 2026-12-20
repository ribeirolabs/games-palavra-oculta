import { LastPlaceCards } from "../../../components/LastPlaceCards/LastPlaceCards";
import { shownCards } from "../../../components/LastPlaceCards/shownCards";
import type { PublicView } from "../../../engine/types";
import { useRevealing } from "../../../hooks/useRevealing";
import type { Moment } from "../../moment";

/** The last-place cards, for the room to read: the host continues in the admin. */
const LastPlaceCardsMoment: Moment<PublicView> = ({ view }) => {
  // Before the return: it must be mounted when the cards arrive.
  const revealing = useRevealing(view);
  const cards = shownCards(view);
  if (!cards || revealing) return null;
  return (
    <div className="absolute inset-0 z-10">
      <LastPlaceCards cards={cards} layout="stage" />
    </div>
  );
};

export default LastPlaceCardsMoment;
