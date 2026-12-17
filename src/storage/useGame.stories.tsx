import type { Meta, StoryObj } from "@storybook/react-vite";
import { useLiveQuery } from "dexie-react-hooks";
import { timeLeft } from "../engine/timer";
import { makeState } from "../fixtures";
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

// Developer labels, not game text. Open it in two tabs to check undo there too.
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
