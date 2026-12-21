import { HostControls } from "../../../components/HostControls/HostControls";
import { LastPlaceCards } from "../../../components/LastPlaceCards/LastPlaceCards";
import {
  shownCards,
  type ShownCard,
} from "../../../components/LastPlaceCards/shownCards";
import { useRevealing } from "../../../hooks/useRevealing";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** The last-place cards over the round's results, until Continuar. */
function Held({
  view,
  dispatch,
  cards,
  revealing,
}: MomentProps & { cards: ShownCard[]; revealing: boolean }) {
  // Only the layers above this one: `isCovered` also counts this one.
  const covered =
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek");
  // Works under the host's pause: the round then starts paused (owner decision 132).
  const next = () => dispatch({ type: "closeLastPlaceCards" });
  useShortcuts(covered || revealing ? {} : { Enter: next }, { capture: true });

  return (
    <div className="fixed inset-0 z-10" inert={covered}>
      <SingleStage
        view={view}
        inert={covered}
        overlay={
          !revealing && (
            <LastPlaceCards
              cards={cards}
              layout="stage"
              onOpenCard={({ at }) =>
                dispatch({ type: "openCardDetails", details: at })
              }
            />
          )
        }
        controls={
          <HostControls
            tone="gold"
            actions={[
              {
                label: t("ui-host-controls.resume"),
                keys: [t("ui-host-controls.keyEnter")],
                shortcut: "Enter",
                tone: "gold",
                disabled: revealing,
                onClick: next,
              },
              undoAction(view, dispatch),
            ]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        }
      />
    </div>
  );
}

const LastPlaceCardsMoment: Moment = (props) => {
  // Before the return: it must be mounted when the cards arrive.
  const revealing = useRevealing(props.view);
  const cards = shownCards(props.view);
  return cards ? <Held {...props} cards={cards} revealing={revealing} /> : null;
};

export default LastPlaceCardsMoment;
