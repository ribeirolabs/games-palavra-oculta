import { AdminDiscard } from "../../../components/AdminChoice/AdminChoice";
import { adminTurn } from "../../../components/AdminTurn/variants";
import { heldByHost } from "../../../engine/reduce";
import { useRevealing } from "../../../hooks/useRevealing";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { AdminCenter } from "../AdminScreen";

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
    <AdminCenter>
      {/* Opaque, so a center moment that fails to hide can't show through. */}
      <div className="relative z-10 min-h-full bg-stone">
        {pauseReasons.includes("manual") && (
          <div className="flex pt-4.5 font-ui">
            <button
              type="button"
              onClick={() =>
                dispatch({ type: "setPause", reason: "manual", paused: false })
              }
              className={adminTurn().button()}
            >
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                className="block shrink-0 fill-current"
              >
                <path d="M7 4l13 8-13 8z" />
              </svg>
              {t("ui-admin-turn-controls.resume")}
            </button>
          </div>
        )}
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
          onOpenCard={() =>
            dispatch({
              type: "openCardDetails",
              details: { kind: "pending", id: pending.id },
            })
          }
        />
      </div>
    </AdminCenter>
  );
};

export default IncomingCard;
