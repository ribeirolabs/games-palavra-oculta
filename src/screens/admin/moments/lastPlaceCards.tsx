import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { adminButton } from "../../../components/AdminMoment/variants";
import { LastPlaceCards } from "../../../components/LastPlaceCards/LastPlaceCards";
import { shownCards } from "../../../components/LastPlaceCards/shownCards";
import { useRevealing } from "../../../hooks/useRevealing";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";

/** host-panel-last-place-card: who got which card, with Continuar where Próxima rodada was. Clicks only: no keys (screens.md, Admin keyboard). */
const LastPlaceCardsMoment: Moment = ({ view, dispatch }) => {
  // Before the return: it must be mounted when the cards arrive.
  const revealing = useRevealing(view);
  const cards = shownCards(view);
  // Open card details take the center, as in the turn.
  if (!cards || view.cardDetails !== null) return null;

  const tie = cards.length > 1;
  // Not under the host's pause: the round then starts paused (owner decision 132).
  const disabled =
    revealing ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek");

  return (
    <AdminMoment
      timer={null}
      now={0}
      title={
        tie ? (
          t("fix-last-place-card-wait.titleTie")
        ) : (
          <NamedText
            text={t("ui-incoming-card.earned")}
            name={cards[0]?.name ?? ""}
          />
        )
      }
      subtitle={
        tie
          ? t("fix-last-place-card-wait.tied", {
              names: new Intl.ListFormat("pt-BR").format(
                cards.map((c) => c.name),
              ),
            })
          : t("ui-incoming-card.lastPlace")
      }
    >
      {/* Stays while the list scrolls under it: the same stone, in line with the screen's. */}
      <div className="sticky top-0 z-10 -mt-1.5 texture-stone bg-fixed pt-3 pb-5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => dispatch({ type: "closeLastPlaceCards" })}
          className={adminButton({ size: "wide", tone: "gold", disabled })}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="fill-current">
            <path d="M7 4l13 8-13 8z" />
          </svg>
          {t("ui-host-controls.resume")}
        </button>
      </div>
      <LastPlaceCards
        cards={cards}
        layout="admin"
        onOpenCard={({ at }) =>
          dispatch({ type: "openCardDetails", details: at })
        }
      />
    </AdminMoment>
  );
};

export default LastPlaceCardsMoment;
