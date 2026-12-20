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
import { reduceWith } from "../reduce";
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
    "banned-letter": def("banned-letter", "turn", "letter"),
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
      { player: "ana", card: "double", roundsLeft: null, index: 0 },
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

  it("a turn card can be played after a correct letter", () => {
    const state = holding(
      { ana: ["double", "block"] },
      { turn: { player: "ana", lettersCalled: 2, guesses: 0, cardsPlayed: 0 } },
    );
    expect(handOf(play(state, "ana", "double"), "ana")).toEqual(["block"]);
    expect(play(state, "ana", "block").phase.kind).toBe("choosingTarget");
  });

  it("only the player whose turn it is plays turn cards", () => {
    const state = holding({ bruno: ["double"] });
    expect(play(state, "bruno", "double")).toBe(state);
  });

  it("an attack waits for its target", () => {
    const next = play(holding({ ana: ["block"] }), "ana", "block");
    expect(next.phase).toEqual({
      kind: "choosingTarget",
      play: { player: "ana", card: "block", roundsLeft: null },
    });
    expect(handOf(next, "ana")).toEqual([]);
    expect(defs.block?.play).not.toHaveBeenCalled();
  });

  it("a played rare card keeps its rounds left", () => {
    // A fake Toll: an attack that needs a target, like Block.
    defs.toll = { ...defs.block!, id: "toll" };
    try {
      const state = makeState({
        players: [
          makePlayer("ana", {
            hand: [{ card: "toll", faceUp: true, roundsLeft: 1 }],
          }),
          makePlayer("bruno"),
        ],
      });
      expect(play(state, "ana", "toll").phase).toEqual({
        kind: "choosingTarget",
        play: { player: "ana", card: "toll", roundsLeft: 1 },
      });
    } finally {
      delete defs.toll;
    }
  });

  it("a card that doesn't expire plays with no count", () => {
    expect(play(holding({ ana: ["block"] }), "ana", "block").phase).toEqual({
      kind: "choosingTarget",
      play: { player: "ana", card: "block", roundsLeft: null },
    });
    play(holding({ ana: ["double"] }), "ana", "double");
    expect(vi.mocked(defs.double!.play).mock.calls[0]?.[1]).toEqual({
      player: "ana",
      card: "double",
      index: 0,
      roundsLeft: null,
    });
  });

  it("X-Ray waits for its position", () => {
    const next = play(holding({ ana: ["x-ray"] }), "ana", "x-ray");
    expect(next.phase).toEqual({
      kind: "choosingPosition",
      play: { player: "ana", card: "x-ray", roundsLeft: null },
    });
    expect(handOf(next, "ana")).toEqual([]);
  });

  it("Banned Letter waits for its letter", () => {
    const next = play(
      holding({ ana: ["banned-letter"] }),
      "ana",
      "banned-letter",
    );
    expect(next.phase).toEqual({
      kind: "choosingLetter",
      play: { player: "ana", card: "banned-letter", roundsLeft: null },
    });
    expect(handOf(next, "ana")).toEqual([]);
  });

  it("a steal choice opens its own step", () => {
    const next = play(holding({ ana: ["card-steal"] }), "ana", "card-steal");
    expect(next.phase.kind).toBe("choosingSteal");
  });

  it.each(["x-ray", "block", "banned-letter"] as const)(
    "a played %s, which opens a choice, is announced with its place in the hand",
    (card) => {
      const next = play(
        holding({ ana: ["double", card] }, { nextId: 7 }),
        "ana",
        card,
      );
      expect(next.events).toEqual([
        { id: 7, kind: "cardPlayed", player: "ana", card, index: 1 },
      ]);
      expect(next.nextId).toBe(8);
    },
  );

  it("a played card with nothing to choose is not announced", () => {
    expect(play(holding({ ana: ["double"] }), "ana", "double").events).toEqual(
      [],
    );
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
    const accepted = [
      holding({ ana: ["double"] }),
      holding(
        { ana: ["double"] },
        {
          turn: {
            player: "ana",
            lettersCalled: 2,
            guesses: 0,
            cardsPlayed: 0,
          },
        },
      ),
      holding(
        { ana: ["double"] },
        {
          turn: {
            player: "ana",
            lettersCalled: 0,
            guesses: 1,
            cardsPlayed: 0,
          },
        },
      ),
    ];
    for (const state of accepted) {
      expect(canPlayCard(state, "ana", "double")).toBe(true);
      expect(play(state, "ana", "double")).not.toBe(state);
    }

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

/** ana's pause after a miss, offering `cards`, with 30 s left on her turn. */
function afterMiss(
  hands: Partial<Record<PlayerId, CardId[]>>,
  cards: CardId[],
  over: Partial<GameState> = {},
) {
  return holding(hands, {
    phase: { kind: "afterMiss", player: "ana", cards },
    pauseReasons: ["afterMiss"],
    turn: { player: "ana", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    turnTimer: {
      id: "1",
      kind: "turn",
      owner: "ana",
      durationMs: 60000,
      endsAt: null,
      remainingMs: 30000,
    },
    countdown: {
      id: "2",
      kind: "afterMiss",
      owner: "ana",
      durationMs: 5000,
      endsAt: 5000,
      remainingMs: 5000,
    },
    ...over,
  });
}

describe("playCard after a miss and out of turn", () => {
  it("an after-miss card plays in the pause after a miss", () => {
    const state = afterMiss({ ana: ["second-chance"] }, ["second-chance"]);
    const next = play(state, "ana", "second-chance", 2000);
    expect(handOf(next, "ana")).toEqual([]);
    expect(defs["second-chance"]?.play).toHaveBeenCalledOnce();
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual([]);
    expect(next.turnTimer?.endsAt).toBe(32000);
    expect(next.turn?.cardsPlayed).toBe(0);
  });

  it("after Second Chance, turn cards can be played", () => {
    const hands: Partial<Record<PlayerId, CardId[]>> = {
      ana: ["second-chance", "double"],
    };
    const letter = afterMiss(hands, ["second-chance"]);
    const guess = afterMiss(hands, ["second-chance"], {
      turn: { player: "ana", lettersCalled: 0, guesses: 1, cardsPlayed: 0 },
    });
    for (const state of [letter, guess]) {
      const kept = play(state, "ana", "second-chance", 2000);
      expect(kept.phase).toEqual({ kind: "turn" });
      expect(handOf(play(kept, "ana", "double", 3000), "ana")).toEqual([]);
    }
  });

  it("the pause after a miss waits for the host at zero", () => {
    const state = afterMiss({ ana: ["second-chance"] }, ["second-chance"]);
    const next = play(state, "ana", "second-chance", 9000);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("the pause keeps other reasons", () => {
    const state = afterMiss({ ana: ["second-chance"] }, ["second-chance"], {
      pauseReasons: ["afterMiss", "manual"],
    });
    const next = play(state, "ana", "second-chance", 2000);
    expect(next.pauseReasons).toEqual(["manual"]);
    expect(next.turnTimer?.endsAt).toBeNull();
    expect(next.turnTimer?.remainingMs).toBe(30000);
  });

  it("only the player who missed", () => {
    const state = afterMiss({ bruno: ["second-chance"] }, ["second-chance"]);
    expect(play(state, "bruno", "second-chance")).toBe(state);
  });

  it("a turn card can't be played in the pause after a miss", () => {
    const state = afterMiss({ ana: ["double"] }, ["second-chance"]);
    expect(play(state, "ana", "double")).toBe(state);
  });

  it("an after-miss card can't be played during the turn", () => {
    const state = holding({ ana: ["second-chance"] });
    expect(play(state, "ana", "second-chance")).toBe(state);
  });

  it("Cut In at the start of the turn", () => {
    const next = play(holding({ bruno: ["cut-in"] }), "bruno", "cut-in");
    expect(next.phase).toEqual({ kind: "cutInGuess", player: "bruno" });
    expect(handOf(next, "bruno")).toEqual([]);
    expect(next.turn?.cardsPlayed).toBe(0);
  });

  it("Cut In after the turn player played a card", () => {
    const state = holding(
      { bruno: ["cut-in"] },
      { turn: { player: "ana", lettersCalled: 0, guesses: 0, cardsPlayed: 1 } },
    );
    expect(play(state, "bruno", "cut-in").phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("Cut In after the first letter", () => {
    const state = holding(
      { bruno: ["cut-in"] },
      { turn: { player: "ana", lettersCalled: 1, guesses: 0, cardsPlayed: 0 } },
    );
    expect(play(state, "bruno", "cut-in").phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("a player who is out of the round can't Cut In", () => {
    const state = holding({ bruno: ["cut-in"] });
    state.players[1] = { ...state.players[1]!, out: true, wrongGuesses: 2 };
    expect(play(state, "bruno", "cut-in")).toBe(state);
  });

  it("Cut In is played outside your own turn", () => {
    const state = holding({ ana: ["cut-in"] });
    expect(play(state, "ana", "cut-in")).toBe(state);
  });
});

describe("playCard edge cases", () => {
  it("after Second Chance on a wrong letter, Cut In is open", () => {
    const state = afterMiss({ ana: ["second-chance"], bruno: ["cut-in"] }, [
      "second-chance",
    ]);
    const kept = play(state, "ana", "second-chance", 2000);
    expect(play(kept, "bruno", "cut-in", 3000).phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("after Second Chance on a wrong word guess, Cut In is open", () => {
    const state = afterMiss(
      { ana: ["second-chance"], bruno: ["cut-in"] },
      ["second-chance"],
      { turn: { player: "ana", lettersCalled: 0, guesses: 1, cardsPlayed: 0 } },
    );
    const kept = play(state, "ana", "second-chance", 2000);
    expect(play(kept, "bruno", "cut-in", 3000).phase).toEqual({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("a second player can Cut In after the first Cut In missed", () => {
    // bruno's card is spent and ana's turn continues.
    const state = holding({ carla: ["cut-in"] });
    expect(play(state, "carla", "cut-in").phase).toEqual({
      kind: "cutInGuess",
      player: "carla",
    });
  });

  it("nobody can Cut In while a Cut In guess is being made", () => {
    const state = holding(
      { carla: ["cut-in"] },
      { phase: { kind: "cutInGuess", player: "bruno" } },
    );
    expect(play(state, "carla", "cut-in")).toBe(state);
  });

  it("Cut In waits for the full-hand choice and closed card details", () => {
    const waiting = holding(
      { bruno: ["cut-in"] },
      {
        pendingCards: [
          { id: 1, player: "ana", card: "curse", source: "streak" },
        ],
      },
    );
    expect(play(waiting, "bruno", "cut-in")).toBe(waiting);
    const details = holding(
      { bruno: ["cut-in"] },
      { cardDetails: { owner: "bruno", index: 0 } },
    );
    expect(play(details, "bruno", "cut-in")).toBe(details);
  });

  it("no card at all once the round has ended, in the shop or on the podium", () => {
    const phases: GameState["phase"][] = [
      { kind: "roundEnd", end: { kind: "completed" } },
      {
        kind: "shop",
        order: ["ana", "bruno", "carla"],
        index: 0,
        option: null,
      },
      { kind: "podium", winners: ["ana"] },
      { kind: "lobby" },
    ];
    for (const phase of phases) {
      const state = holding({ ana: ["double"], bruno: ["cut-in"] }, { phase });
      expect(play(state, "ana", "double")).toBe(state);
      expect(play(state, "bruno", "cut-in")).toBe(state);
    }
  });

  it("a face-down defense can't be played on your own turn", () => {
    const state = holding({});
    state.players[0]!.hand = [
      { card: "capture", faceUp: false, roundsLeft: null },
    ];
    expect(play(state, "ana", "capture")).toBe(state);
  });

  it("the last card in the hand can be played, leaving it empty", () => {
    const state = holding({});
    state.players[0]!.hand = [
      { card: "double", faceUp: true, roundsLeft: null },
    ];
    expect(handOf(play(state, "ana", "double"), "ana")).toEqual([]);
  });

  it("playing a card never changes a score", () => {
    const state = holding({ ana: ["double", "block"], bruno: ["cut-in"] });
    state.players = state.players.map((p, i) => ({
      ...p,
      score: 5 + i,
      roundPoints: i,
    }));
    for (const next of [
      play(state, "ana", "double"),
      play(state, "ana", "block"),
      play(state, "bruno", "cut-in"),
    ]) {
      expect(next.players.map((p) => [p.score, p.roundPoints])).toEqual([
        [5, 0],
        [6, 1],
        [7, 2],
      ]);
    }
  });

  it("the same card with the same time and seed gives the same game", () => {
    const state = holding({ ana: ["double", "block"] });
    expect(play(state, "ana", "double", 500, 3)).toEqual(
      play(state, "ana", "double", 500, 3),
    );
  });

  it("a refused card is not recorded as the last action", () => {
    const state = holding({ bruno: ["double"] });
    const next = reduceWith(handlers, state, {
      type: "playCard",
      player: "bruno",
      card: "double",
      now: 0,
      seed: 0,
    });
    expect(next).toBe(state);
    expect(next.lastAction).toBeNull();
  });
});
