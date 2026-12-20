import { reduce } from "../engine/reduce";
import type { ActionInput, GameState, PlayerId } from "../engine/types";
import { up } from "./wire-reaction";

/** Davi plays Pressure now, whoever's turn it is. A given `target` is hit, any defense unused. */
export function davisPressure(
  state: GameState,
  now: number,
  target?: PlayerId,
): GameState {
  const actions: ActionInput[] = [
    { type: "playCard", player: "davi", card: "pressure" },
  ];
  if (target)
    actions.push(
      { type: "chooseTarget", target },
      { type: "letAttackThrough" },
    );
  return actions.reduce((s, action) => reduce(s, { ...action, now, seed: 1 }), {
    ...state,
    players: state.players.map((p) =>
      p.id === "davi" ? { ...p, hand: [up("pressure")] } : p,
    ),
  });
}
