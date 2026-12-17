import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import type {
  CardDefinition,
  CardId,
  CardNeeds,
  CardTiming,
  GameState,
  PlayerId,
} from "../types";
import handlers, { canPlayCard } from "./playCard";

// Fake definitions, so these tests don't depend on the real card files.
const defs = vi.hoisted(() => {
  const marker = (state: GameState, play: { player: string; card: string }) =>
    ({
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: play.card,
          from: play.player,
          on: play.player,
          sinceRound: state.roundNumber,
          spent: false,
        },
      ],
      nextId: state.nextId + 1,
    }) as GameState;
  const def = (
    id: string,
    timing: string,
    needs: string,
    canPlay = true,
    play: (
      state: GameState,
      play: { player: string; card: string },
    ) => GameState = marker,
  ) => ({
    id,
    type: "advantage",
    timing,
    needs,
    canPlay: vi.fn(() => canPlay),
    play: vi.fn(play),
  });
  return {
    double: def("double", "turn", "nothing"),
    "remove-1-letter": def("remove-1-letter", "turn", "nothing"),
    block: def("block", "turn", "target"),
    "x-ray": def("x-ray", "turn", "position"),
    "card-steal": def("card-steal", "turn", "steal"),
    "extra-life": def("extra-life", "turn", "nothing", false),
    "second-chance": def("second-chance", "afterMiss", "nothing"),
    "banned-letter": def("banned-letter", "afterMiss", "letter"),
    "cut-in": def("cut-in", "outOfTurn", "nothing", true, (state, play) => ({
      ...state,
      phase: { kind: "cutInGuess", player: play.player },
    })),
    shield: def("shield", "defense", "nothing"),
  } as unknown as Partial<
    Record<CardId, CardDefinition & { timing: CardTiming; needs: CardNeeds }>
  >;
});

vi.mock("../cards", () => ({ getCard: (id: CardId) => defs[id] }));

const play = (
  state: GameState,
  player: PlayerId,
  card: CardId,
  now = 1000,
  seed = 0,
) => handlers.playCard(state, { type: "playCard", player, card, now, seed });

/** ana, bruno and carla holding these cards, ana to play. */
function holding(hands: Partial<Record<PlayerId, CardId[]>>, over = {}) {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
    ),
    ...over,
  });
}

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card);

beforeEach(() => vi.clearAllMocks());

