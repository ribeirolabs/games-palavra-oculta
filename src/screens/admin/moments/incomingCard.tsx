import { AdminDiscard } from "../../../components/AdminChoice/AdminChoice";
import { heldByHost } from "../../../engine/reduce";
import { useRevealing } from "../../../hooks/useRevealing";
import type { Moment } from "../../moment";

/** "Qual carta sai?" in the center, disabled until the TV's reveal ends. Clicks only: no keys (screens.md, Admin keyboard). */
const IncomingCard: Moment = ({ view, dispatch }) => {
  // Before the return: it must be mounted when the card arrives.
  const revealing = useRevealing(view);
  const pending = view.pendingCards[0];
  // Open card details take the center, as in the turn.
  if (!pending || view.cardDetails !== null) return null;

  const { pauseReasons } = view;
  const player = view.players.find((p) => p.id === pending.player);

  return (
    <AdminDiscard
      playerName={player?.name ?? pending.player}
      card={pending.card}
      source={pending.source}
      hand={player?.hand ?? []}
      locked={revealing || pauseReasons.some((r) => heldByHost.includes(r))}
      onDiscard={(discard) =>
        dispatch({
          type: "resolveIncomingCard",
          pending: pending.id,
          discard,
        })
      }
      onResume={
        pauseReasons.includes("manual")
          ? () =>
              dispatch({
                type: "setPause",
                reason: "manual",
                paused: false,
              })
          : undefined
      }
      onOpenCard={() =>
        dispatch({
          type: "openCardDetails",
          details: { kind: "pending", id: pending.id },
        })
      }
    />
  );
};

export default IncomingCard;
