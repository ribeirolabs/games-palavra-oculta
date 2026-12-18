import type { Meta, StoryObj } from "@storybook/react-vite";
import { useLiveQuery } from "dexie-react-hooks";
import { timeLeft } from "../engine/timer";
import type { CardId, HeldCard } from "../engine/types";
import { makePlayer, makeState } from "../fixtures";
import { useNow } from "../hooks/useTicker";
import { db, gameKey } from "./db";
import { useGame } from "./useGame";

const meta: Meta = { title: "Storage/Game record" };
export default meta;

// Developer labels, not game text. Open it in two tabs to see the sync.
function GameRecord() {
  const { state, dispatch } = useGame();
  const buttons: [string, () => unknown][] = [
    ["Write sample", () => db.game.put(makeState(), gameKey)],
    ["Open lobby", () => dispatch({ type: "openLobby" })],
    [
      "Add player",
      () =>
        dispatch({
          type: "addPlayer",
          name: "Jogador " + ((state?.players.length ?? 0) + 1),
        }),
    ],
    ["Clear", () => db.game.delete(gameKey)],
  ];
  return (
    <div className="flex flex-col gap-4 bg-stone p-4 text-iron-200">
      <div className="flex gap-2">
        {buttons.map(([label, onClick]) => (
          <button
            key={label}
            type="button"
            className="border border-iron-540 px-2"
            onClick={onClick}
          >
            {label}
          </button>
        ))}
      </div>
      {state === undefined ? (
        <p>loading</p>
      ) : state === null ? (
        <p>no record</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4">
          <dt>phase</dt>
          <dd>{state.phase.kind}</dd>
          <dt>players</dt>
          <dd>{state.players.map((p) => p.name).join(", ") || "none"}</dd>
          <dt>nextId</dt>
          <dd>{state.nextId}</dd>
          <dt>lastAction</dt>
          <dd>{state.lastAction?.type ?? "none"}</dd>
        </dl>
      )}
    </div>
  );
}

export const Record: StoryObj = { render: () => <GameRecord /> };

const held = (card: CardId, faceUp = true): HeldCard => ({
  card,
  faceUp,
  roundsLeft: null,
});

/** Ana to play, holding Block, Extra Life and X-Ray; Bruno has no defense, Carla a face-down Shield. */
const cardSample = () =>
  makeState({
    players: [
      makePlayer("ana", {
        name: "Ana",
        hand: [held("block"), held("extra-life"), held("x-ray")],
      }),
      makePlayer("bruno", { name: "Bruno" }),
      makePlayer("carla", { name: "Carla", hand: [held("shield", false)] }),
    ],
  });

/**
 * Ana to play, holding Card Steal and Block; Carla holds a face-down Shield and
 * a face-up Toll, Dani a face-down Deflect.
 */
const stealSample = () =>
  makeState({
    players: [
      makePlayer("ana", {
        name: "Ana",
        hand: [held("card-steal"), held("block")],
      }),
      makePlayer("bruno", { name: "Bruno" }),
      makePlayer("carla", {
        name: "Carla",
        hand: [held("shield", false), held("toll")],
      }),
      makePlayer("dani", { name: "Dani", hand: [held("deflect", false)] }),
    ],
  });

