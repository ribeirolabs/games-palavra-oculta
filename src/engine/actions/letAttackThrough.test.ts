import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduceWith } from "../reduce";
import { startTimer } from "../timer";
import type { Action, Attack, CardDefinition, GameState } from "../types";
import handlers from "./letAttackThrough";
import timerHandlers from "./timerExpired";

const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({ getCard: (id: string) => fakes[id] }));

beforeEach(() => {
  fakes.block = {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  };
});

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Bruno holds a face-down shield and deflect; ana attacks him at `at`. */
function open(at: number): GameState {
  const state = makeState({
    players: [
      makePlayer("ana"),
      makePlayer("bruno", {
        hand: [toHeldCard("shield"), toHeldCard("deflect")],
      }),
      makePlayer("carla"),
    ],
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, attack, { now: at, seed: 1 });
}

const letThrough = (now: number): Action => ({
  type: "letAttackThrough",
  now,
  seed: 2,
});
const run = (state: GameState, action: Action) =>
  reduceWith(handlers, state, action);

describe("letAttackThrough", () => {
  it("applies the attack", () => {
    const next = run(open(20000), letThrough(22000));
    expect(fakes.block!.play).toHaveBeenCalledTimes(1);
    expect(next.events.map((e) => e.kind)).toEqual(["attackHit"]);
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer?.endsAt).toBe(62000 + cardWait("letThrough"));
  });

  it("keeps an unused defense in the hand, face up", () => {
    const next = run(open(0), letThrough(1000));
    expect(next.players[1]!.hand).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
      { ...toHeldCard("deflect"), faceUp: true },
    ]);
  });

  it("does nothing on its own at zero", () => {
    const state = open(0);
    const next = reduceWith(timerHandlers, state, {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: 6000,
      seed: 3,
    });
    expect(next).toBe(state);
    expect(next.phase.kind).toBe("reaction");
  });

  it("lets the host let it through after zero", () => {
    const next = run(open(0), letThrough(9000));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.map((e) => e.kind)).toEqual(["attackHit"]);
  });

  it("is refused outside the defense countdown", () => {
    const state = makeState();
    expect(run(state, letThrough(0))).toBe(state);
  });

  it("is refused while card details are open", () => {
    const state = { ...open(0), cardDetails: { owner: "bruno", index: 0 } };
    expect(run(state, letThrough(1000))).toBe(state);
  });
});