describe("playCard on your own turn", () => {
  it("a played card leaves the hand", () => {
    const next = play(holding({ ana: ["double", "block"] }), "ana", "double");
    expect(handOf(next, "ana")).toEqual(["block"]);
    expect(defs.double?.play).toHaveBeenCalledOnce();
    expect(defs.double?.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "double" },
      { now: 1000, seed: 0 },
    );
    expect(next.turn?.cardsPlayed).toBe(1);
    expect(next.effects).toHaveLength(1);
  });

  it("a card gets the action's time and seed", () => {
    play(holding({ ana: ["double"] }), "ana", "double", 4000, 9);
    expect(vi.mocked(defs.double!.play).mock.calls[0]?.[2]).toEqual({
      now: 4000,
      seed: 9,
    });
  });

  it("a card is refused when its rules say no", () => {
    const state = holding({ ana: ["extra-life"] });
    expect(play(state, "ana", "extra-life")).toBe(state);
  });

  it("a card with no rules file can't be played", () => {
    const state = holding({ ana: ["toll"] });
    expect(play(state, "ana", "toll")).toBe(state);
  });

  it("a card not in the hand can't be played", () => {
    const state = holding({ ana: ["block"] });
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("any number of cards per turn, one at a time", () => {
    const first = play(
      holding({ ana: ["double", "remove-1-letter"] }),
      "ana",
      "double",
    );
    const second = play(first, "ana", "remove-1-letter");
    expect(handOf(second, "ana")).toEqual([]);
    expect(second.turn?.cardsPlayed).toBe(2);
  });

  it("a card can be played between correct letters", () => {
    const state = holding(
      { ana: ["double"] },
      { turn: { player: "ana", lettersCalled: 2, guesses: 0, cardsPlayed: 0 } },
    );
    expect(handOf(play(state, "ana", "double"), "ana")).toEqual([]);
  });

  it("only the player whose turn it is plays turn cards", () => {
    const state = holding({ bruno: ["double"] });
    expect(play(state, "bruno", "double")).toBe(state);
  });

  it("an attack waits for its target", () => {
    const next = play(holding({ ana: ["block"] }), "ana", "block");
    expect(next.phase).toEqual({
      kind: "choosingTarget",
      play: { player: "ana", card: "block" },
    });
    expect(handOf(next, "ana")).toEqual([]);
    expect(defs.block?.play).not.toHaveBeenCalled();
  });

  it("X-Ray waits for its position", () => {
    const next = play(holding({ ana: ["x-ray"] }), "ana", "x-ray");
    expect(next.phase).toEqual({
      kind: "choosingPosition",
      play: { player: "ana", card: "x-ray" },
    });
    expect(handOf(next, "ana")).toEqual([]);
  });

  it("a steal choice opens its own step", () => {
    const next = play(holding({ ana: ["card-steal"] }), "ana", "card-steal");
    expect(next.phase.kind).toBe("choosingSteal");
  });

  it("one card at a time", () => {
    const state = holding(
      { ana: ["double"] },
      {
        phase: {
          kind: "choosingTarget",
          play: { player: "ana", card: "block" },
        },
      },
    );
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("a defense is never played as a card", () => {
    const state = holding({});
    state.players[0]!.hand = [
      { card: "shield", faceUp: true, roundsLeft: null },
    ];
    expect(play(state, "ana", "shield")).toBe(state);
  });

  it("no card outside a turn", () => {
    const state = holding(
      { ana: ["double"] },
      { phase: { kind: "roundEnd", end: { kind: "nobody" } } },
    );
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("the game waits for the full-hand choice", () => {
    const state = holding(
      { ana: ["double"] },
      {
        pendingCards: [
          { id: 1, player: "carla", card: "curse", source: "streak" },
        ],
      },
    );
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("no card while card details are open", () => {
    const state = holding(
      { ana: ["double"] },
      { cardDetails: { owner: "bruno", index: 0 } },
    );
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("canPlayCard agrees with the action", () => {
    const start = holding({ ana: ["double"] });
    expect(canPlayCard(start, "ana", "double")).toBe(true);
    const later = holding(
      { ana: ["double"] },
      { turn: { player: "ana", lettersCalled: 2, guesses: 0, cardsPlayed: 0 } },
    );
    expect(canPlayCard(later, "ana", "double")).toBe(true);

    const refused: [GameState, PlayerId, CardId][] = [
      [holding({ ana: ["extra-life"] }), "ana", "extra-life"],
      [holding({ ana: ["toll"] }), "ana", "toll"],
      [holding({ ana: ["block"] }), "ana", "double"],
      [holding({ bruno: ["double"] }), "bruno", "double"],
      [
        holding(
          { ana: ["double"] },
          {
            phase: {
              kind: "choosingTarget",
              play: { player: "ana", card: "block" },
            },
          },
        ),
        "ana",
        "double",
      ],
      [
        holding(
          { ana: ["double"] },
          { phase: { kind: "roundEnd", end: { kind: "nobody" } } },
        ),
        "ana",
        "double",
      ],
      [
        holding(
          { ana: ["double"] },
          {
            pendingCards: [
              { id: 1, player: "carla", card: "curse", source: "streak" },
            ],
          },
        ),
        "ana",
        "double",
      ],
      [
        holding(
          { ana: ["double"] },
          { cardDetails: { owner: "bruno", index: 0 } },
        ),
        "ana",
        "double",
      ],
      [holding({}), "nobody", "double"],
    ];
    const shield = holding({});
    shield.players[0]!.hand = [
      { card: "shield", faceUp: true, roundsLeft: null },
    ];
    refused.push([shield, "ana", "shield"]);
    for (const [state, player, card] of refused) {
      expect(canPlayCard(state, player, card)).toBe(false);
    }
  });
});
