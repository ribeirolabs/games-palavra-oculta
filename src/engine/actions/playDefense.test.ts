import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduceWith } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Phase,
} from "../types";
import handlers from "./playDefense";

// Fake card rules following the defense contract: the phase a defense's
// `play` returns says what it did.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({ getCard: (id: string) => fakes[id] }));

function fake(
  id: CardId,
  phase: (state: GameState, attack: Attack) => Phase,
): CardDefinition {
  return {
    id,
    type: id === "block" ? "attack" : "reaction",
    timing: id === "block" ? "turn" : "defense",
    needs: id === "block" ? "target" : "nothing",
    canPlay: () => true,
    play: vi.fn((state: GameState) =>
      state.phase.kind === "reaction"
        ? { ...state, phase: phase(state, state.phase.attack) }
        : state,
    ),
  };
}

beforeEach(() => {
  fakes.block = {
    ...fake("block", () => ({ kind: "turn" })),
    play: vi.fn((state: GameState) => state),
  };
  fakes.shield = fake("shield", () => ({ kind: "turn" }));
  fakes.capture = fake("capture", () => ({ kind: "turn" }));
  fakes.deflect = fake("deflect", (_, attack) => ({
    kind: "choosingRedirectTarget",
    attack,
  }));
  fakes.reverse = fake("reverse", (_, attack) => ({
    kind: "reaction",
    attack: {
      card: attack.card,
      from: attack.target,
      target: attack.from,
      chain: [{ by: attack.target, defense: "reverse", to: attack.from }],
    },
  }));
});

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};
const brunoHand = [toHeldCard("shield"), toHeldCard("deflect")];

/** Ana attacks bruno at `at`; the turn timer started at 0 with 60 seconds. */
function open(
  at: number,
  hands: Partial<Record<string, HeldCard[]>> = {},
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? (id === "bruno" ? brunoHand : []) }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, attack, { now: at, seed: 1 });
}

const defend = (card: DefenseCardId, now = 2000): Action => ({
  type: "playDefense",
  card,
  now,
  seed: 7,
});
const run = (state: GameState, action: Action) =>
  reduceWith(handlers, state, action);
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;

describe("playDefense", () => {
  it("takes the played defense out of the hand", () => {
    const next = run(open(0), defend("shield"));
    expect(hand(next, "bruno")).toEqual([
      { ...toHeldCard("deflect"), faceUp: true },
    ]);
    expect(fakes.shield!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "bruno", card: "shield" },
      { now: 2000, seed: 7 },
    );
  });

  it("never lands a cancelled attack", () => {
    const next = run(open(20000), defend("shield", 22000));
    expect(fakes.block!.play).not.toHaveBeenCalled();
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "attackDefended",
        attack,
        defense: "shield",
        index: 0,
      },
    ]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer?.endsAt).toBe(62000 + cardWait("shield"));
  });

  it("gives a reversed attack its own countdown", () => {
    const state = open(0, {
      ana: [toHeldCard("capture")],
      bruno: [toHeldCard("reverse")],
    });
    const next = run(state, defend("reverse", 3000));
    expect(next.events.map((e) => e.kind)).toEqual([
      "attackRedirected",
      "defensesRevealed",
    ]);
    expect(next.events[0]).toMatchObject({ attack, defense: "reverse" });
    expect(next.phase).toMatchObject({
      kind: "reaction",
      attack: { card: "block", from: "bruno", target: "ana" },
    });
    expect(hand(next, "ana")).toEqual([
      { ...toHeldCard("capture"), faceUp: true },
    ]);
    expect(next.countdown?.id).not.toBe(state.countdown?.id);
    expect(next.countdown).toMatchObject({
      owner: "ana",
      endsAt: 8000 + revealWait(1, "reversed"),
    });
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer?.endsAt).toBeNull();
  });

  it("lands a reversed attack on a player with no defense at once", () => {
    const state = open(0, { bruno: [toHeldCard("reverse")] });
    const next = run(state, defend("reverse"));
    expect(next.events.map((e) => e.kind)).toEqual([
      "attackRedirected",
      "attackHit",
    ]);
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "bruno", card: "block" },
      { now: 2000, seed: 7 },
      { kind: "target", target: "ana" },
    );
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("makes a deflected attack wait for its new target", () => {
    const next = run(open(0), defend("deflect"));
    expect(next.phase).toEqual({ kind: "choosingRedirectTarget", attack });
    expect(next.events.map((e) => e.kind)).toEqual(["attackRedirected"]);
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer?.endsAt).toBeNull();
  });

  it("a Shield's event names the slot it was played from", () => {
    const state = open(0, {
      bruno: [toHeldCard("double"), toHeldCard("x-ray"), toHeldCard("shield")],
    });
    const next = run(state, defend("shield"));
    expect(next.events.at(-1)).toMatchObject({
      kind: "attackDefended",
      index: 2,
    });
    expect(hand(next, "bruno").map((h) => h.card)).toEqual(["double", "x-ray"]);
  });

  it("a Deflect's event names the slot it was played from", () => {
    const next = run(open(0), defend("deflect"));
    expect(next.events.at(-1)).toMatchObject({
      kind: "attackRedirected",
      index: 1,
    });
  });

  it("a Reverse and the attacker's answer each name their own hand's slot", () => {
    const state = open(0, {
      ana: [toHeldCard("double"), toHeldCard("capture")],
      bruno: [toHeldCard("reverse")],
    });
    const reversed = run(state, defend("reverse", 3000));
    expect(reversed.events[0]).toMatchObject({
      kind: "attackRedirected",
      index: 0,
    });
    const captured = run(reversed, defend("capture", 4000));
    expect(captured.events.at(-1)).toMatchObject({
      kind: "attackDefended",
      defense: "capture",
      index: 1,
    });
  });

  it("treats a defense that changes nothing as cancelled", () => {
    fakes.shield = { ...fakes.shield!, play: (state) => state };
    const next = run(open(0), defend("shield"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.map((e) => e.kind)).toEqual(["attackDefended"]);
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("lets a defense answer after zero", () => {
    const next = run(open(0), defend("shield", 9000));
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("only lets the target defend, with a card they hold", () => {
    const state = open(0, { carla: [toHeldCard("reverse")] });
    expect(run(state, defend("reverse"))).toBe(state);
  });

  it("refuses a defense whose rules say no", () => {
    const state = open(0, { bruno: [toHeldCard("capture")] });
    fakes.capture = { ...fakes.capture!, canPlay: () => false };
    expect(run(state, defend("capture"))).toBe(state);
  });

  it("refuses a defense with no rules file", () => {
    const state = open(0, { bruno: [toHeldCard("capture")] });
    delete fakes.capture;
    expect(run(state, defend("capture"))).toBe(state);
  });

  it("is refused outside the defense countdown", () => {
    const state = makeState({
      players: [makePlayer("ana"), makePlayer("bruno", { hand: brunoHand })],
    });
    expect(run(state, defend("shield"))).toBe(state);
  });

  it("is refused while card details are open", () => {
    const state = { ...open(0), cardDetails: { owner: "bruno", index: 0 } };
    expect(run(state, defend("shield"))).toBe(state);
  });

  it("is refused while a full-hand choice waits", () => {
    const state: GameState = {
      ...open(0),
      pendingCards: [
        { id: 50, player: "carla", card: "block", source: "streak" },
      ],
    };
    expect(run(state, defend("shield"))).toBe(state);
  });
});
