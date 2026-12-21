import { IncomingCard } from "../../../components/IncomingCard/IncomingCard";
import type { PublicView } from "../../../engine/types";
import { isHeldStreakCard } from "../../../engine/view";
import { useRevealing } from "../../../hooks/useRevealing";
import type { Moment } from "../../moment";

/** A held streak card or the full-hand choice, for the room to read: the host chooses in the admin. */
const IncomingCardMoment: Moment<PublicView> = ({ view }) => {
  // Before the return: it must be mounted when the card arrives.
  const revealing = useRevealing(view);
  const pending = view.pendingCards[0];
  if (!pending || revealing) return null;
  const player = view.players.find((p) => p.id === pending.player);
  return (
    <div className="absolute inset-0 z-10">
      <IncomingCard
        step={isHeldStreakCard(pending, view.players) ? "reveal" : "choose"}
        playerName={player?.name ?? pending.player}
        card={pending.card}
        source={pending.source}
        hand={player?.hand ?? []}
      />
    </div>
  );
};

export default IncomingCardMoment;
