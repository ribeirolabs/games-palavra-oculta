import { describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState } from "../../fixtures";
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

// A fake `block` attack, so "never lands" can be checked; every other card is
// its real file.
const { block } = vi.hoisted(() => ({
  block: {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  } as CardDefinition,
}));
vi.mock("./index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./index")>();
  return {
    ...actual,
    getCard: (id: CardId) => (id === "block" ? block : actual.getCard(id)),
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
  options: {
    attack?: Attack;
    hands?: Partial<Record<string, HeldCard[]>>;
    out?: boolean;
  } = {},
): GameState {
  const hands = options.hands ?? {
    bruno: [toHeldCard("shield"), toHeldCard("double")],
  };
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? [],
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

const shield = (now = 2000): Action => ({
  type: "playDefense",
  card: "shield",
  now,
  seed: 7,
});
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const cancelled = (next: GameState) => {
  expect(next.phase).toEqual({ kind: "turn" });
  expect(next.events.map((e) => e.kind)).toEqual(["attackDefended"]);
};

describe("shield", () => {
  it("is registered as a defense reaction that needs nothing", () => {
    expect(getCard("shield")).toMatchObject({
      type: "reaction",
      timing: "defense",
      needs: "nothing",
    });
  });

  it("cancels an attack", () => {
    vi.mocked(block.play).mockClear();
    const next = reduce(open(), shield());
    expect(block.play).not.toHaveBeenCalled();
    expect(next.events.some((e) => e.kind === "attackHit")).toBe(false);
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
  });

  it("cancels the attack through its own play", () => {
    const next = getCard("shield")!.play(
      open(),
      { player: "bruno", card: "shield" },
      { now: 2000, seed: 7 },
    );
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("is used up", () => {
    const next = reduce(open(), shield());
    expect(hand(next, "bruno").map((h) => h.card)).toEqual(["double"]);
  });

  it("lets the attacker's turn go on", () => {
    const next = reduce(open(), shield());
    expect(next.turn?.player).toBe("ana");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer?.endsAt).toBe(61000 + cardWait("shield"));
  });

  it("works after the countdown's zero", () => {
    cancelled(reduce(open(), shield(9000)));
  });

  it("can be played by an out player", () => {
    cancelled(reduce(open({ out: true }), shield()));
  });

  it("cancels a chained attack", () => {
    vi.mocked(block.play).mockClear();
    const chained: Attack = {
      card: "block",
      from: "carla",
      target: "bruno",
      chain: [{ by: "carla", defense: "reverse", to: "bruno" }],
    };
    cancelled(reduce(open({ attack: chained }), shield()));
    expect(block.play).not.toHaveBeenCalled();
  });

  it("can't be played outside an attack on its holder", () => {
    const card = getCard("shield")!;
    expect(card.canPlay(makeState(), "bruno")).toBe(false);
    const state = open({
      hands: { bruno: [toHeldCard("shield")], carla: [toHeldCard("shield")] },
    });
    expect(card.canPlay(state, "carla")).toBe(false);
    expect(card.canPlay(state, "bruno")).toBe(true);
  });

  it("can't be played from the turn", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("shield")] }),
        makePlayer("bruno"),
      ],
    });
    const action: Action = {
      type: "playCard",
      player: "ana",
      card: "shield",
      now: 2000,
      seed: 7,
    };
    expect(reduce(state, action)).toBe(state);
  });
});
