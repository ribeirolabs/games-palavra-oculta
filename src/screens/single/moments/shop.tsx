import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import { optionName } from "../../../components/Shop/optionName";
import { Shop } from "../../../components/Shop/Shop";
import { RestingNotice } from "../../tv/moments/shop";
import { config } from "../../../engine/config";
import type { Phase, ShopOption } from "../../../engine/types";
import { useRevealing } from "../../../hooks/useRevealing";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { PausedLine } from "../PausedLine";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

type ShopPhase = Extract<Phase, { kind: "shop" }>;

const options = ["defense", "common", "uncommon", "rare"] as const;

/** The shopping round over the stage: the buyer's options, then which card leaves with a full hand. Esc skips. */
const ShopMoment: Moment = (props) => {
  // Before the return: it must be mounted when the scene starts.
  const revealing = useRevealing(props.view);
  return props.view.phase.kind === "shop" ? (
    <Buyer {...props} phase={props.view.phase} revealing={revealing} />
  ) : null;
};

export default ShopMoment;

function Buyer({
  view,
  dispatch,
  onCardClick,
  phase,
  revealing,
}: MomentProps & { phase: ShopPhase; revealing: boolean }) {
  const now = useNow();
  const covered = isCovered(view);
  // The engine refuses shop choices under the host's pause.
  const paused = view.pauseReasons.includes("manual");
  // While the TV still plays the last scene, nothing is chosen.
  const locked = paused || revealing;
  const player = view.players.find((p) => p.id === phase.order[phase.index]);
  const full = (player?.hand.length ?? 0) >= config.handSize;
  const option = full ? phase.option : null;

  const choose = (o: ShopOption) => {
    dispatch({ type: "shopChoose", option: o });
    if (!full) dispatch({ type: "shopBuy" });
  };
  const discard = (i: number) => dispatch({ type: "shopBuy", discard: i });
  const back = () => dispatch({ type: "shopChoose", option: null });
  const skip = () => dispatch({ type: "shopSkip" });
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });
  const notice = phase.nobodyCanBuy === true;
  // Both wait for Continuar, which the host's pause doesn't stop.
  const waits = notice || phase.bought !== undefined;
  const goOn = () =>
    dispatch({ type: notice ? "closeNobodyCanBuy" : "shopContinue" });
  useShortcuts(
    covered || waits
      ? {}
      : paused
        ? { Space: resume }
        : locked
          ? {}
          : { Escape: skip },
    { capture: true },
  );

  const skipAction: HostAction = {
    label: t("ui-shop.skip"),
    keys: [t("ui-host-controls.keyEsc")],
    shortcut: "Escape",
    tone: "neutral",
    disabled: locked,
    onClick: skip,
  };
  const menu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });

  return (
    <div className="fixed inset-0" inert={covered}>
      <SingleStage
        view={view}
        inert={covered}
        overlay={
          notice
            ? !revealing && <RestingNotice />
            : player && (
                <Shop
                  player={player}
                  prices={view.settings.shopPrices}
                  option={option}
                  bought={phase.bought}
                  timer={view.countdown}
                  now={now}
                  onChoose={locked || waits ? undefined : choose}
                  onDiscard={locked ? undefined : discard}
                  onBack={locked ? undefined : back}
                  onSkip={
                    phase.bought
                      ? revealing
                        ? undefined
                        : goOn
                      : locked
                        ? undefined
                        : skip
                  }
                  onOpenCard={(i) => onCardClick?.(player.id, i)}
                />
              )
        }
        controls={
          // Continuar has no key.
          waits ? (
            <HostControls
              actions={[
                {
                  label: t("shop-leave-rules.continue"),
                  tone: "gold",
                  // Not while the TV still plays the last scene.
                  disabled: revealing,
                  onClick: goOn,
                },
                ...(notice ? [] : [undoAction(view, dispatch)]),
              ]}
              onMenu={menu}
            />
          ) : paused ? (
            <PausedLine view={view} dispatch={dispatch} />
          ) : (
            <HostControls
              status={
                option === null ? undefined : { text: t("ui-shop.whichLeaves") }
              }
              actions={[
                ...(option === null
                  ? options.map((o): HostAction => ({
                      label: optionName(o),
                      disabled:
                        locked ||
                        !player ||
                        view.settings.shopPrices[o] > player.score,
                      onClick: () => choose(o),
                    }))
                  : [
                      {
                        label: t("ui-shop.back"),
                        disabled: locked,
                        onClick: back,
                      },
                    ]),
                skipAction,
                undoAction(view, dispatch),
              ]}
              onMenu={menu}
            />
          )
        }
      />
    </div>
  );
}
