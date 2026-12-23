import { AdminDiscard } from "../../../components/AdminChoice/AdminChoice";
import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { adminButton } from "../../../components/AdminMoment/variants";
import { LastPlaceCards } from "../../../components/LastPlaceCards/LastPlaceCards";
import { heldByHost } from "../../../engine/reduce";
import { isHeldCard } from "../../../engine/view";
import { useRevealing } from "../../../hooks/useRevealing";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";

/** A held streak or prize card with Continuar, or "Qual carta sai?", in the center. Until the TV's reveal ends it only says who earned a card, not which. Clicks only: no keys (screens.md, Admin keyboard). */
const IncomingCard: Moment = ({ view, dispatch }) => {
  // Before the return: it must be mounted when the card arrives.
  const revealing = useRevealing(view);
  const pending = view.pendingCards[0];
  // Open card details take the center, as in the turn.
  if (!pending || view.cardDetails !== null) return null;

  const { pauseReasons } = view;
  const player = view.players.find((p) => p.id === pending.player);

  const locked = revealing || pauseReasons.some((r) => heldByHost.includes(r));
  const resolve = (discard: number | "new") =>
    dispatch({ type: "resolveIncomingCard", pending: pending.id, discard });
  const resume = pauseReasons.includes("manual")
    ? () => dispatch({ type: "setPause", reason: "manual", paused: false })
    : undefined;
  const openCard = () =>
    dispatch({
      type: "openCardDetails",
      details: { kind: "pending", id: pending.id },
    });
  const name = player?.name ?? pending.player;
  const hand = player?.hand ?? [];

  const held = isHeldCard(pending, view.players);
  if (held || revealing)
    return (
      <AdminMoment
        timer={null}
        now={0}
        title={<NamedText text={t("ui-incoming-card.earned")} name={name} />}
        subtitle={t(
          pending.source === "prize"
            ? "ui-incoming-card.prize"
            : pending.source === "lastPlace"
              ? "ui-incoming-card.lastPlace"
              : "ui-incoming-card.streak",
        )}
      >
        {/* Under the host's pause the engine refuses Continuar: resume first. */}
        {held && (
          <button
            type="button"
            disabled={revealing || (locked && !resume)}
            onClick={resume ?? (() => resolve(hand.length))}
            className={`mt-1.5 ${adminButton({ size: "wide", tone: "gold", disabled: revealing || (locked && !resume) })}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="fill-current"
            >
              <path d="M7 4l13 8-13 8z" />
            </svg>
            {t("ui-host-controls.resume")}
          </button>
        )}
        {!revealing && (
          <LastPlaceCards
            cards={[
              {
                player: pending.player,
                name,
                card: pending.card,
                at: { kind: "pending", id: pending.id },
              },
            ]}
            layout="admin"
            onOpenCard={openCard}
          />
        )}
      </AdminMoment>
    );

  return (
    <AdminDiscard
      playerName={name}
      card={pending.card}
      source={pending.source}
      hand={hand}
      locked={locked}
      onDiscard={resolve}
      onResume={resume}
      onOpenCard={openCard}
    />
  );
};

export default IncomingCard;
