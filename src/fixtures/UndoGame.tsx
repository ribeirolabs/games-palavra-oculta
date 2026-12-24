import { useState } from "react";

import { reduce } from "../engine/reduce";
import { releaseTurnTimer } from "../engine/timer";
import type {
  ActionInput,
  GameState,
  HeldCard,
  PlayerId,
} from "../engine/types";
import { SingleScreen } from "../screens/single/SingleScreen";
import { TvScreen } from "../screens/tv/TvScreen";
import { followUp, noHistory, restore } from "../storage/history";
import { doubleGame, type DoubleSetup } from "./anim-double";

interface Game {
  state: GameState;
  history: { state: GameState; at: number }[];
}

/** As useGame keeps the game and its history. */
function step({ state, history }: Game, input: ActionInput): Game {
  const now = Date.now();
  if (input.type === "undo") {
    const entry = history.at(-1);
    return entry
      ? { state: restore(entry, state, now), history: history.slice(0, -1) }
      : { state, history };
  }
  const next = reduce(state, { ...input, now, seed: 1 });
  if (next === state) return { state, history };
  if (noHistory.has(input.type))
    return { state: { ...next, lastAction: state.lastAction }, history };
  return {
    state: next,
    history: followUp.has(input.type)
      ? history
      : [...history, { state, at: now }],
  };
}

export interface UndoGameProps {
  setup?: DoubleSetup;
  /** Hands that replace the setup's. */
  hands?: Record<PlayerId, HeldCard[]>;
  /** Only these players. */
  only?: PlayerId[];
  /** Out of the round. */
  out?: PlayerId[];
  /** Played before the story opens, up to the pick. */
  opened: ActionInput[];
  /** Hands changed once the pick is open. */
  late?: Record<PlayerId, HeldCard[]>;
  /** Played one by one by "Host". */
  then?: ActionInput[];
  single?: boolean;
}

const deal = (state: GameState, hands: Record<PlayerId, HeldCard[]> = {}) => ({
  ...state,
  players: state.players.map((p) => ({ ...p, hand: hands[p.id] ?? p.hand })),
});

/** The real screen on an open pick, acted on from outside it. */
export function UndoGame({
  setup,
  hands,
  only,
  out = [],
  opened,
  late,
  then = [],
  single = false,
}: UndoGameProps) {
  const [game, setGame] = useState<Game>(() => {
    const start = doubleGame(
      { doubles: 0, ...setup },
      single ? "single" : "split",
      Date.now(),
    );
    const playing = start.players
      .filter((p) => only?.includes(p.id) ?? true)
      .map((p) => (out.includes(p.id) ? { ...p, out: true } : p));
    const open = opened.reduce(step, {
      state: deal({ ...start, players: playing }, hands),
      history: [],
    });
    // As if the scenes before the pick had ended: the turn timer runs again.
    const state = releaseTurnTimer(open.state, Date.now());
    return { ...open, state: deal(state, late) };
  });
  const dispatch = (action: ActionInput) => setGame((g) => step(g, action));
  const [played, setPlayed] = useState(0);
  const next = then[played];

  return (
    <>
      {single ? (
        <SingleScreen state={game.state} dispatch={dispatch} />
      ) : (
        <TvScreen state={game.state} />
      )}
      <div className="fixed top-0 left-0 z-50 flex gap-2 bg-iron-975 px-2 text-brass-300">
        <button
          type="button"
          onClick={() => {
            if (!next) return;
            setPlayed(played + 1);
            dispatch(next);
          }}
        >
          Host
        </button>
        <button type="button" onClick={() => dispatch({ type: "undo" })}>
          Back
        </button>
        <button
          type="button"
          // As another read of the saved game
          onClick={() =>
            setGame((g) => ({ ...g, state: structuredClone(g.state) }))
          }
        >
          Again
        </button>
      </div>
    </>
  );
}
