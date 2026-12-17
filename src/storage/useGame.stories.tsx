import type { Meta, StoryObj } from "@storybook/react-vite";
import { makeState } from "../fixtures";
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
