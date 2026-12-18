import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  GameState,
  HeldCard,
} from "../types";
import { getCard } from "./index";

// Fake `block` and `toll` attacks, so "never lands" can be checked; every
// other card is its real file.
const { fakes } = vi.hoisted(() => {
  const fake = (id: string) =>
    ({
      id,
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: vi.fn((state: GameState) => state),
    }) as unknown as CardDefinition;
  return { fakes: { block: fake("block"), toll: fake("toll") } };
});
vi.mock("./index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./index")>();
  return {
    ...actual,
    getCard: (id: CardId) =>
      id === "block" || id === "toll" ? fakes[id] : actual.getCard(id),
  };
});

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Ana attacks bruno at 1000; the turn timer started at 0 with 60 seconds. */
function open(
  options: { attack?: Attack; hand?: HeldCard[]; out?: boolean } = {},
): GameState {
  const hand = options.hand ?? [toHeldCard("capture"), toHeldCard("double")];
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: id === "bruno" ? hand : [],
        out: id === "bruno" && options.out === true,
      }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, options.attack ?? attack, { now: 1000, seed: 1 });
}

const capture: Action = {
  type: "playDefense",
  card: "capture",
  now: 2000,
  seed: 7,
};
const hand = (state: GameState) =>
  state.players.find((p) => p.id === "bruno")!.hand;

describe("capture", () => {
  it("is registered as a defense reaction that needs nothing", () => {
    expect(getCard("capture")).toMatchObject({
      type: "reaction",
      timing: "defense",
      needs: "nothing",
    });
  });

  it("cancels the attack", () => {
    vi.mocked(fakes.block.play).mockClear();
    const next = reduce(open(), capture);
    expect(fakes.block.play).not.toHaveBeenCalled();
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "attackDefended",
        attack,
        defense: "capture",
        index: 0,
      },
    ]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turn?.player).toBe("ana");
  });

  it("puts the attack card into the hand face up", () => {
    expect(hand(reduce(open(), capture))).toEqual([
      toHeldCard("double"),
      { card: "block", faceUp: true, roundsLeft: null },
    ]);
  });

  it("never opens a full-hand choice", () => {
    const next = reduce(
      open({
        hand: [
          toHeldCard("capture"),
          toHeldCard("double"),
          toHeldCard("x-ray"),
        ],
      }),
      capture,
    );
    expect(hand(next).map((h) => h.card)).toEqual(["double", "x-ray", "block"]);
    expect(next.pendingCards).toEqual([]);
    expect(next.events.some((e) => e.kind === "cardEarned")).toBe(false);
  });

  it("discards a card already held and still cancels the attack", () => {
    vi.mocked(fakes.block.play).mockClear();
    const next = reduce(
      open({ hand: [toHeldCard("capture"), toHeldCard("block")] }),
      capture,
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.block.play).not.toHaveBeenCalled();
    expect(hand(next).map((h) => h.card)).toEqual(["block"]);
  });

  it("keeps a rare card's rounds left", () => {
    const next = reduce(
      open({ attack: { ...attack, card: "toll", roundsLeft: 1 } }),
      capture,
    );
    expect(hand(next).find((h) => h.card === "toll")?.roundsLeft).toBe(1);
  });

  it("leaves a card with no count without one", () => {
    const next = reduce(open({ attack: { ...attack, card: "toll" } }), capture);
    expect(hand(next).find((h) => h.card === "toll")?.roundsLeft).toBeNull();
  });

  it("takes the card from a chained attack", () => {
    const chained: Attack = {
      card: "block",
      from: "carla",
      target: "bruno",
      chain: [{ by: "carla", defense: "reverse", to: "bruno" }],
    };
    const next = reduce(open({ attack: chained }), capture);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next).map((h) => h.card)).toEqual(["double", "block"]);
  });

  it("can be played by an out player", () => {
    const next = reduce(open({ out: true }), capture);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next).map((h) => h.card)).toEqual(["double", "block"]);
  });

  it("can't be played outside an attack on its holder", () => {
    const card = getCard("capture")!;
    expect(card.canPlay(makeState(), "bruno")).toBe(false);
    expect(card.canPlay(open(), "carla")).toBe(false);
    expect(card.canPlay(open(), "bruno")).toBe(true);
  });

  it("a Capture from the last slot of a full hand names that slot", () => {
    const next = reduce(
      open({
        hand: [
          toHeldCard("double"),
          toHeldCard("x-ray"),
          toHeldCard("capture"),
        ],
      }),
      capture,
    );
    expect(next.events.at(-1)).toMatchObject({
      kind: "attackDefended",
      defense: "capture",
      index: 2,
    });
    expect(hand(next).map((h) => h.card)).toEqual(["double", "x-ray", "block"]);
  });
});
