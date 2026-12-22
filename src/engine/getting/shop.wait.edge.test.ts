import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { reduce } from "../reduce";
import type { Action, GameState, PlayerId } from "../types";

// Owner decision 227 through the real `reduce`: the next buyer's clock waits
// for the TV's skip scene (1590 ms) before its 15 s.

const at = (now: number) => ({ now, seed: 3 });
const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

/** Round 1 just ended; the shop opens at 1000 with ana, then bruno, then carla. */
function shopOpen(): GameState {
  const ended = makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    roundNumber: 1,
    round: makeRound({ startingPlayer: "carla" }),
    settings: { ...sampleSettings, shop: true },
    players: (["ana", "bruno", "carla"] as PlayerId[]).map((id) =>
      makePlayer(id, { score: 10 }),
    ),
  });
  const opened = act(
    ended,
    { type: "nextRound", ...at(1000) },
    { type: "closeLastPlaceCards", ...at(1000) },
  );
  expect(opened.phase).toMatchObject({ kind: "shop", index: 0 });
  return opened;
}

describe("the shop clock's scene wait, edge cases", () => {
  it("a tick at the old 15 s end does nothing, and the tick at the new end skips with the next buyer waiting for the skip scene", () => {
    const bruno = act(shopOpen(), { type: "shopSkip", ...at(2000) });
    const id = bruno.countdown!.id;
    expect(bruno.countdown).toMatchObject({ owner: "bruno", endsAt: 18590 });

    const early = act(bruno, {
      type: "timerExpired",
      timerId: id,
      ...at(17000),
    });
    expect(early).toBe(bruno);

    const carla = act(bruno, {
      type: "timerExpired",
      timerId: id,
      ...at(18590),
    });
    expect(carla.events).toContainEqual(
      expect.objectContaining({ kind: "shopSkipped", player: "bruno" }),
    );
    expect(carla.countdown).toMatchObject({
      owner: "carla",
      endsAt: 18590 + 1590 + 15000,
      heldUntil: 18590 + 1590,
    });
  });

  it("a player who already shopped leaving during the scene keeps the next buyer's wait", () => {
    const bruno = act(shopOpen(), { type: "shopSkip", ...at(2000) });
    const left = act(bruno, {
      type: "playerLeaves",
      player: "ana",
      ...at(2500),
    });
    expect(left.phase).toMatchObject({
      kind: "shop",
      order: ["bruno", "carla"],
    });
    expect(left.countdown).toEqual(bruno.countdown);
  });

  it("a player still to shop leaving during the scene keeps the next buyer's wait", () => {
    const bruno = act(shopOpen(), { type: "shopSkip", ...at(2000) });
    const left = act(bruno, {
      type: "playerLeaves",
      player: "carla",
      ...at(2500),
    });
    expect(left.phase).toMatchObject({ kind: "shop", order: ["ana", "bruno"] });
    expect(left.countdown).toEqual(bruno.countdown);
  });
});
