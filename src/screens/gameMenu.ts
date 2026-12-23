import { config, tickSeconds } from "../engine/config";
import { nameIsFree } from "../engine/names";
import type { HostView } from "../engine/types";
import type { Dispatch } from "../storage/useGame";

/** Decision 7: players join only at a round end, never in the shop. */
function addBlocked(view: HostView) {
  if (view.phase.kind === "podium") return "podium";
  if (view.phase.kind === "shop") return "shop";
  if (view.phase.kind !== "roundEnd") return "midRound";
  // getting-cards.md: a shown or waiting card holds the join too.
  if (view.pendingCards.length > 0 || view.lastPlaceCards !== null)
    return "card";
  return view.players.length >= config.maxPlayers ? "full" : undefined;
}

/** The `GameMenu` props that both screens share. */
export function gameMenuProps(view: HostView, dispatch: Dispatch) {
  // The engine refuses to remove a player or end the game here.
  const over = view.phase.kind === "podium";
  const paused = view.pauseReasons.includes("manual");
  return {
    players: view.players,
    currentPlayer: view.turn?.player ?? null,
    canRemove: !over && view.players.length > config.minPlayers,
    addBlocked: addBlocked(view),
    isNameFree: (name: string) => nameIsFree(view.players, name),
    screenMode: view.settings.screenMode,
    paused,
    // Nothing runs at a round end or the podium.
    onTogglePause:
      over || view.phase.kind === "roundEnd"
        ? undefined
        : () =>
            dispatch({ type: "setPause", reason: "manual", paused: !paused }),
    tickSeconds: tickSeconds(view.settings),
    onTickSeconds: (seconds: number) =>
      dispatch({ type: "setTickSeconds", seconds }),
    onRemove: (player: string) => dispatch({ type: "playerLeaves", player }),
    onAddPlayer: (name: string) => dispatch({ type: "playerJoins", name }),
    // toPodium clears every pause reason, the menu's included.
    onEndGame: over ? undefined : () => dispatch({ type: "endGame" }),
    onClose: () =>
      dispatch({ type: "setPause", reason: "menu", paused: false }),
  } as const;
}
