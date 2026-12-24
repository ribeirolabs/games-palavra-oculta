import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState, revealWait } from "../fixtures";
import { toHeldCard } from "./hand";
import { landAttack, startAttack } from "./reaction";
import { setPauseReason, startTimer } from "./timer";
import type {
  Attack,
  CardDefinition,
  CardId,
  GameState,
  HeldCard,
} from "./types";

// Fake card rules, so these tests hold whatever the real cards do.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./cards", () => ({ getCard: (id: string) => fakes[id] }));

function attackCard(id: CardId, play: CardDefinition["play"]): CardDefinition {
  return {
    id,
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn(play),
  };
}

beforeEach(() => {
  fakes.block = attackCard("block", (state, play, _meta, choice) => ({
    ...state,
    effects: [
      ...state.effects,
      {
        id: 0,
        card: "block",
        from: play.player,
        on: choice?.kind === "target" ? choice.target : "",
        sinceRound: 1,
        spent: false,
      },
    ],
  }));
  fakes["card-steal"] = attackCard("card-steal", (state, play) => ({
    ...state,
    phase: { kind: "choosingSteal", play },
  }));
});

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

function game(hands: Record<string, HeldCard[]>, at = 0): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? [] }),
    ),
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    at,
  );
}

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;

describe("startAttack", () => {
  it("lands an attack on a player with no defense at once", () => {
    const state = game({ bruno: [toHeldCard("double")] });
    const next = startAttack(state, attack, { now: 1000, seed: 4 });
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "block" },
      { now: 1000, seed: 4 },
      { kind: "target", target: "bruno" },
    );
    expect(next.events).toEqual([
      { id: expect.any(Number), kind: "attackHit", attack },
    ]);
    expect(next.effects).toHaveLength(1);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("reveals the target's defenses when attacked", () => {
    const state = game({
      bruno: [
        toHeldCard("shield"),
        toHeldCard("double"),
        toHeldCard("deflect"),
      ],
      carla: [toHeldCard("shield")],
    });
    const next = startAttack(state, attack, { now: 1000, seed: 4 });
    expect(hand(next, "bruno")).toEqual([
      up("shield"),
      toHeldCard("double"),
      up("deflect"),
    ]);
    expect(hand(next, "carla")).toEqual([toHeldCard("shield")]);
    expect(next.phase).toEqual({
      kind: "reaction",
      attack,
      revealed: [0, 2],
    });
    expect(fakes.block!.play).not.toHaveBeenCalled();
  });

  it("runs the defense countdown for 5 seconds, once the defense has turned up", () => {
    const state = game({ bruno: [toHeldCard("shield")] });
    const { countdown } = startAttack(state, attack, { now: 1000, seed: 4 });
    expect(countdown).toMatchObject({
      kind: "reaction",
      owner: "bruno",
      durationMs: 5000,
      endsAt: 6000 + revealWait(),
    });
    expect(countdown?.onExpire).toBeUndefined();
  });

  it("pauses the turn during the defense countdown", () => {
    const state = game({ bruno: [toHeldCard("shield")] });
    const next = startAttack(state, attack, { now: 20000, seed: 4 });
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
  });

  it("starts the countdown paused during the host's pause", () => {
    const state = setPauseReason(
      game({ bruno: [toHeldCard("shield")] }),
      "manual",
      true,
      1000,
    );
    const { countdown } = startAttack(state, attack, { now: 1000, seed: 4 });
    expect(countdown).toMatchObject({ endsAt: null, remainingMs: 5000 });
  });

  it("opens the countdown for a defense already revealed", () => {
    const state = game({ bruno: [up("shield")] });
    const next = startAttack(state, attack, { now: 1000, seed: 4 });
    expect(next.phase).toEqual({ kind: "reaction", attack });
  });
});

describe("landAttack", () => {
  it("closes the defense countdown", () => {
    const open = startAttack(game({ bruno: [toHeldCard("shield")] }), attack, {
      now: 20000,
      seed: 4,
    });
    const next = landAttack(open, attack, { now: 23000, seed: 5 });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer?.endsAt).toBe(63000);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("lets a landed attack set its next step", () => {
    const steal: Attack = { ...attack, card: "card-steal" };
    const next = startAttack(game({}), steal, { now: 1000, seed: 4 });
    expect(next.phase).toMatchObject({ kind: "choosingSteal" });
  });

  it("just closes the window for an attack with no rules file", () => {
    delete fakes.block;
    const open = startAttack(game({ bruno: [toHeldCard("shield")] }), attack, {
      now: 0,
      seed: 4,
    });
    const next = landAttack(open, attack, { now: 1000, seed: 4 });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.map((e) => e.kind)).toEqual([
      "defensesRevealed",
      "attackHit",
    ]);
  });
});
