import { AdminPick, XRayRules } from "../../../components/XRayPick/XRayPick";
import { heldByHost } from "../../../engine/reduce";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { AdminCenter } from "../AdminScreen";

/** host-panel-x-ray-position: the host clicks a tile of the top word, which AdminScreen draws. Clicks only: no keys (screens.md, Admin keyboard). */
const Position: Moment = ({ view, dispatch }) => {
  const now = useNow();
  const { phase, pauseReasons } = view;
  if (phase.kind !== "choosingPosition") return null;

  const { card, player } = phase.play;
  const paused = pauseReasons.includes("manual");
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel =
    view.lastActionType === "playCard" &&
    !pauseReasons.some((r) => heldByHost.includes(r));

  return (
    <AdminCenter>
      <AdminPick
        card={card}
        title={t("ui-x-ray-pick.title", {
          card: t(`i18n-cards.${card}.name`),
        })}
        hint={t("ui-x-ray-pick.hint")}
        playerName={view.players.find((p) => p.id === player)?.name ?? ""}
        turnTimer={view.turnTimer}
        now={now}
        paused={paused}
        onCancel={canCancel ? () => dispatch({ type: "undo" }) : undefined}
        onResume={() =>
          dispatch({ type: "setPause", reason: "manual", paused: !paused })
        }
      >
        <XRayRules />
      </AdminPick>
    </AdminCenter>
  );
};

export default Position;
