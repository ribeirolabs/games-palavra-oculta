import { useState } from "react";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState, ScreenMode } from "../engine/types";
import { isHeldCard } from "../engine/view";
import { SingleScreen } from "../screens/single/SingleScreen";
import { TvScreen } from "../screens/tv/TvScreen";
import { doubleGame, type DoubleSetup } from "./anim-double";

export interface DoubleGameProps {
  setup?: DoubleSetup;
  /** The game to start from, instead of `doubleGame(setup)`. */
  start?: (mode: ScreenMode, now: number) => GameState;
  /** Played one by one by the "Host" button. */
  actions: ActionInput[];
  single?: boolean;
}

/** The real screen on a game with a played Double, acted on from outside it. */
export function DoubleGame({
  setup = {},
  start = (mode, now) => doubleGame(setup, mode, now),
  actions,
  single = false,
}: DoubleGameProps) {
  const [history, setHistory] = useState<GameState[]>(() => [
    start(single ? "single" : "split", Date.now()),
  ]);
  const state = history.at(-1)!;
  const dispatch = (action: ActionInput) =>
    setHistory((h) => [
      ...h,
      reduce(h.at(-1)!, { ...action, now: Date.now(), seed: 1 }),
    ]);
  // Not from the history: the single screen's clock acts too.
  const [played, setPlayed] = useState(0);
  const next = actions[played];

  return (
    <>
      {single ? (
        <SingleScreen state={state} dispatch={dispatch} />
      ) : (
        <TvScreen state={state} />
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
        <button
          type="button"
          // As storage-undo does: the previous state, with no events
          onClick={() => {
            if (played === 0) return;
            setPlayed(played - 1);
            setHistory((h) => [
              ...h.slice(0, -2),
              { ...h.at(-2)!, events: [] },
            ]);
          }}
        >
          Back
        </button>
        <button
          type="button"
          // The host's Continuar on the first streak or prize card shown
          onClick={() => {
            const card = state.pendingCards[0];
            if (!card || !isHeldCard(card, state.players)) return;
            const hand = state.players.find((p) => p.id === card.player)!.hand;
            dispatch({
              type: "resolveIncomingCard",
              pending: card.id,
              discard: hand.length,
            });
          }}
        >
          Continue
        </button>
      </div>
    </>
  );
}
