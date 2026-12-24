import { AdminShop } from "../../../components/AdminChoice/AdminChoice";
import { AdminMoment } from "../../../components/AdminMoment/AdminMoment";
import { adminButton } from "../../../components/AdminMoment/variants";
import { optionName } from "../../../components/Shop/optionName";
import { config } from "../../../engine/config";
import { heldByHost } from "../../../engine/reduce";
import type { Phase } from "../../../engine/types";
import { useRevealing } from "../../../hooks/useRevealing";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

type ShopPhase = Extract<Phase, { kind: "shop" }>;

/** "Nina quer comprar?" in the center, locked while the TV still plays the last scene. Clicks only: no keys (screens.md, Admin keyboard). */
const ShopMoment: Moment = (props) => {
  // Before the return: it must be mounted when the scene starts.
  const revealing = useRevealing(props.view);
  const { view } = props;
  // Open card details and a waiting card take the center, as in the turn.
  if (
    view.phase.kind !== "shop" ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;
  const { phase } = view;
  const { bought } = phase;
  const buyer =
    bought && view.players.find((p) => p.id === phase.order[phase.index]);
  if (phase.nobodyCanBuy || buyer) {
    // The TV carries the notice, or the bought card in the hand: here only Continuar, which the host's pause doesn't stop, once the TV's scene ends.
    const title = t("ui-admin-choice.shopTitle", { n: view.roundNumber + 1 });
    return (
      <AdminMoment
        label={title}
        timer={null}
        now={0}
        title={
          buyer
            ? t("ui-shop.bought", {
                name: buyer.name,
                option: optionName(bought),
              })
            : title
        }
        subtitle={
          !buyer
            ? t("shop-leave-rules.nobodyCanBuy")
            : buyer.score === 1
              ? t("ui-admin-choice.hasOnePoint")
              : t("ui-admin-choice.hasPoints", { n: buyer.score })
        }
        actions={
          // ResumeButton's look, disabled while the TV still plays the last scene.
          <button
            type="button"
            disabled={revealing}
            onClick={() =>
              props.dispatch({
                type: buyer ? "shopContinue" : "closeNobodyCanBuy",
              })
            }
            className={adminButton({ disabled: revealing })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M7 4l13 8-13 8z" fill="currentColor" />
            </svg>
            <span>{t("ui-host-controls.resume")}</span>
          </button>
        }
      >
        {null}
      </AdminMoment>
    );
  }
  return <Buyer {...props} phase={phase} revealing={revealing} />;
};

export default ShopMoment;

function Buyer({
  view,
  dispatch,
  phase,
  revealing,
}: MomentProps & { phase: ShopPhase; revealing: boolean }) {
  const now = useNow();
  const player = view.players.find((p) => p.id === phase.order[phase.index]);
  if (!player) return null;
  const full = player.hand.length >= config.handSize;
  const { pauseReasons } = view;
  // The engine refuses shop choices under the host's pause, the menu and the peek.
  const locked = revealing || pauseReasons.some((r) => heldByHost.includes(r));
  const resume = pauseReasons.includes("manual")
    ? () => dispatch({ type: "setPause", reason: "manual", paused: false })
    : undefined;

  return (
    <AdminShop
      player={player}
      prices={view.settings.shopPrices}
      option={full ? phase.option : null}
      timer={view.countdown}
      now={now}
      nextRound={view.roundNumber + 1}
      locked={locked}
      onChoose={(option) => {
        dispatch({ type: "shopChoose", option });
        if (!full) dispatch({ type: "shopBuy" });
      }}
      onDiscard={(discard) => dispatch({ type: "shopBuy", discard })}
      onBack={() => dispatch({ type: "shopChoose", option: null })}
      onSkip={() => dispatch({ type: "shopSkip" })}
      onResume={resume}
    />
  );
}
