import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  CardDefinition,
  CardId,
  CardPlay,
  GameState,
  HeldCard,
  Phase,
} from "../types";

// Fake card rules, so these tests hold whatever the real cards do.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({ getCard: (id: string) => fakes[id] }));

function attackCard(id: CardId): CardDefinition {
  return {
    id,
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  };
}

beforeEach(() => {
  fakes.block = attackCard("block");
  fakes.toll = {
    ...attackCard("toll"),
    canTarget: vi.fn(
      (state: GameState, _from: string, target: string) =>
        !state.players.find((p) => p.id === target)?.out,
    ),
  };
});

const meta = { now: 1000, seed: 4 };
const blockPlay: CardPlay = { player: "ana", card: "block" };

/** Ana to play, aiming `play`, the turn timer started at 0. */
function game(
  hands: Partial<Record<string, HeldCard[]>> = {},
  out: string[] = [],
  play: CardPlay = blockPlay,
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? [], out: out.includes(id) }),
    ),
    phase: { kind: "choosingTarget", play },
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const choose = (state: GameState, target: string) =>
  reduce(state, { type: "chooseTarget", target, ...meta });

/** The same game with these players away. */
const away = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    ids.includes(p.id) ? { ...p, away: true } : p,
  ),
});

describe("chooseTarget", () => {
  it("hits a target with no defense at once", () => {
    const next = choose(game({ bruno: [toHeldCard("double")] }), "bruno");
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "block" },
      meta,
      { kind: "target", target: "bruno" },
    );
    expect(next.events.map((e) => e.kind)).toEqual(["attackHit"]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
  });

  it("gives a target with a defense the countdown", () => {
    const next = choose(game({ bruno: [toHeldCard("shield")] }), "bruno");
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "ana",
        target: "bruno",
        chain: [],
        caster: "ana",
        roundsLeft: null,
      },
      revealed: [0],
    });
    expect(next.players[1]!.hand).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    expect(next.countdown).toMatchObject({ kind: "reaction", owner: "bruno" });
    expect(fakes.block!.play).not.toHaveBeenCalled();
  });

  it("lets an out player be picked", () => {
    const next = choose(game({}, ["bruno"]), "bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      blockPlay,
      meta,
      { kind: "target", target: "bruno" },
    );
  });

  it("lets an out player still defend", () => {
    const next = choose(
      game({ bruno: [toHeldCard("shield")] }, ["bruno"]),
      "bruno",
    );
    expect(next.phase.kind).toBe("reaction");
  });

  it("keeps the played card's rounds left on the attack", () => {
    const toll = { player: "ana", card: "toll" as const, roundsLeft: 2 };
    const next = choose(
      game({ carla: [toHeldCard("capture")] }, [], toll),
      "carla",
    );
    const { phase } = next;
    expect(phase.kind === "reaction" && phase.attack.roundsLeft).toBe(2);
  });

  it("gives a play with no rounds left a null count", () => {
    const next = choose(game({ bruno: [toHeldCard("shield")] }), "bruno");
    const { phase } = next;
    expect(phase.kind === "reaction" && phase.attack.roundsLeft).toBeNull();
  });

  it("lets a card's own target rule refuse a player", () => {
    const toll: CardPlay = { player: "ana", card: "toll" };
    const state = game({}, ["bruno"], toll);
    expect(choose(state, "bruno")).toBe(state);
    expect(choose(state, "carla").phase).toEqual({ kind: "turn" });
  });

  it("gives a card's target rule the attacker and the target", () => {
    const state = game({}, [], { player: "ana", card: "toll" });
    choose(state, "carla");
    expect(fakes.toll!.canTarget).toHaveBeenCalledWith(state, "ana", "carla");
  });

  it("doesn't let an away player be targeted until they are back", () => {
    const state = game();
    const gone = away(state, "bruno");
    expect(choose(gone, "bruno")).toBe(gone);
    expect(choose(gone, "carla").phase).toEqual({ kind: "turn" });
    expect(choose(state, "bruno").phase).toEqual({ kind: "turn" });
  });

  it("doesn't let the attacker target themselves", () => {
    const state = game();
    expect(choose(state, "ana")).toBe(state);
  });

  it("doesn't let a player not in the game be targeted", () => {
    const state = game();
    expect(choose(state, "zoe")).toBe(state);
  });

  it.each<Phase>([
    { kind: "turn" },
    { kind: "choosingPosition", play: blockPlay },
  ])("is refused outside the target step ($kind)", (phase) => {
    const state = { ...game(), phase };
    expect(choose(state, "bruno")).toBe(state);
  });

  it("is refused while card details are open", () => {
    const state = { ...game(), cardDetails: { owner: "bruno", index: 0 } };
    expect(choose(state, "bruno")).toBe(state);
  });
});
