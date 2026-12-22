import { HostControls } from "../../../components/HostControls/HostControls";
import { Shop } from "../../../components/Shop/Shop";
import { Stage } from "../../../components/Stage/Stage";
import type { Phase } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

type ShopPhase = Extract<Phase, { kind: "shop" }>;

/** Plain fallback until `wire-shop`: no buying, only Pular; the timer skips too. */
function ShopFallback({
  view,
  dispatch,
  phase,
}: MomentProps & { phase: ShopPhase }) {
  const now = useNow();
  const covered =
    view.pendingCards.length > 0 ||
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu");
  // The "nobody can buy" notice has no shopper: Pular stands in for its Continuar.
  const skip = () =>
    dispatch({ type: phase.nobodyCanBuy ? "closeNobodyCanBuy" : "shopSkip" });
  useShortcuts(covered ? {} : { Escape: skip }, { capture: true });
  const player = view.players.find((p) => p.id === phase.order[phase.index]);

  return (
    <div className="fixed inset-0" inert={covered}>
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
        overlay={
          player && (
            <Shop
              player={player}
              prices={view.settings.shopPrices}
              option={phase.option}
              timer={view.countdown}
              now={now}
              onSkip={skip}
            />
          )
        }
        controls={
          <HostControls
            actions={[
              {
                label: t("ui-shop.skip"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                onClick: skip,
              },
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

const ShopMoment: Moment = (props) =>
  props.view.phase.kind === "shop" ? (
    <ShopFallback {...props} phase={props.view.phase} />
  ) : null;

export default ShopMoment;