// Developer labels, not game text. Open it in two tabs to check undo there too.
// A card play and the choice that follows it are one step; a mode switch is none.
function UndoHistory() {
  const { state, dispatch } = useGame();
  const now = useNow();
  const historyCount = useLiveQuery(() => db.history.count());
  const mode = state?.settings.screenMode;
  const buttons: [string, () => unknown][] = [
    [
      "New game",
      () => {
        // Each dispatch is a read-write transaction, so they run in order.
        dispatch({ type: "openLobby" });
        dispatch({ type: "addPlayer", name: "Ana" });
        dispatch({ type: "addPlayer", name: "Bruno" });
        dispatch({ type: "createGame" });
      },
    ],
    [
      "Load card sample",
      () =>
        db.transaction("rw", [db.game, db.history], () =>
          Promise.all([db.game.put(cardSample(), gameKey), db.history.clear()]),
        ),
    ],
    [
      "Load steal sample",
      () =>
        db.transaction("rw", [db.game, db.history], () =>
          Promise.all([
            db.game.put(stealSample(), gameKey),
            db.history.clear(),
          ]),
        ),
    ],
    [
      "Play Card Steal",
      () => dispatch({ type: "playCard", player: "ana", card: "card-steal" }),
    ],
    ["Let through", () => dispatch({ type: "letAttackThrough" })],
    [
      "Steal Toll",
      () => dispatch({ type: "chooseSteal", from: "carla", card: "toll" }),
    ],
    ["Target Dani", () => dispatch({ type: "chooseTarget", target: "dani" })],
    ["Deflect", () => dispatch({ type: "playDefense", card: "deflect" })],
    [
      "Redirect to Bruno",
      () => dispatch({ type: "chooseRedirectTarget", target: "bruno" }),
    ],
    [
      "Play Block",
      () => dispatch({ type: "playCard", player: "ana", card: "block" }),
    ],
    ["Target Bruno", () => dispatch({ type: "chooseTarget", target: "bruno" })],
    ["Target Carla", () => dispatch({ type: "chooseTarget", target: "carla" })],
    [
      "Play Extra Life",
      () => dispatch({ type: "playCard", player: "ana", card: "extra-life" }),
    ],
    [
      "Play X-Ray",
      () => dispatch({ type: "playCard", player: "ana", card: "x-ray" }),
    ],
    ["Position 0", () => dispatch({ type: "choosePosition", position: 0 })],
    [
      "Switch mode",
      () =>
        dispatch({
          type: "setScreenMode",
          mode: mode === "split" ? "single" : "split",
        }),
    ],
    [
      "Pause",
      () => dispatch({ type: "setPause", reason: "manual", paused: true }),
    ],
    [
      "Resume",
      () => dispatch({ type: "setPause", reason: "manual", paused: false }),
    ],
    ["End game", () => dispatch({ type: "endGame" })],
    ["Undo", () => dispatch({ type: "undo" })],
    [
      "Clear",
      () =>
        db.transaction("rw", [db.game, db.history], () =>
          Promise.all([db.game.delete(gameKey), db.history.clear()]),
        ),
    ],
  ];
  return (
    <div className="flex flex-col gap-4 bg-stone p-4 text-iron-200">
      <div className="flex flex-wrap gap-2">
        {buttons.map(([label, onClick]) => (
          <button
            key={label}
            type="button"
            className="border border-iron-540 px-2"
            onClick={onClick}
          >
            {label}
          </button>
        ))}
      </div>
      {state === undefined ? (
        <p>loading</p>
      ) : state === null ? (
        <p>no record</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4">
          <dt>phase</dt>
          <dd>{state.phase.kind}</dd>
          <dt>players</dt>
          <dd>{state.players.map((p) => p.name).join(", ") || "none"}</dd>
          <dt>hands</dt>
          <dd>
            {state.players
              .map(
                (p) =>
                  `${p.name}: ${p.hand.map((h) => h.card).join(" ") || "-"}`,
              )
              .join("; ")}
          </dd>
          <dt>screenMode</dt>
          <dd>{mode}</dd>
          <dt>lastAction</dt>
          <dd>{state.lastAction?.type ?? "none"}</dd>
          <dt>events</dt>
          <dd>{state.events.length}</dd>
          <dt>pauseReasons</dt>
          <dd>{state.pauseReasons.join(", ") || "none"}</dd>
          <dt>turn timer</dt>
          <dd>
            {state.turnTimer
              ? `${Math.ceil(timeLeft(state.turnTimer, now) / 1000)} s` +
                (state.turnTimer.endsAt === null ? " (held)" : "")
              : "none"}
          </dd>
        </dl>
      )}
      <p>history: {historyCount ?? "loading"}</p>
    </div>
  );
}

export const Undo: StoryObj = { render: () => <UndoHistory /> };
