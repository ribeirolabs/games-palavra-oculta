import { GameMenu } from "../../../components/GameMenu/GameMenu";
import { config } from "../../../engine/config";
import { nameIsFree } from "../../../engine/names";
import type { HostView } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

/** Decision 7: players join only at a round end, never in the shop. */
function addBlocked(view: HostView) {
  if (view.phase.kind === "shop") return "shop";
  if (view.phase.kind !== "roundEnd") return "midRound";
  return view.players.length >= config.maxPlayers ? "full" : undefined;
}

/** Plain fallback until `wire-game-menu`: no mode switch and no peek. */
function Menu({ view, dispatch }: MomentProps) {
  const close = () =>
    dispatch({ type: "setPause", reason: "menu", paused: false });
  useShortcuts({ Escape: close }, { capture: true });

  return (
    // Stops above the 90 px control line, as in single-screen.html.
    <div className="fixed top-0 right-0 bottom-22.5 z-30">
      <GameMenu
        players={view.players}
        currentPlayer={view.turn?.player ?? null}
        canRemove={view.players.length > config.minPlayers}
        addBlocked={addBlocked(view)}
        isNameFree={(name) => nameIsFree(view.players, name)}
        screenMode={view.settings.screenMode}
        // Decision 28: switching to split needs its warning first.
        switchBlocked={t("single-fallbacks.switchLater")}
        onRemove={(player) => dispatch({ type: "playerLeaves", player })}
        onAddPlayer={(name) => dispatch({ type: "playerJoins", name })}
        // toPodium clears every pause reason, the menu's included.
        onEndGame={() => dispatch({ type: "endGame" })}
        onClose={close}
      />
    </div>
  );
}

const MenuMoment: Moment = (props) =>
  props.view.pauseReasons.includes("menu") ? <Menu {...props} /> : null;

export default MenuMoment;
