import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeState } from "../fixtures";
import { reduce } from "./reduce";
import { setPauseReason, startTimer, timeLeft } from "./timer";
import type {
  ActionInput,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  PlayerId,
} from "./types";
import { hostView, publicView } from "./view";

// cards.md, Choosing a target: Cancelar works for the first 5 seconds after
// the play, on the turn timer.

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

/** Ana, bruno and carla. Ana's turn, 60 seconds long, started at 0. */
function game(
  hands: Partial<Record<PlayerId, CardId[]>> = {},
  out: PlayerId[] = [],
): GameState {
  const all: Partial<Record<PlayerId, CardId[]>> = {
    bruno: ["double", "x-ray"],
    carla: ["curse", "x-ray"],
    ...hands,
  };
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, {
          hand: (all[id] ?? []).map(up),
          out: out.includes(id),
        }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** Runs each action at its own time, in milliseconds since the turn started. */
const run = (state: GameState, ...steps: [number, ActionInput][]) =>
  steps.reduce((s, [now, a]) => reduce(s, { ...a, now, seed: 1 }), state);

const play = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
});
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const redirect = (id: PlayerId): ActionInput => ({
  type: "chooseRedirectTarget",
  target: id,
});
const through: ActionInput = { type: "letAttackThrough" };
const pause = (paused: boolean): ActionInput => ({
  type: "setPause",
  reason: "manual",
  paused,
});

const from = (state: GameState) => state.turn?.cancelFromMs;

