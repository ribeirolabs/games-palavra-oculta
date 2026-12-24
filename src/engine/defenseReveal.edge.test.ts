import { expect, it } from "vitest";

import { makePlayer, makeState } from "../fixtures";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type { ActionInput, CardId } from "./types";

// docs/plans/defense-reveal.md, Decided here: nobody answers until the reveal
// ends. The screens disable the buttons only once they draw the new state, so
// their answers say who defends.
it("a second click on Reverse doesn't play the attacker's Reverse, still face down", () => {
  const hidden = (card: CardId) => ({ card, faceUp: false, roundsLeft: null });
  const at0 = 10_000;
  const step = (now: number, ...actions: ActionInput[]) =>
    actions.reduce((s, a) => reduce(s, { ...a, now, seed: 1 }), state);
  let state = startTimer(
    makeState({
      players: [
        makePlayer("ana", {
          hand: [
            { card: "block", faceUp: true, roundsLeft: null },
            hidden("reverse"),
          ],
        }),
        makePlayer("bruno", { hand: [hidden("reverse")] }),
        makePlayer("carla"),
      ],
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    at0,
  );
  state = step(
    at0,
    { type: "playCard", player: "ana", card: "block" },
    { type: "chooseTarget", target: "bruno" },
  );
  const answered = state.countdown!.heldUntil! + 1000;
  state = step(answered, { type: "playDefense", card: "reverse", by: "bruno" });
  const waiting = state;
  expect(waiting.phase).toMatchObject({ attack: { target: "ana" } });

  state = step(answered + 80, {
    type: "playDefense",
    card: "reverse",
    by: "bruno",
  });
  expect(state.phase).toEqual(waiting.phase);
  expect(state.players).toEqual(waiting.players);
});
