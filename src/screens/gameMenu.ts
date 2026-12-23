import type { MenuPlayer } from "../components/GameMenu/GameMenu";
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

/** Decision 229: why the menu can't mark each player away or back, and who can be removed. */
function menuPlayers(view: HostView): MenuPlayer[] {
  const { kind } = view.phase;
  const twoLeft =
    view.players.filter((p) => !p.away).length <= config.minPlayers;
  // A shown last-place card counts until Continuar, even once it is in the hand.
  const waiting = [...view.pendingCards, ...(view.lastPlaceCards ?? [])].map(
    (card) => card.player,
  );
  return view.players.map(({ id, name, away = false }) => {
    const awayBlocked = (): MenuPlayer["awayBlocked"] => {
      if (kind === "podium") return "podium";
      if (kind === "cutInGuess") return "cutIn";
      if (away) return undefined;
      if (twoLeft) return "twoLeft";
      return waiting.includes(id) ? "card" : undefined;
    };
    return {
      id,
      name,
      away,
      // Removing an away player leaves as many present.
      canRemove: kind !== "podium" && (away || !twoLeft),
      awayBlocked: awayBlocked(),
    };
  });
}

/** Decisions 230 and 236: a skip needs a word in play and no card waiting, as in the engine. */
function skipProps(view: HostView, dispatch: Dispatch) {
  if (view.turn === null) return { onSkipWord: undefined };
  // In list order, so it names the same player as the note under the list.
  const waiting = view.players.find((player) =>
    view.pendingCards.some((card) => card.player === player.id),
  );
  if (waiting) return { onSkipWord: undefined, skipWaitsFor: waiting.name };
  return {
    onSkipWord: () => {
      // The menu closes first: every action empties `events`, and the reveal needs the skip's.
      dispatch({ type: "setPause", reason: "menu", paused: false });
      dispatch({ type: "skipWord" });
    },
  };
}

/** The `GameMenu` props that both screens share. */
export function gameMenuProps(view: HostView, dispatch: Dispatch) {
  // The engine refuses to remove a player or end the game here.
  const over = view.phase.kind === "podium";
  const paused = view.pauseReasons.includes("manual");
  return {
    players: menuPlayers(view),
    currentPlayer: view.turn?.player ?? null,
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
    ...skipProps(view, dispatch),
    tickSeconds: tickSeconds(view.settings),
    onTickSeconds: (seconds: number) =>
      dispatch({ type: "setTickSeconds", seconds }),
    onRemove: (player: string) => dispatch({ type: "playerLeaves", player }),
    onAway: (player: string) => dispatch({ type: "playerAway", player }),
    onBack: (player: string) => dispatch({ type: "playerBack", player }),
    onAddPlayer: (name: string) => dispatch({ type: "playerJoins", name }),
    // toPodium clears every pause reason, the menu's included.
    onEndGame: over ? undefined : () => dispatch({ type: "endGame" }),
    onClose: () =>
      dispatch({ type: "setPause", reason: "menu", paused: false }),
  } as const;
}