describe("the turn time a pick's cancel window starts from", () => {
  it.each([
    ["block", "choosingTarget"],
    ["card-steal", "choosingTarget"],
    ["x-ray", "choosingPosition"],
    ["banned-letter", "choosingLetter"],
  ] as const)("is recorded when %s is played", (card, phase) => {
    const next = run(game({ ana: [card] }), [17700, play(card)]);
    expect(next.phase.kind).toBe(phase);
    expect(from(next)).toBe(42300);
  });

  it("is replaced by the next pick of the turn", () => {
    const next = run(
      game({ ana: ["x-ray", "banned-letter"] }),
      [1000, play("x-ray")],
      [2000, { type: "choosePosition", position: 0 }],
      [9000, play("banned-letter")],
    );
    expect(next.phase.kind).toBe("choosingLetter");
    expect(from(next)).toBe(51000 + cardWait("revealed"));
  });

  it("is left alone by a card with nothing to choose", () => {
    const next = run(
      game({ ana: ["x-ray", "double"] }),
      [1000, play("x-ray")],
      [2000, { type: "choosePosition", position: 0 }],
      [9000, play("double")],
    );
    expect(next.lastAction).toMatchObject({ card: "double" });
    expect(from(next)).toBe(59000);
  });

  it("is null for Pressure, on any player's turn", () => {
    const state = game({ ana: ["pressure"], bruno: ["pressure"] });
    for (const player of ["ana", "bruno"]) {
      const next = run(state, [1000, play("pressure", player)]);
      expect(next.phase.kind).toBe("choosingTarget");
      expect(from(next)).toBeNull();
    }
  });

  it("is null without a turn timer", () => {
    const state = { ...game({ ana: ["block"] }), turnTimer: null };
    expect(from(run(state, [1000, play("block")]))).toBeNull();
  });

  it("carries on from the play when Card Steal meets no defense", () => {
    const next = run(
      game({ ana: ["card-steal"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
    );
    expect(next.phase.kind).toBe("choosingSteal");
    expect(from(next)).toBe(59000);
  });

  it("starts again when a Card Steal is let through", () => {
    const next = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
      [7000, through],
    );
    expect(next.phase.kind).toBe("choosingSteal");
    // The countdown's 4 seconds don't count.
    expect(from(next)).toBe(57000);
  });

  it("starts again for the new thief after a Reverse", () => {
    const next = run(
      game({ ana: ["card-steal", "curse", "x-ray"], bruno: ["reverse"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
      [6000, defend("reverse")],
    );
    expect(next.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "bruno" },
    });
    expect(from(next)).toBe(57000);
  });

  it("starts again for the new thief after a Deflect", () => {
    const next = run(
      game({ ana: ["card-steal"], bruno: ["deflect"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
      [6000, defend("deflect")],
      [9000, redirect("carla")],
    );
    expect(next.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "bruno" },
    });
    expect(from(next)).toBe(57000);
  });

  it("starts again when a second Reverse gives the steal back to its caster", () => {
    const next = run(
      game({
        ana: ["card-steal", "reverse", "curse"],
        bruno: ["reverse", "double", "x-ray"],
      }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
      [6000, defend("reverse")],
      [9000, defend("reverse")],
    );
    expect(next.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "ana" },
    });
    expect(from(next)).toBe(57000);
  });

  it("is gone on the next turn", () => {
    const next = run(
      game({ ana: ["block"] }),
      [1000, play("block")],
      [2000, target("bruno")],
      [60000 + cardWait("hit"), { type: "passTurn" }],
    );
    expect(next.turn).toEqual({ player: "carla" });
  });

  it("isn't recorded by a play refused under the host's pause", () => {
    const paused = run(game({ ana: ["block"] }), [1000, pause(true)]);
    expect(run(paused, [2000, play("block")])).toBe(paused);
  });
});

describe("the cancel window every screen draws", () => {
  const shown = (state: GameState) => publicView(state).cancelWindow;
  /** Milliseconds left at `now`, or `null` with no window. */
  const left = (state: GameState, now: number) => {
    const timer = shown(state);
    return timer && timeLeft(timer, now);
  };
  /** Ana played Block 1 second into her turn. */
  const played = () => run(game({ ana: ["block"] }), [1000, play("block")]);

  it("runs for 5 seconds from the play", () => {
    const state = played();
    expect(shown(state)).toMatchObject({ durationMs: 5000, endsAt: 6000 });
    expect(left(state, 1000)).toBe(5000);
    expect(left(state, 4000)).toBe(2000);
    expect(left(state, 7000)).toBe(0);
    expect(hostView(state).cancelWindow).toEqual(shown(state));
  });

  it("carries on into the Card Steal pick with no defense", () => {
    const state = run(
      game({ ana: ["card-steal"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
    );
    expect(left(state, 3000)).toBe(3000);
  });

  it("is a fresh one on the Card Steal pick after a countdown", () => {
    const open = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [1000, play("card-steal")],
      [3000, target("bruno")],
    );
    expect(shown(open)).toBeNull();
    expect(left(run(open, [7000, through]), 7000)).toBe(5000);
  });

  it("stops and resumes with the host's pause", () => {
    const paused = run(played(), [2000, pause(true)]);
    expect(shown(paused)).toMatchObject({ endsAt: null, remainingMs: 4000 });
    const resumed = run(paused, [20000, pause(false)]);
    expect(left(resumed, 20000)).toBe(4000);
    expect(left(resumed, 23000)).toBe(1000);
  });

  it.each<[string, ActionInput]>([
    ["card details", { type: "openCardDetails", details: { kind: "attack" } }],
    ["the menu", { type: "setPause", reason: "menu", paused: true }],
    ["the word peek", { type: "setPause", reason: "peek", paused: true }],
  ])("stops for %s", (_, action) => {
    const state = run(played(), [2000, action]);
    expect(shown(state)).toMatchObject({ endsAt: null, remainingMs: 4000 });
  });

  it("stops for an incoming card", () => {
    const state = setPauseReason(played(), "incomingCard", true, 2000);
    expect(shown(state)).toMatchObject({ endsAt: null, remainingMs: 4000 });
  });

  it("stays closed after a pause and a resume", () => {
    const paused = run(played(), [7000, pause(true)]);
    expect(left(paused, 7000)).toBe(0);
    expect(left(run(paused, [9000, pause(false)]), 9000)).toBe(0);
  });

  it("closes when the turn timer reaches zero", () => {
    const state = run(game({ ana: ["block"] }), [57000, play("block")]);
    expect(left(state, 57000)).toBe(3000);
    expect(shown(state)?.endsAt).toBe(state.turnTimer?.endsAt);
    expect(left(state, 60000)).toBe(0);
  });

  it("doesn't change when another player leaves", () => {
    const state = played();
    const next = run(state, [2000, { type: "playerLeaves", player: "carla" }]);
    expect(next.phase.kind).toBe("choosingTarget");
    expect(shown(next)).toEqual(shown(state));
  });

  it("closes when the picking player leaves", () => {
    const next = run(played(), [2000, { type: "playerLeaves", player: "ana" }]);
    expect(next.turn).toEqual({ player: "bruno" });
    expect(shown(next)).toBeNull();
  });

  it("closes when the round ends during the pick", () => {
    const ended = run(
      game({ ana: ["block"] }, ["bruno", "carla"]),
      [1000, play("block")],
      [2000, { type: "playerLeaves", player: "ana" }],
    );
    expect(ended.phase.kind).toBe("roundEnd");
    expect(shown(ended)).toBeNull();
    const next = run(ended, [3000, { type: "nextRound" }]);
    expect(next.turn).not.toBeNull();
    expect(from(next)).toBeUndefined();
  });

  it("is null for a save from before the window", () => {
    expect(shown({ ...played(), turn: { player: "ana" } })).toBeNull();
  });

  it("is null without a turn timer", () => {
    const state = { ...game({ ana: ["block"] }), turnTimer: null };
    expect(shown(run(state, [1000, play("block")]))).toBeNull();
  });

  it("is null on Pressure's pick, even after a pick with a window", () => {
    const state = run(
      game({ ana: ["x-ray", "pressure"] }),
      [1000, play("x-ray")],
      [2000, { type: "choosePosition", position: 0 }],
      [3000, play("pressure")],
    );
    expect(state.phase.kind).toBe("choosingTarget");
    expect(shown(state)).toBeNull();
  });

  it("is null on Deflect's pick", () => {
    const state = run(
      game({ ana: ["block"], bruno: ["deflect"] }),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
    );
    expect(state.phase.kind).toBe("choosingRedirectTarget");
    expect(shown(state)).toBeNull();
  });

  it("is null with no pick open", () => {
    expect(shown(game())).toBeNull();
    const done = run(played(), [2000, target("bruno")]);
    expect(done.phase).toEqual({ kind: "turn" });
    expect(shown(done)).toBeNull();
  });
});
