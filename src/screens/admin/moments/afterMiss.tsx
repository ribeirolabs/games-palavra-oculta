import { AfterMissPrompt } from "../../../components/AfterMissPrompt/AfterMissPrompt";
import { heldByHost } from "../../../engine/reduce";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";
import { AdminCenter } from "../AdminScreen";

/** host-panel, "Pausa depois de um erro": use the card or move on, also after zero. Clicks only: no keys (screens.md, Admin keyboard). */
const AfterMiss: Moment = ({ view, dispatch }) => {
  const now = useNow();
  const { phase, countdown } = view;
  // Open card details and a waiting card take the center, as in the turn.
  if (
    phase.kind !== "afterMiss" ||
    !countdown ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;

  const nameOf = (id: string | null) =>
    view.players.find((p) => p.id === id)?.name;

  return (
    <AdminCenter>
      {/* The engine refuses both choices under these pauses. */}
      <div inert={view.pauseReasons.some((r) => heldByHost.includes(r))}>
        <AfterMissPrompt
          layout="admin"
          playerName={nameOf(phase.player) ?? phase.player}
          cards={phase.cards}
          miss={
            phase.missed
              ? { kind: "letter", letter: phase.missed }
              : { kind: "guess" }
          }
          countdown={countdown}
          now={now}
          turnTimer={view.turnTimer}
          nextPlayerName={nameOf(view.nextPlayer) ?? null}
          onUse={(card) =>
            dispatch({ type: "playCard", player: phase.player, card })
          }
          onDecline={() => dispatch({ type: "declineAfterMiss" })}
        />
      </div>
    </AdminCenter>
  );
};

export default AfterMiss;
